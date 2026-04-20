"use client";

import type { ExtractionResult, ParseEngine, ParsedExercise } from "@/lib/types";

interface ExtractionResultProps {
  result: ExtractionResult;
  parsedExercises: ParsedExercise[];
  parseEngine: ParseEngine;
  onGenerateExercise: () => void;
  generatedExercise: string | null;
  generationModel: string | null;
  generationProvider: "openai" | "groq" | null;
  generationError: string | null;
  isGeneratingExercise: boolean;
}

export default function ExtractionResultView({
  result,
  parsedExercises,
  parseEngine,
  onGenerateExercise,
  generatedExercise,
  generationModel,
  generationProvider,
  generationError,
  isGeneratingExercise,
}: ExtractionResultProps) {
  const methodLabel =
    result.method === "pdf-text" ? "Embedded tekst" : "OCR (scan)";

  const startsWithCommandVerb = (text: string) => {
    const lower = text.toLowerCase();
    const verbs = [
      "schrijf",
      "vul",
      "kies",
      "kleur",
      "lees",
      "reken",
      "maak",
      "zet",
      "trek",
      "omcirkel",
      "onderstreep",
      "beantwoord",
      "leg uit",
      "verbind",
    ];
    return verbs.some((verb) => lower.startsWith(verb));
  };

  const getExerciseReason = (exercise: ParsedExercise) => {
    const reasons: string[] = [];
    const text = exercise.content.trim();
    const lowerLabel = exercise.label.toLowerCase();

    if (exercise.type === "vraag" || text.endsWith("?")) {
      reasons.push("dit is geclassificeerd als vraag (vraagvorm of vraagteken)");
    }

    if (lowerLabel.includes("opdracht") || /\d/.test(exercise.label)) {
      reasons.push("de kop bevat een opdrachtlabel of nummering");
    }

    if (startsWithCommandVerb(text)) {
      reasons.push("de tekst start met een werkwoord in opdrachtvorm");
    }

    if (!reasons.length) {
      reasons.push("de inhoud is semantisch een zelfstandige instructie");
    }

    return reasons.join("; ");
  };

  const getBoundaryReason = (index: number) => {
    if (index === 0) {
      return "grens start bij de eerste herkende kop/instructieregel";
    }
    return "grens getrokken waar een nieuwe kop, nummering of duidelijke opdrachtzin begint";
  };

  return (
    <div className="w-full space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-800">
          Uitleg van segmentatie
        </h3>
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span>{result.pageCount} pagina{result.pageCount !== 1 ? "'s" : ""}</span>
          <span>Methode: {methodLabel}</span>
          {result.confidence !== null && (
            <span>Betrouwbaarheid: {Math.round(result.confidence)}%</span>
          )}
        </div>
      </div>

      <div className="soft-panel rounded-2xl p-4 text-sm text-slate-700 leading-relaxed">
        Onderstaande kopjes zijn als opdracht of vraag gemarkeerd omdat ze
        zelfstandig uitvoerbaar zijn voor een leerling (bijvoorbeeld door een
        opdrachtwerkwoord, vraagvorm of nummering). De grens tussen twee
        opdrachten ligt op het punt waar een nieuwe opdrachtkop, nieuwe
        nummering of nieuwe instructieregel start.
      </div>

      <div className="pt-2 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-slate-800">
            Herkende opdrachten
          </h4>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500">
              {parsedExercises.length} gevonden ({parseEngine === "groq" ? "Groq AI" : "Heuristiek"})
            </span>
            <button
              type="button"
              onClick={onGenerateExercise}
              disabled={isGeneratingExercise || parsedExercises.length === 0}
              className="primary-btn px-3 py-1.5 text-xs font-semibold text-white rounded-lg transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isGeneratingExercise ? "Genereren..." : "Genereer nieuwe opdracht"}
            </button>
          </div>
        </div>

        {parsedExercises.length === 0 ? (
          <p className="soft-panel text-sm text-slate-600 rounded-xl p-3">
            Geen losse opdrachten herkend in deze tekst.
          </p>
        ) : (
          <div className="space-y-2">
            {parsedExercises.map((exercise, index) => (
              <div
                key={exercise.id}
                className="surface-card rounded-2xl p-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-900 capitalize">
                    {exercise.label}
                  </p>
                  <span className="text-xs text-slate-500">
                    zekerheid: {Math.round(exercise.confidence * 100)}%
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {exercise.content}
                </p>
                <div className="mt-3 soft-panel rounded-xl p-3 text-xs text-slate-600 space-y-1">
                  <p>
                    <span className="font-semibold text-slate-800">
                      Waarom dit een opdracht is:{" "}
                    </span>
                    {getExerciseReason(exercise)}.
                  </p>
                  <p>
                    <span className="font-semibold text-slate-800">
                      Waar de grens is getrokken:{" "}
                    </span>
                    {getBoundaryReason(index)}.
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {(generationError || generatedExercise) && (
        <div className="pt-2 space-y-2">
          <h4 className="text-sm font-semibold text-slate-800">Nieuwe opdracht (AI)</h4>

          {generationError && (
            <p className="soft-panel text-sm text-red-700 rounded-xl p-3">
              {generationError}
            </p>
          )}

          {generatedExercise && (
            <div className="soft-panel rounded-2xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-slate-500">
                  Gegenereerd met{" "}
                  {generationProvider
                    ? `${generationProvider.toUpperCase()} - ${generationModel ?? "AI-model"}`
                    : generationModel ?? "AI-model"}
                </span>
              </div>
              <pre className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed font-sans">
                {generatedExercise}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
