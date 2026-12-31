import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { fail, readJson, requireUser } from "@/lib/guard";
import { projectFields } from "@/lib/project-input";

export const runtime = "nodejs";

export async function GET() {
  const user = await requireUser();
  if ("response" in user) return user.response;
  const projects = await db.project.findMany({
    where: { userId: user.userId },
    orderBy: { updatedAt: "desc" },
    select: { id: true, name: true, prompt: true, createdAt: true, updatedAt: true },
  });
  return NextResponse.json(projects);
}

export async function POST(request: Request) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  const fields = projectFields(await readJson(request));
  if (!fields?.name || !fields.prompt || !fields.files) {
    return fail("name, prompt and files are required", 400);
  }
  const { name, prompt, files } = fields;
  const project = await db.project.create({
    data: { ...fields, name, prompt, files, userId: user.userId },
    select: { id: true },
  });
  return NextResponse.json(project, { status: 201 });
}
