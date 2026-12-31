import { Deadline } from "@/lib/deadline";
import { ApiError, GoogleGenAI, type FinishReason } from "@google/genai";

export type Tier = "flash" | "pro" | "lite";

/**
 * Google retires models and throttles busy ones, so each tier is an ordered list.
 * Override the first choice with GEMINI_FLASH_MODEL / GEMINI_PRO_MODEL.
 */
function candidates(tier: Tier): string[] {
  const flash = [process.env.GEMINI_FLASH_MODEL, "gemini-3.8-flash", "gemini-3.5-flash", "gemini-2.5-flash", "gemini-flash-latest"];
  const list = {
    flash,
    pro: [process.env.GEMINI_PRO_MODEL, "gemini-pro-latest", ...flash],
    lite: ["gemini-flash-lite-latest", "gemini-3.5-flash-lite", ...flash],
  }[tier];
  return [...new Set(list.filter((m): m is string => Boolean(m)))];
}

/** An overloaded model hangs rather than failing, so silence counts as failure. */
const FIRST_CHUNK_MS = 45_000;
const NEXT_CHUNK_MS = 90_000;
const COOLDOWN_MS = 5 * 60_000;
/** Models that failed recently, so each step of a build does not wait on them again. */
const coolingUntil = new Map<string, number>();

export function parseTier(value: unknown): "flash" | "pro" {
  return value === "pro" ? "pro" : "flash";
}

export type GeminiResult = { text: string; model: string; finish: string };

export async function askGemini(opts: {
  tier: Tier; system: string; prompt: string; temperature: number; maxOutputTokens?: number; json?: boolean; deadline: Deadline;
}): Promise<GeminiResult> {
  // The SDK's own retries (up to a minute apart) would hold back the fallback.
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { retryOptions: { attempts: 1 } } });
  let lastError: unknown;

  // Second pass covers short demand spikes that hit every model at once.
  for (let pass = 0; pass < 2; pass++) {
    if (pass > 0) await new Promise((r) => setTimeout(r, 4000));
    const all = candidates(opts.tier);
    const ready = all.filter((m) => (coolingUntil.get(m) ?? 0) < Date.now());
    for (const model of ready.length ? ready : all) {
      const abort = new AbortController();
      let timer = setTimeout(() => abort.abort(), opts.deadline.remaining(FIRST_CHUNK_MS));
      try {
        // Streamed because a large app can take minutes, longer than fetch waits for headers.
        const stream = await ai.models.generateContentStream({
          model,
          contents: opts.prompt,
          config: {
            systemInstruction: opts.system,
            temperature: opts.temperature,
            maxOutputTokens: opts.maxOutputTokens ?? 65536,
            ...(opts.json ? { responseMimeType: "application/json" } : {}),
            // Thoughts arrive early, which tells a thinking model from a hung one.
            thinkingConfig: { includeThoughts: true },
            abortSignal: abort.signal,
          },
        });
        let text = "";
        let finish: FinishReason | undefined;
        for await (const chunk of stream) {
          clearTimeout(timer);
          timer = setTimeout(() => abort.abort(), opts.deadline.remaining(NEXT_CHUNK_MS));
          for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
            if (!part.thought) text += part.text ?? "";
          }
          finish = chunk.candidates?.[0]?.finishReason ?? finish;
        }
        if (!text.trim()) throw new Error(`The model returned no text (${finish ?? "unknown reason"}).`);
        return { text, model, finish: finish ?? "none" };
      } catch (error) {
        // Out of time says nothing about the model, so it gets no cooldown.
        if (opts.deadline.passed) throw opts.deadline.error();
        lastError = abort.signal.aborted ? new Error("The AI service is not responding. Try again in a minute.") : error;
        coolingUntil.set(model, Date.now() + COOLDOWN_MS);
        const status = error instanceof ApiError ? error.status : 0;
        console.warn(`[gemini] ${model} failed (${abort.signal.aborted ? "timeout" : status || String(error).slice(0, 200)})`);
        if (status === 401 || status === 403) throw error;
      } finally {
        clearTimeout(timer);
      }
    }
  }
  throw lastError;
}

/** Turns SDK errors (raw JSON bodies) into something a person can act on. */
export function describeError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.status === 429) return "The AI quota is used up for now. Try again later.";
    if (error.status === 503) return "The AI service is overloaded. Try again in a minute.";
    if ([400, 401, 403].includes(error.status)) return "The AI service rejected the request. Check GEMINI_API_KEY.";
    return "The AI service failed. Try again.";
  }
  return error instanceof Error ? error.message : fallback;
}
