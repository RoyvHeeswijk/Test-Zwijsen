import { NextResponse } from "next/server";
import { generateInteractiveExercise } from "@/lib/generateExerciseApi";
import type { ParsedExercise } from "@/lib/types";

interface GenerateExerciseRequest {
  exercises?: ParsedExercise[];
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as GenerateExerciseRequest;
    const exercises = Array.isArray(body.exercises) ? body.exercises : [];
    const result = await generateInteractiveExercise(exercises);
    return NextResponse.json(result);
  } catch (error) {
    console.error("generate-clock-exercise route error:", error);
    const message =
      error instanceof Error ? error.message : "Kon geen klok-opdracht genereren.";
    const status = message.includes("Geen opdrachten") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
