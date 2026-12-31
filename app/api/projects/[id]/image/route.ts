import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { fail, readJson, requireUser } from "@/lib/guard";
import { captureApp } from "@/lib/sandbox";
import { detectLayout } from "@/lib/stack";
import type { GeneratedFiles } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 200;

/** False until the ProjectImage migration has run (P2021: table does not exist). */
async function storageReady(): Promise<boolean> {
  try {
    await db.projectImage.findFirst({ select: { projectId: true } });
    return true;
  } catch (error) {
    if ((error as { code?: string }).code === "P2021") return false;
    throw error;
  }
}

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  const where = { projectId: (await params).id, project: { userId: user.userId } };

  // Check the version first, so an unchanged picture is not read from the database.
  const found = await db.projectImage.findFirst({ where, select: { updatedAt: true } }).catch(async (error) => {
    if (await storageReady()) throw error;
    return null;
  });
  if (!found) return fail("No picture yet.", 404);
  const headers = { ETag: `"${found.updatedAt.getTime()}"`, "Cache-Control": "private, no-cache" };
  if (request.headers.get("if-none-match") === headers.ETag) return new Response(null, { status: 304, headers });

  const image = await db.projectImage.findFirst({ where, select: { data: true } });
  if (!image) return fail("No picture yet.", 404);
  return new Response(new Uint8Array(image.data), { headers: { ...headers, "Content-Type": "image/jpeg" } });
}

/** Takes a new picture of the project from its running preview. */
export async function POST(request: Request, { params }: Context) {
  const user = await requireUser({ bucket: "image", perHour: 60 });
  if ("response" in user) return user.response;
  const body = await readJson(request);
  const sandboxId = typeof body?.sandboxId === "string" ? body.sandboxId : "";
  if (!/^[\w-]{1,100}$/.test(sandboxId)) return fail("sandboxId is required.", 400);

  const projectId = (await params).id;
  const project = await db.project.findFirst({ where: { id: projectId, userId: user.userId }, select: { files: true } });
  if (!project) return fail("Project not found.", 404);

  try {
    // Checked before the slow part, so no picture is taken that cannot be kept.
    if (!(await storageReady())) return fail("Pictures need a database update: npx prisma migrate deploy", 503);
    const mobile = detectLayout(project.files as GeneratedFiles).client?.tech === "react-native";
    const shot = await captureApp(sandboxId, user.userId, mobile);
    if (!shot) return fail("The preview is not running.", 409);
    const data = Buffer.from(shot);
    await db.projectImage.upsert({ where: { projectId }, create: { projectId, data }, update: { data } });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("[image] failed", error);
    return fail("The picture could not be taken.", 502);
  }
}
