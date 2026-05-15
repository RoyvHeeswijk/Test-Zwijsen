import type { ParsedExercise, ParsedExercisesResult } from "./types";

/**
 * Schoont ruwe tekst op voor verdere verwerking.
 */
export function cleanOcrText(raw: string): string {
  let text = raw.trim();

  // Normaliseer meerdere spaties tot één spatie per regel
  text = text
    .split("\n")
    .map((line) => line.replace(/  +/g, " ").trim())
    .join("\n");

  // Verwijder meer dan twee opeenvolgende lege regels
  text = text.replace(/\n{3,}/g, "\n\n");

  return text;
}

/**
 * Herkent opdrachten/vragen op basis van veelvoorkomende patronen
 * (bijv. "Opdracht 1", "Vraag 2", "1.", "2)").
 */
export function parseExerciseText(rawText: string): ParsedExercisesResult {
  const lines = cleanOcrText(rawText).split("\n");
  const exercises: ParsedExercise[] = [];

  const headerRegex =
    /^\s*(opdracht|vraag|exercise)\s*([0-9]+[a-zA-Z]?|[ivxIVX]+)?\s*[:.)-]?\s*(.*)$/i;
  const numberedHeaderRegex = /^\s*([0-9]{1,2}[a-zA-Z]?)\s*[\).:-]\s+(.+)$/;
  const letterHeaderRegex = /^\s*([a-z])\s*[\).:-]\s+(.+)$/i;
  const numberOnlyRegex = /^\s*([0-9]{1,2}[a-zA-Z]?)\s*[\).:-]?\s*$/;
  const noisyTitleRegex = /^(naam|datum|groep|klas|lesdoel|werkblad|pagina)\b/i;
  const imperativeStartRegex =
    /^(lees|maak|schrijf|reken|kleur|omcirkel|vul|zet|trek|verbeter|kies|antwoord|los|onderstreep|verbind|tel|kruis|streep|bekijk)\b/i;

  let current: ParsedExercise | null = null;
  let pendingNumberLabel: string | null = null;

  const pushCurrent = () => {
    if (!current) return;
    const active = current as ParsedExercise;
    active.content = active.content.trim();
    if (active.content.length >= 8) {
      exercises.push(active);
    }
    current = null;
  };

  const startExercise = ({
    label,
    type,
    content,
    lineIndex,
    confidence,
    rawSource,
  }: {
    label: string;
    type: ParsedExercise["type"];
    content: string;
    lineIndex: number;
    confidence: number;
    rawSource: string;
  }) => {
    pushCurrent();
    current = {
      id: `exercise-${exercises.length + 1}`,
      type,
      label,
      content: content.trim(),
      startLine: lineIndex + 1,
      endLine: lineIndex + 1,
      confidence,
      rawSource,
    };
  };

  for (let index = 0; index < lines.length; index++) {
    const originalLine = lines[index];
    const line = originalLine.trim();

    if (!line) {
      pendingNumberLabel = null;
      continue;
    }

    if (line.length < 3 && !numberOnlyRegex.test(line)) {
      continue;
    }

    if (noisyTitleRegex.test(line)) {
      continue;
    }

    const explicitHeader = line.match(headerRegex);
    const numberedHeader = line.match(numberedHeaderRegex);
    const letterHeader = line.match(letterHeaderRegex);
    const numberOnly = line.match(numberOnlyRegex);

    if (explicitHeader) {
      const keyword = explicitHeader[1].toLowerCase();
      const number = explicitHeader[2]?.trim();
      const trailingText = explicitHeader[3] ?? "";
      const type = keyword === "vraag" ? "vraag" : "opdracht";
      const label = number ? `${keyword} ${number}` : keyword;
      startExercise({
        label,
        type,
        content: trailingText,
        lineIndex: index,
        confidence: 0.96,
        rawSource: line,
      });
      pendingNumberLabel = null;
      continue;
    }

    if (numberedHeader) {
      const number = numberedHeader[1];
      const trailingText = numberedHeader[2] ?? "";
      startExercise({
        label: `opdracht ${number}`,
        type: "opdracht",
        content: trailingText,
        lineIndex: index,
        confidence: 0.88,
        rawSource: line,
      });
      pendingNumberLabel = null;
      continue;
    }

    if (letterHeader && current !== null) {
      const letter = letterHeader[1].toLowerCase();
      const trailingText = letterHeader[2] ?? "";
      const active = current as ParsedExercise;
      active.content += `\n${letter}) ${trailingText}`;
      active.endLine = index + 1;
      continue;
    }

    if (numberOnly) {
      pendingNumberLabel = numberOnly[1];
      continue;
    }

    const startsLikeExerciseText = imperativeStartRegex.test(line) || line.endsWith("?");
    if (pendingNumberLabel && startsLikeExerciseText) {
      startExercise({
        label: `opdracht ${pendingNumberLabel}`,
        type: line.endsWith("?") ? "vraag" : "opdracht",
        content: line,
        lineIndex: index,
        confidence: 0.84,
        rawSource: `${pendingNumberLabel} ${line}`,
      });
      pendingNumberLabel = null;
      continue;
    }

    if (!current && startsLikeExerciseText) {
      startExercise({
        label: `opdracht ${exercises.length + 1}`,
        type: line.endsWith("?") ? "vraag" : "opdracht",
        content: line,
        lineIndex: index,
        confidence: 0.7,
        rawSource: line,
      });
      continue;
    }

    if (!current) {
      startExercise({
        label: `tekstblok ${exercises.length + 1}`,
        type: "onbekend",
        content: line,
        lineIndex: index,
        confidence: 0.4,
        rawSource: line,
      });
      continue;
    }

    const active = current as ParsedExercise;
    active.content += `\n${line}`;
    active.endLine = index + 1;
  }

  pushCurrent();

  // TODO: Later vervangen door AI prompt parsing voor nauwkeurigere segmentatie.
  // TODO: Voeg hier later classificatie toe per opdrachttype.
  // TODO: Klaarzetten voor database-opslag met stabiele IDs.
  return {
    exercises,
    raw: rawText,
  };
}
