import { parseFiles } from "@/lib/guard";
import type { GeneratedFiles } from "@/lib/types";

type ProjectFields = {
  name?: string;
  prompt?: string;
  files?: GeneratedFiles;
  installCommands?: string[];
  startCommands?: string[];
  sandboxId?: string | null;
  frontendUrl?: string | null;
};

/** Picks valid project columns from a request body. Null when a value is malformed. */
export function projectFields(body: Record<string, unknown> | null): ProjectFields | null {
  if (!body) return null;
  const out: ProjectFields = {};

  for (const [key, max] of [["name", 200], ["prompt", 20_000]] as const) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== "string" || !body[key].trim()) return null;
    out[key] = body[key].trim().slice(0, max);
  }
  if (body.files !== undefined) {
    const files = parseFiles(body.files);
    if (!files) return null;
    out.files = files;
  }
  for (const key of ["installCommands", "startCommands"] as const) {
    const value = body[key];
    if (value === undefined) continue;
    if (!Array.isArray(value) || !value.every((v) => typeof v === "string")) return null;
    out[key] = value;
  }
  // null is meaningful here: it clears a preview that no longer exists.
  if (body.sandboxId === null || typeof body.sandboxId === "string") out.sandboxId = body.sandboxId;
  if (body.frontendUrl === null || (typeof body.frontendUrl === "string" && body.frontendUrl.startsWith("https://"))) {
    out.frontendUrl = body.frontendUrl;
  }
  return out;
}
