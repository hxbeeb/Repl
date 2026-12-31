import { NextResponse } from "next/server";
import { changeApp } from "@/lib/codegen";
import { describeError, parseTier } from "@/lib/gemini";
import { Deadline } from "@/lib/deadline";
import { fail, parseApp, readJson, requireUser } from "@/lib/guard";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: Request) {
  const user = await requireUser({ bucket: "ai", perHour: 60 });
  if ("response" in user) return user.response;

  const deadline = new Deadline("The AI ran out of time. Try again, or ask for a smaller change.");
  const body = await readJson(request);
  const current = parseApp(body?.current);
  if (!current) return fail("The project files are missing or too large.", 400);
  const error = typeof body?.error === "string" ? body.error.slice(0, 2000) : "Unknown error";
  const logs = typeof body?.logs === "string" ? body.logs.slice(-8000) : "(no logs)";
  if (!process.env.GEMINI_API_KEY) return fail("Missing GEMINI_API_KEY on the server.", 500);

  try {
    const { app, model } = await changeApp("fix", parseTier(body?.model), current, `Error: ${error}\n\nLogs:\n${logs}`, deadline);
    return NextResponse.json({ ...app, meta: { ...app.meta, model } });
  } catch (cause) {
    console.error("[fix] failed", cause);
    return fail(describeError(cause, "Could not fix the app."), 502);
  }
}
