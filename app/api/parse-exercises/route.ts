import { NextResponse } from "next/server";
import { parseExerciseText } from "@/lib/cleanText";
import type { ParseApiResponse, ParsedExercise } from "@/lib/types";

interface GroqExercise {
  label?: string;
  type?: "opdracht" | "vraag" | "onbekend";
  content?: string;
}

const GROQ_FREE_VISION_MODEL = "meta-llama/llama-4-scout-17b-16e-instruct";

interface GroqApiErrorPayload {
  error?: {
    message?: string;
    code?: string;
    type?: string;
  };
}

interface GroqCallResult {
  ok: boolean;
  status: number;
  content?: string;
  errorMessage?: string;
  errorCode?: string;
}

function normalizeGroqOutput(raw: string): ParsedExercise[] {
  const firstBrace = raw.indexOf("{");
  const lastBrace = raw.lastIndexOf("}");
  const jsonPart =
    firstBrace >= 0 && lastBrace > firstBrace
      ? raw.slice(firstBrace, lastBrace + 1)
      : raw;

  const parsed = JSON.parse(jsonPart) as { exercises?: GroqExercise[] };
  const exercises = Array.isArray(parsed.exercises) ? parsed.exercises : [];

  return exercises
    .map((item, index) => {
      const content = (item.content ?? "").trim();
      if (!content) return null;

      return {
        id: `exercise-${index + 1}`,
        type:
          item.type === "opdracht" || item.type === "vraag"
            ? item.type
            : "onbekend",
        label: (item.label ?? `opdracht ${index + 1}`).trim(),
        content,
        startLine: 0,
        endLine: 0,
        confidence: 0.9,
        rawSource: content,
      } satisfies ParsedExercise;
    })
    .filter((item): item is ParsedExercise => item !== null);
}

async function callGroqVisionModel(
  apiKey: string,
  model: string,
  userContent: Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
  >
): Promise<GroqCallResult> {
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.05,
      max_tokens: 1800,
      messages: [
        {
          role: "system",
          content:
            "Je bent een nauwkeurige parser voor Nederlandse basisschool-werkbladen en geeft altijd strikt JSON terug.",
        },
        { role: "user", content: userContent },
      ],
      response_format: { type: "json_object" },
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    const errorText = await response.text();
    let payload: GroqApiErrorPayload | null = null;
    try {
      payload = JSON.parse(errorText) as GroqApiErrorPayload;
    } catch {
      payload = null;
    }

    return {
      ok: false,
      status: response.status,
      errorCode: payload?.error?.code,
      errorMessage: payload?.error?.message ?? errorText,
    };
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content ?? "";
  if (!content) {
    return {
      ok: false,
      status: response.status,
      errorMessage: "Lege response van Groq",
    };
  }

  return { ok: true, status: response.status, content };
}

async function parseWithGroq(
  rawText: string,
  pageImages: string[]
): Promise<ParsedExercise[]> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY ontbreekt");
  }

  if (!pageImages.length) {
    throw new Error("Geen pagina-afbeeldingen meegegeven voor vision parsing");
  }

  const prompt = `
Je krijgt pagina-afbeeldingen van een basisschool-werkblad/PDF.
Lees de inhoud VISUEEL uit de pagina's en segmenteer naar losse opdrachten.
Gebruik OCR-tekst alleen als extra context.

Antwoord ALLEEN als JSON in exact dit formaat:
{
  "exercises": [
    {
      "label": "opdracht 1",
      "type": "opdracht",
      "content": "volledige tekst van deze opdracht"
    }
  ]
}

Regels:
- Maak meerdere opdrachten als de tekst meerdere vragen/opdrachten bevat.
- Gebruik type "vraag" als het expliciet een vraag is, anders "opdracht".
- Laat antwoordregels en invullijnen bij dezelfde opdracht horen.
- Neem ook opdrachten mee die verspreid staan over meerdere regels of kolommen.
- Geen markdown, geen extra tekst.

OCR tekst:
"""${rawText}"""
`.trim();

  const configuredModel = process.env.GROQ_VISION_MODEL?.trim();
  const modelCandidates = Array.from(
    new Set(
      [configuredModel, GROQ_FREE_VISION_MODEL].filter(
        (item): item is string => Boolean(item)
      )
    )
  );
  const userContent: Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
  > = [{ type: "text", text: prompt }];

  for (const imageUrl of pageImages) {
    userContent.push({
      type: "image_url",
      image_url: { url: imageUrl },
    });
  }

  let lastError = "Onbekende Groq fout";

  for (const model of modelCandidates) {
    const result = await callGroqVisionModel(apiKey, model, userContent);
    if (result.ok && result.content) {
      return normalizeGroqOutput(result.content);
    }

    lastError = `Groq API error ${result.status}: ${result.errorMessage ?? "onbekend"}`;

    if (result.errorCode === "model_decommissioned") {
      continue;
    }
    if (result.errorCode === "insufficient_balance") {
      throw new Error(
        "Groq saldo/credits op. Zet Billing aan of gebruik de heuristische fallback zonder Groq."
      );
    }

    throw new Error(lastError);
  }

  throw new Error(lastError);
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { rawText?: string; pageImages?: string[] };
    const rawText = body.rawText?.trim() ?? "";
    const pageImages = Array.isArray(body.pageImages)
      ? body.pageImages.filter(
          (img) => typeof img === "string" && img.startsWith("data:image/")
        )
      : [];

    if (!rawText) {
      return NextResponse.json(
        { error: "rawText is verplicht" },
        { status: 400 }
      );
    }

    const heuristic = parseExerciseText(rawText);

    let engine: ParseApiResponse["engine"] = "heuristic";
    let exercises = heuristic.exercises;
    let warning: string | undefined;

    if (process.env.GROQ_API_KEY) {
      try {
        const groqExercises = await parseWithGroq(rawText, pageImages);
        if (groqExercises.length > 0) {
          exercises = groqExercises;
          engine = "groq";
        }
      } catch (error) {
        console.error("Groq parsing mislukt, fallback naar heuristiek:", error);
        warning = error instanceof Error ? error.message : "Groq parsing mislukt";
      }
    }

    const response: ParseApiResponse = {
      exercises,
      raw: rawText,
      engine,
      warning,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("parse-exercises route error:", error);
    return NextResponse.json(
      { error: "Kon opdrachten niet parsen" },
      { status: 500 }
    );
  }
}
