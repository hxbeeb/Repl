import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { parseGeneratedApp } from "@/lib/codegen";
import { CONFIRMATION_SYSTEM_PROMPT, parseClassification } from "@/lib/confirmation";
import { buildSystemPrompt, getDefaultCommands } from "@/lib/prompts";
import { normalizeTechConfig } from "@/lib/tech-config";
import type { TechConfig } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: Request) {
  try {
    const { prompt, model, techConfig: rawConfig } = (await request.json()) as {
      prompt?: string;
      model?: string;
      techConfig?: Partial<TechConfig>;
    };

    if (!prompt?.trim()) {
      return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
    }

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "Missing GEMINI_API_KEY in the server environment." },
        { status: 500 }
      );
    }

    const techConfig = normalizeTechConfig(rawConfig);
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const allowedModels = ["gemini-2.5-flash", "gemini-2.5-pro"];
    const selectedModel = allowedModels.includes(model ?? "") ? model! : "gemini-2.5-flash";

    // Classify whether the prompt is an app-build request and whether it is complex
    const confirm = await ai.models.generateContent({
      model: selectedModel,
      contents: prompt.trim(),
      config: {
        systemInstruction: CONFIRMATION_SYSTEM_PROMPT,
        temperature: 0.1,
      },
    });

    const classification = parseClassification(confirm.text);

    if (!classification.allowed) {
      return NextResponse.json(
        {
          error: techConfig.mobileEnabled
            ? "It only builds websites and mobile apps."
            : "It only builds websites and web apps.",
        },
        { status: 403 }
      );
    }

    const splitArchitecture =
      techConfig.backend !== "none" &&
      (techConfig.splitMode === "split" ||
        (techConfig.splitMode === "auto" && classification.complexity === "complex"));

    const systemPrompt = buildSystemPrompt(techConfig, splitArchitecture);
    const defaultCommands = getDefaultCommands(techConfig, splitArchitecture);

    const response = await ai.models.generateContent({
      model: selectedModel,
      contents: prompt.trim(),
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.3,
        maxOutputTokens: selectedModel === "gemini-2.5-pro" ? 65536 : 65000,
        ...(selectedModel === "gemini-2.5-pro"
          ? { thinkingConfig: { thinkingBudget: 8000 } }
          : {}),
      },
    });

    const text = response.text?.trim();
    if (!text) throw new Error("Gemini did not return any text.");

    console.log(
      `[generate] model=${selectedModel} fe=${techConfig.mobileEnabled ? "react-native" : techConfig.frontend} be=${techConfig.backend} split=${splitArchitecture} complexity=${classification.complexity} length=${text.length}`
    );

    const generated = parseGeneratedApp(text, defaultCommands);
    return NextResponse.json({
      ...generated,
      meta: {
        frontend: techConfig.mobileEnabled ? "react-native" : techConfig.frontend,
        backend: techConfig.backend,
        mobile: techConfig.mobileEnabled,
        split: splitArchitecture,
        complexity: classification.complexity,
      },
    });
  } catch (error) {
    console.error("Generate API failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate application code." },
      { status: 500 }
    );
  }
}
