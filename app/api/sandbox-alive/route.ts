import { NextResponse } from "next/server";
import { requireUser } from "@/lib/guard";
import { keepAlive } from "@/lib/sandbox";

export const runtime = "nodejs";

/** GET ?id=<sandboxId>: is the caller's preview still running? Also keeps it running. */
export async function GET(request: Request) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const alive = /^[\w-]{1,100}$/.test(id) && (await keepAlive(id, user.userId).catch(() => false));
  return NextResponse.json({ alive });
}
