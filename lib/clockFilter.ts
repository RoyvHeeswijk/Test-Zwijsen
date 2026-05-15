import type { ParsedExercise } from "@/lib/types";

const CLOCK_REGEX =
  /\b(klok|kloklezen|tijd|uur|uren|minuut|minuten|half|kwart|voor|over|wijzer|wijzers|digitale|analoge|analoog|middag|ochtend|avond)\b/i;

export function isClockExercise(exercise: ParsedExercise): boolean {
  const text = `${exercise.label}\n${exercise.content}`.toLowerCase();
  if (CLOCK_REGEX.test(text)) return true;

  // Extra vangnet voor veelvoorkomende tijd-notaties, zonder te breed te worden.
  // Voorbeelden: "7:15", "07.30", "12:00"
  if (/\b([01]?\d|2[0-3])[:.][0-5]\d\b/.test(text)) return true;

  return false;
}

export function filterClockExercises(exercises: ParsedExercise[]): ParsedExercise[] {
  return (Array.isArray(exercises) ? exercises : []).filter(isClockExercise);
}

