import { NextResponse } from "next/server";
import { generateApp } from "@/lib/codegen";
import { CONFIRMATION_SYSTEM_PROMPT, parseClassification } from "@/lib/confirmation";
import { askGemini, describeError, parseTier } from "@/lib/gemini";
import { Deadline } from "@/lib/deadline";
import { fail, readJson, requireUser } from "@/lib/guard";
import { normalizeTechConfig } from "@/lib/tech-config";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_PROMPT_CHARS = 20_000;

export async function POST(request: Request) {
  const user = await requireUser({ bucket: "ai", perHour: 60 });
  if ("response" in user) return user.response;

  const deadline = new Deadline("The AI ran out of time. Try again, or start with a smaller version and add to it.");
  const body = await readJson(request);
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return fail("Prompt is required.", 400);
  if (prompt.length > MAX_PROMPT_CHARS) return fail("That prompt is too long.", 400);
  if (!process.env.GEMINI_API_KEY) return fail("Missing GEMINI_API_KEY on the server.", 500);

  try {
    const tech = normalizeTechConfig(body?.techConfig);
    const check = await askGemini({
      tier: "lite", system: CONFIRMATION_SYSTEM_PROMPT, prompt, temperature: 0, maxOutputTokens: 2048, json: true, deadline,
    });
    const { allowed, complexity } = parseClassification(check.text);
    if (!allowed) return fail("Repl only builds websites, web apps and mobile apps. Describe one to start.", 422);

    // Expo needs its own CommonJS package, so a mobile app never shares a folder with a backend.
    const split = tech.backend !== "none" &&
      (tech.mobileEnabled || tech.splitMode === "split" || (tech.splitMode === "auto" && complexity === "complex"));

    const { app, model } = await generateApp(parseTier(body?.model), tech, split, prompt, deadline);
    return NextResponse.json({ ...app, meta: { ...app.meta, complexity, model } });
  } catch (error) {
    console.error("[generate] failed", error);
    return fail(describeError(error, "Could not generate the app."), 502);
  }
}
