import { after, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { fail, readJson, requireUser } from "@/lib/guard";
import { projectFields } from "@/lib/project-input";
import { stopSandbox } from "@/lib/sandbox";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  const project = await db.project.findFirst({ where: { id: (await params).id, userId: user.userId } });
  return project ? NextResponse.json(project) : fail("Project not found.", 404);
}

export async function PATCH(request: Request, { params }: Context) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  const fields = projectFields(await readJson(request));
  if (!fields) return fail("Invalid project data.", 400);
  const { count } = await db.project.updateMany({
    where: { id: (await params).id, userId: user.userId },
    data: fields,
  });
  return count ? NextResponse.json({ ok: true }) : fail("Project not found.", 404);
}

export async function DELETE(_request: Request, { params }: Context) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  const where = { id: (await params).id, userId: user.userId };
  const project = await db.project.findFirst({ where, select: { sandboxId: true } });
  if (!project) return fail("Project not found.", 404);
  await db.project.deleteMany({ where });
  const { sandboxId } = project;
  if (sandboxId) after(() => stopSandbox(sandboxId, user.userId).catch(() => {}));
  return NextResponse.json({ ok: true });
}
