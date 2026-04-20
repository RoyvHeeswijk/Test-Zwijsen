import { NextResponse } from "next/server";
import type { ParsedExercise, GenerateExerciseApiResponse } from "@/lib/types";

interface GenerateExerciseRequest {
  exercises?: ParsedExercise[];
}

interface OpenAIResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as GenerateExerciseRequest;
    const exercises = Array.isArray(body.exercises) ? body.exercises : [];
    const compactExercises = exercises
      .map((exercise) => ({
        label: exercise.label,
        type: exercise.type,
        content: exercise.content,
      }))
      .filter((exercise) => exercise.content.trim().length > 0);

    if (!compactExercises.length) {
      return NextResponse.json(
        { error: "Geen opdrachten beschikbaar om op te baseren." },
        { status: 400 }
      );
    }

    const openAiKey = process.env.OPENAI_API_KEY?.trim();
    const groqKey = process.env.GROQ_API_KEY?.trim();
    const useOpenAI = Boolean(openAiKey);
    const apiKey = useOpenAI ? openAiKey : groqKey;
    const provider = useOpenAI ? "openai" : "groq";
    const model = useOpenAI
      ? process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini"
      : process.env.GROQ_TEXT_MODEL?.trim() || "llama-3.1-8b-instant";
    const endpoint = useOpenAI
      ? "https://api.openai.com/v1/chat/completions"
      : "https://api.groq.com/openai/v1/chat/completions";

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "Geen AI key gevonden. Zet OPENAI_API_KEY (ChatGPT) of GROQ_API_KEY in .env.",
        },
        { status: 500 }
      );
    }

    const prompt = `
Maak 1 nieuwe, originele basisschoolopdracht in het Nederlands op basis van de stijl en moeilijkheid van deze voorbeelden.
De opdracht moet:
- duidelijk zijn voor een leerling;
- uit 3 tot 5 korte deelvragen/instructies bestaan;
- een titel hebben;
- geen exacte zinnen kopieren uit de voorbeelden.

Geef alleen platte tekst terug in dit formaat:
Titel: ...
Opdracht:
1. ...
2. ...

Voorbeelden:
${JSON.stringify(compactExercises, null, 2)}
`.trim();

    const completionResponse = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.7,
        max_tokens: 500,
        messages: [
          {
            role: "system",
            content:
              "Je bent een didactische auteur voor het Nederlandse basisonderwijs. Je schrijft helder, concreet en leerlingvriendelijk.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
      }),
      cache: "no-store",
    });

    if (!completionResponse.ok) {
      const errorText = await completionResponse.text();
      return NextResponse.json(
        { error: `AI generatie mislukt: ${errorText}` },
        { status: completionResponse.status }
      );
    }

    const data = (await completionResponse.json()) as OpenAIResponse;
    const generatedExercise = data.choices?.[0]?.message?.content?.trim();

    if (!generatedExercise) {
      return NextResponse.json(
        { error: "Lege AI response ontvangen." },
        { status: 500 }
      );
    }

    const response: GenerateExerciseApiResponse = {
      generatedExercise,
      model,
      provider,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("generate-exercise route error:", error);
    return NextResponse.json(
      { error: "Kon geen nieuwe opdracht genereren." },
      { status: 500 }
    );
  }
}
