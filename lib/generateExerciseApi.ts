import {
  buildFourVariantPrompt,
  createFourVariantFallback,
  parseGeneratedInteractiveExercise,
  type GeneratedInteractiveExercise,
} from "@/lib/generatedExercise";
import type { ParsedExercise } from "@/lib/types";

export interface GenerateExerciseResult {
  generatedExercise: GeneratedInteractiveExercise;
  model: string;
  provider: "pollinations" | "local";
  fallback?: boolean;
  fallbackNote?: string;
}

function compactExercises(exercises: ParsedExercise[]) {
  return exercises
    .map((exercise) => ({
      label: exercise.label,
      type: exercise.type,
      content: exercise.content,
    }))
    .filter((exercise) => exercise.content.trim().length > 0);
}

async function callPollinations(prompt: string): Promise<string> {
  const url = "https://text.pollinations.ai/";
  const body = {
    messages: [
      {
        role: "system",
        content:
          "Je bent een didactische auteur voor het Nederlandse basisonderwijs. Antwoord uitsluitend met geldige JSON volgens het schema, geen extra tekst.",
      },
      { role: "user", content: prompt },
    ],
    model: "openai",
    jsonMode: true,
    seed: Math.floor(Math.random() * 1_000_000),
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Pollinations status ${response.status}`);
    }
    const text = (await response.text()).trim();
    if (!text) throw new Error("Lege response van Pollinations.");
    return text;
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateInteractiveExercise(
  exercises: ParsedExercise[]
): Promise<GenerateExerciseResult> {
  const compact = compactExercises(exercises);
  if (!compact.length) {
    throw new Error("Geen opdrachten beschikbaar om op te baseren.");
  }

  const prompt = buildFourVariantPrompt(compact);

  try {
    const raw = await callPollinations(prompt);
    let parsed = parseGeneratedInteractiveExercise(raw);
    if (!parsed) {
      const retry = await callPollinations(
        `${prompt}\n\nLET OP: vorige output was geen geldige JSON. Geef nu uitsluitend geldige JSON met EXACT 4 items (clock, set_clock, match_clock, fill).`
      );
      parsed = parseGeneratedInteractiveExercise(retry);
    }

    if (parsed && parsed.items.length >= 4) {
      return { generatedExercise: parsed, model: "pollinations-openai", provider: "pollinations" };
    }

    return {
      generatedExercise: createFourVariantFallback(compact),
      model: "lokaal-fallback",
      provider: "local",
      fallback: true,
      fallbackNote:
        parsed && parsed.items.length < 4
          ? "AI gaf minder dan 4 opdrachten terug — lokale versie met alle 4 typen geladen."
          : "AI gaf geen geldige opdracht terug — lokale versie met de 4 vaste opdrachttypen geladen.",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "AI onbereikbaar.";
    return {
      generatedExercise: createFourVariantFallback(compact),
      model: "lokaal-fallback",
      provider: "local",
      fallback: true,
      fallbackNote: `AI niet bereikbaar (${message.slice(0, 120)}). Lokale 4-variant oefening geladen.`,
    };
  }
}
