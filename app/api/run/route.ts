import { NextResponse } from "next/server";
import { fail, parseApp, readJson, requireUser } from "@/lib/guard";
import { AppError, runApp, stopSandbox } from "@/lib/sandbox";

export const runtime = "nodejs";
export const maxDuration = 600;

export async function POST(request: Request) {
  const user = await requireUser({ bucket: "run", perHour: 60 });
  if ("response" in user) return user.response;

  const body = await readJson(request);
  const app = parseApp(body);
  if (!app) return fail("The project files are missing or too large.", 400);
  if (!process.env.E2B_API_KEY) return fail("Missing E2B_API_KEY on the server.", 500);

  // The new preview replaces the old one; do not keep paying for both.
  if (typeof body?.previous_sandbox_id === "string" && body.previous_sandbox_id) {
    void stopSandbox(body.previous_sandbox_id, user.userId).catch(() => {});
  }

  try {
    return NextResponse.json(await runApp(app, user.userId));
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json({ error: error.message, logs: error.logs, fixable: true }, { status: 422 });
    }
    console.error("[run] failed", error);
    return fail("The preview sandbox could not be started. Try again in a minute.", 502);
  }
}
