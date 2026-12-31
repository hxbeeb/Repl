import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { safePath } from "@/lib/stack";
import type { GeneratedApp, GeneratedFiles } from "@/lib/types";

const WINDOW_MS = 60 * 60 * 1000;
const MAX_FILES = 400;
const MAX_TOTAL_CHARS = 4_000_000;

const hits = new Map<string, number[]>();

/** Per-process limit: with N replicas the effective limit is up to N times higher. */
function withinLimit(key: string, limit: number): boolean {
  const now = Date.now();
  if (hits.size > 5000) {
    for (const [k, times] of hits) if (now - times[times.length - 1] > WINDOW_MS) hits.delete(k);
  }
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= limit) return false;
  hits.set(key, [...recent, now]);
  return true;
}

export const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Signed-in user id, or the response to send instead. These routes spend real money. */
export async function requireUser(
  limit?: { bucket: string; perHour: number }
): Promise<{ userId: string } | { response: NextResponse }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { response: fail("Sign in to continue.", 401) };
  if (limit && !withinLimit(`${limit.bucket}:${userId}`, limit.perHour)) {
    return { response: fail("Hourly limit reached. Try again later.", 429) };
  }
  return { userId };
}

export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const body = await request.json().catch(() => null);
  return body && typeof body === "object" && !Array.isArray(body) ? body : null;
}

export function parseFiles(value: unknown): GeneratedFiles | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entries = Object.entries(value);
  if (!entries.length || entries.length > MAX_FILES) return null;
  let total = 0;
  for (const [path, content] of entries) {
    if (typeof content !== "string" || !safePath(path)) return null;
    total += content.length;
  }
  return total <= MAX_TOTAL_CHARS ? (value as GeneratedFiles) : null;
}

export function parseApp(value: unknown): GeneratedApp | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<GeneratedApp>;
  const files = parseFiles(candidate.files);
  if (!files) return null;
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  return {
    files,
    install_commands: strings(candidate.install_commands),
    start_commands: strings(candidate.start_commands),
    meta: candidate.meta && typeof candidate.meta === "object" ? candidate.meta : undefined,
  };
}
