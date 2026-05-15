"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import GeneratedExercisePlayer from "@/components/GeneratedExercisePlayer";
import WorkflowStepper, { type WorkflowStepId } from "@/components/WorkflowStepper";
import type { GeneratedInteractiveExercise } from "@/lib/generatedExercise";
import type { GenerateExerciseApiResponse, ParsedExercise } from "@/lib/types";
import { useExerciseStore } from "@/lib/exerciseStore";

type GenerationState = {
  status: "idle" | "generating" | "success" | "error";
  output: GeneratedInteractiveExercise | null;
  error: string | null;
  provider: "pollinations" | "local" | null;
  model: string | null;
  fallbackNote: string | null;
};

const INITIAL_GENERATION: GenerationState = {
  status: "idle",
  output: null,
  error: null,
  provider: null,
  model: null,
  fallbackNote: null,
};

export default function KloklezenPage() {
  const { sourceExercises, clearSourceExercises } = useExerciseStore();
  const [step, setStep] = useState<WorkflowStepId>("source");
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [generation, setGeneration] = useState<GenerationState>(INITIAL_GENERATION);

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!normalizedQuery) return sourceExercises;
    return sourceExercises.filter((ex) =>
      `${ex.label}\n${ex.content}`.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery, sourceExercises]);

  const selectedExercises = useMemo(
    () => sourceExercises.filter((ex) => selectedIds.has(ex.id)),
    [selectedIds, sourceExercises]
  );

  const hasSources = sourceExercises.length > 0;
  const canGenerate = hasSources && generation.status !== "generating";

  async function handleGenerate() {
    if (!canGenerate) return;
    setGeneration({ ...INITIAL_GENERATION, status: "generating" });
    setStep("practice");

    const basis: ParsedExercise[] = selectedExercises.length
      ? selectedExercises
      : sourceExercises;

    try {
      const response = await fetch("/api/generate-clock-exercise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exercises: basis }),
      });

      const payload = (await response.json()) as
        | GenerateExerciseApiResponse
        | { error?: string };

      if (!response.ok || !("generatedExercise" in payload)) {
        const message =
          "error" in payload && typeof payload.error === "string"
            ? payload.error
            : "Kon geen opdracht maken.";
        throw new Error(message);
      }

      const success = payload as GenerateExerciseApiResponse;
      setGeneration({
        status: "success",
        output: success.generatedExercise,
        error: null,
        provider: success.provider,
        model: success.model,
        fallbackNote: success.fallbackNote ?? null,
      });
    } catch (error) {
      setGeneration({
        ...INITIAL_GENERATION,
        status: "error",
        error: error instanceof Error ? error.message : "Kon geen opdracht maken.",
      });
    }
  }

  const steps = [
    {
      id: "source" as const,
      title: "1. Bronmateriaal",
      description: hasSources
        ? `${sourceExercises.length} opdracht${sourceExercises.length === 1 ? "" : "en"} klaar`
        : "Eerst scannen",
    },
    {
      id: "practice" as const,
      title: "2. Oefenen",
      description:
        generation.status === "generating"
          ? "Bezig met genereren..."
          : generation.output
            ? "4 opdracht-versies klaar"
            : "Klik genereren",
      disabled: !hasSources,
    },
  ];

  return (
    <main className="app-shell flex-1 flex items-start justify-center px-4 py-10 md:py-12">
      <div className="surface-card w-full max-w-6xl rounded-3xl p-6 md:p-8 space-y-6 overflow-hidden relative">
        <div className="accent-strip absolute inset-x-0 top-0 h-2" />

        <header className="pt-2 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <span className="hero-badge inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold">
              Kloklezen
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 mt-3">
              Maak interactieve klok-oefeningen
            </h1>
            <p className="text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
              Kies je gescande bronopdrachten en klik op &ldquo;Maak opdrachten&rdquo;. Je krijgt
              automatisch 4 versies: klok lezen, wijzers zetten, juiste klok kiezen en een zin
              aanvullen. Geen account of sleutel nodig.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="secondary-btn px-4 py-2 text-xs font-semibold text-slate-700 rounded-xl"
            >
              Home
            </Link>
            <Link
              href="/scanner"
              className="secondary-btn px-4 py-2 text-xs font-semibold text-slate-700 rounded-xl"
            >
              Scanner
            </Link>
          </div>
        </header>

        <WorkflowStepper steps={steps} current={step} onSelect={setStep} />

        {step === "source" ? (
          <StepSource
            sourceExercises={sourceExercises}
            filtered={filtered}
            query={query}
            setQuery={setQuery}
            selectedIds={selectedIds}
            setSelectedIds={setSelectedIds}
            clearSourceExercises={() => {
              clearSourceExercises();
              setSelectedIds(new Set());
              setGeneration(INITIAL_GENERATION);
            }}
            onGenerate={handleGenerate}
            canGenerate={canGenerate}
            isGenerating={generation.status === "generating"}
          />
        ) : null}

        {step === "practice" ? (
          <StepPractice
            generation={generation}
            onBack={() => setStep("source")}
            onRegenerate={handleGenerate}
            canRegenerate={canGenerate}
          />
        ) : null}
      </div>
    </main>
  );
}

function StepSource({
  sourceExercises,
  filtered,
  query,
  setQuery,
  selectedIds,
  setSelectedIds,
  clearSourceExercises,
  onGenerate,
  canGenerate,
  isGenerating,
}: {
  sourceExercises: ParsedExercise[];
  filtered: ParsedExercise[];
  query: string;
  setQuery: (q: string) => void;
  selectedIds: Set<string>;
  setSelectedIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  clearSourceExercises: () => void;
  onGenerate: () => void;
  canGenerate: boolean;
  isGenerating: boolean;
}) {
  if (sourceExercises.length === 0) {
    return (
      <section className="soft-panel rounded-2xl p-6 text-sm text-slate-700 space-y-3">
        <h2 className="text-base font-bold text-slate-900">Nog geen bronmateriaal</h2>
        <p>
          Ga eerst naar de{" "}
          <Link className="text-blue-700 underline" href="/scanner">
            scanner
          </Link>
          , scan een werkblad en klik op &ldquo;Gebruik deze opdrachten voor Kloklezen&rdquo;.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-base font-bold text-slate-900">Kies bronopdrachten</h2>
          <p className="text-xs text-slate-600 mt-1">
            {sourceExercises.length} totaal • {selectedIds.size} geselecteerd
            {selectedIds.size === 0 ? " (alle worden gebruikt)" : ""}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter..."
            className="soft-panel rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-300"
          />
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            className="secondary-btn px-3 py-2 text-xs font-semibold rounded-xl"
          >
            Selectie wissen
          </button>
          <button
            type="button"
            onClick={clearSourceExercises}
            className="secondary-btn px-3 py-2 text-xs font-semibold rounded-xl text-red-700"
          >
            Bron wissen
          </button>
        </div>
      </div>

      <div className="grid gap-2 max-h-[460px] overflow-auto pr-1 sm:grid-cols-2">
        {filtered.map((exercise) => {
          const checked = selectedIds.has(exercise.id);
          return (
            <label
              key={exercise.id}
              className={[
                "block rounded-2xl p-3 cursor-pointer select-none border transition",
                checked
                  ? "border-blue-500 bg-blue-50"
                  : "border-slate-200 bg-white hover:border-blue-300",
              ].join(" ")}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 capitalize">
                    {exercise.label}
                  </p>
                  <p className="mt-1 text-xs text-slate-700 whitespace-pre-wrap leading-relaxed line-clamp-4">
                    {exercise.content}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => {
                    setSelectedIds((prev) => {
                      const next = new Set(prev);
                      if (next.has(exercise.id)) next.delete(exercise.id);
                      else next.add(exercise.id);
                      return next;
                    });
                  }}
                  className="mt-1 h-4 w-4 accent-blue-600"
                />
              </div>
            </label>
          );
        })}
      </div>

      <div className="flex justify-end pt-2 border-t border-slate-200">
        <button
          type="button"
          onClick={onGenerate}
          disabled={!canGenerate}
          className="primary-btn px-6 py-3 text-base font-semibold rounded-xl text-white disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isGenerating ? "Bezig met maken..." : "Maak 4 opdrachten →"}
        </button>
      </div>
    </section>
  );
}

function StepPractice({
  generation,
  onBack,
  onRegenerate,
  canRegenerate,
}: {
  generation: GenerationState;
  onBack: () => void;
  onRegenerate: () => void;
  canRegenerate: boolean;
}) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-base font-bold text-slate-900">Oefenen</h2>
          <p className="text-xs text-slate-600 mt-1">
            Kies links een opdracht-type en vul rechts het antwoord in.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="secondary-btn px-4 py-2 text-xs font-semibold rounded-xl"
          >
            ← Terug naar bronmateriaal
          </button>
          <button
            type="button"
            onClick={onRegenerate}
            disabled={!canRegenerate}
            className="secondary-btn px-4 py-2 text-xs font-semibold rounded-xl disabled:opacity-50"
          >
            {generation.status === "generating" ? "Bezig..." : "Nieuwe set maken"}
          </button>
        </div>
      </div>

      {generation.status === "generating" ? (
        <div className="soft-panel rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800">Bezig met genereren...</p>
          <p className="text-xs text-slate-600">
            De AI maakt 4 verschillende opdrachten op basis van je bronmateriaal.
          </p>
        </div>
      ) : null}

      {generation.status === "error" && generation.error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {generation.error}
        </div>
      ) : null}

      {generation.output ? (
        <GeneratedExercisePlayer
          exercise={generation.output}
          provider={generation.provider}
          model={generation.model}
          fallbackNote={generation.fallbackNote}
        />
      ) : null}
    </section>
  );
}
