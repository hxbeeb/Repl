import { askGemini, type Tier } from "@/lib/gemini";
import type { Deadline } from "@/lib/deadline";
import { EDIT_SYSTEM_PROMPT, FIX_SYSTEM_PROMPT, buildStackContext, buildSystemPrompt } from "@/lib/prompts";
import { detectLayout, normalizeApp } from "@/lib/stack";
import type { GeneratedApp, GeneratedFiles, TechConfig } from "@/lib/types";

/**
 * Models answer with plain file blocks (see FILE_FORMAT in prompts.ts). Code inside
 * JSON strings needs perfect escaping, which models regularly get wrong; blocks need
 * none, and the END marker shows whether the answer is complete.
 */
export type FileBlocks = { files: GeneratedFiles; deleted: string[]; complete: boolean };

const MARKER = /^===\s*(?:(FILE|DELETE):\s*(.+?)|(END))\s*===\s*$/;

function cleanBlock(lines: string[]): string {
  let body = lines.join("\n").replace(/^\n+|\s+$/g, "");
  const fenced = body.match(/^```[\w-]*\n([\s\S]*)\n```$/);
  if (fenced) body = fenced[1];
  return body + "\n";
}

export function parseFileBlocks(text: string): FileBlocks {
  const out: FileBlocks = { files: {}, deleted: [], complete: false };
  let path: string | null = null;
  let lines: string[] = [];
  const close = () => {
    if (path !== null) out.files[path] = cleanBlock(lines);
    path = null;
    lines = [];
  };
  for (const line of text.split(/\r?\n/)) {
    const marker = line.match(MARKER);
    if (!marker) { lines.push(line); continue; }
    close();
    if (marker[3]) { out.complete = true; break; }
    const name = marker[2].replace(/^[`"']|[`"']$/g, "");
    if (marker[1] === "FILE") path = name;
    else out.deleted.push(name);
  }
  // Without an END marker the block still open was cut off, so it is dropped.
  return out;
}

const MAX_CONTINUATIONS = 3;

export async function generateApp(
  tier: Tier, tech: TechConfig, split: boolean, prompt: string, deadline: Deadline
): Promise<{ app: GeneratedApp; model: string }> {
  const system = buildSystemPrompt(tech, split);
  const files: GeneratedFiles = {};
  let model = "";

  for (let round = 0; round <= MAX_CONTINUATIONS; round++) {
    const request = round === 0 ? prompt
      : `${prompt}\n\nYou already wrote these files, but the project is not finished:\n\n${filesBlock(files)}\n\nWrite ONLY the files that are still missing, so that every import resolves and both client and backend (if the stack has one) are complete. Then write the END marker.`;
    const answer = await askGemini({ tier, system, prompt: request, temperature: 0.3, deadline });
    const blocks = parseFileBlocks(answer.text);
    Object.assign(files, blocks.files);
    model = answer.model;

    const layout = detectLayout(files);
    const whole = Boolean(layout.client) && (tech.backend === "none" || Boolean(layout.backend));
    console.log(`[generate] round=${round} model=${model} finish=${answer.finish} files=${Object.keys(files).length} complete=${blocks.complete && whole}`);
    if (blocks.complete && whole) return { app: normalizeApp({ files }), model };
  }
  throw new Error("The AI could not finish this app. Try again, or ask for something smaller.");
}

/** Asks for an edit or a fix and applies it. A cut-off answer is refused, not half-applied. */
export async function changeApp(
  kind: "edit" | "fix", tier: Tier, input: GeneratedApp, request: string, deadline: Deadline
): Promise<{ app: GeneratedApp; model: string }> {
  const current = normalizeApp(input);
  const answer = await askGemini({
    tier,
    system: kind === "edit" ? EDIT_SYSTEM_PROMPT : FIX_SYSTEM_PROMPT,
    prompt: `Stack:\n${buildStackContext(current.meta)}\n\nCurrent files:\n\n${filesBlock(current.files)}\n\n${request}`,
    temperature: 0.2,
    deadline,
  });
  return { app: applyChanges(current, answer.text), model: answer.model };
}

export function applyChanges(current: GeneratedApp, text: string): GeneratedApp {
  const { files: changed, deleted, complete } = parseFileBlocks(text);
  if (!complete) throw new Error("The AI answer was cut off. Try again, or ask for a smaller change.");
  if (!Object.keys(changed).length && !deleted.length) {
    throw new Error("The AI made no changes. Try describing it differently.");
  }
  const files = { ...current.files, ...changed };
  for (const name of deleted) if (!(name in changed)) delete files[name];
  return normalizeApp({ files, meta: current.meta });
}

export function filesBlock(files: GeneratedFiles): string {
  return Object.entries(files).map(([name, content]) => `=== FILE: ${name} ===\n${content}`).join("\n");
}
