"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import FileUploader from "@/components/FileUploader";
import PdfPreview from "@/components/PdfPreview";
import ExtractionResultView from "@/components/OcrResult";
import { parseExerciseText } from "@/lib/cleanText";
import { extractTextFromPdf, renderPdfPagesForVision } from "@/lib/pdf";
import { useExerciseStore } from "@/lib/exerciseStore";
import { filterClockExercises } from "@/lib/clockFilter";
import type { GeneratedInteractiveExercise } from "@/lib/generatedExercise";
import type {
  GenerateExerciseApiResponse,
  ParseApiResponse,
  ParseEngine,
  ParsedExercise,
  ProcessingState,
} from "@/lib/types";

export default function ScannerPage() {
  const router = useRouter();
  const { setSourceExercises } = useExerciseStore();
  const [clockHandoffError, setClockHandoffError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [parsedExercises, setParsedExercises] = useState<ParsedExercise[]>([]);
  const [parseEngine, setParseEngine] = useState<ParseEngine>("heuristic");
  const [parseWarning, setParseWarning] = useState<string | null>(null);
  const [generatedExercise, setGeneratedExercise] = useState<GeneratedInteractiveExercise | null>(
    null
  );
  const [generationModel, setGenerationModel] = useState<string | null>(null);
  const [generationProvider, setGenerationProvider] = useState<"pollinations" | "local" | null>(null);
  const [isGeneratingExercise, setIsGeneratingExercise] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [state, setState] = useState<ProcessingState>({
    status: "idle",
    progress: "",
    result: null,
    error: null,
  });

  const handleFileSelected = useCallback((selectedFile: File) => {
    setFile(selectedFile);
    setPreviewUrl(URL.createObjectURL(selectedFile));
    setParsedExercises([]);
    setParseEngine("heuristic");
    setParseWarning(null);
    setGeneratedExercise(null);
    setGenerationModel(null);
    setGenerationProvider(null);
    setGenerationError(null);
    setClockHandoffError(null);
    setIsGeneratingExercise(false);
    setState({ status: "idle", progress: "", result: null, error: null });
  }, []);

  const handleError = useCallback((message: string) => {
    setState({ status: "error", progress: "", result: null, error: message });
  }, []);

  async function handleGenerateExercise() {
    if (!parsedExercises.length) {
      setGenerationError("Er zijn nog geen herkende opdrachten om op te baseren.");
      return;
    }

    setIsGeneratingExercise(true);
    setGenerationError(null);

    try {
      const response = await fetch("/api/generate-exercise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exercises: parsedExercises }),
      });

      const payload = (await response.json()) as
        | GenerateExerciseApiResponse
        | { error?: string };

      if (!response.ok || !("generatedExercise" in payload)) {
        const message =
          "error" in payload && typeof payload.error === "string"
            ? payload.error
            : "AI kon geen nieuwe opdracht genereren.";
        throw new Error(message);
      }

      const success = payload as GenerateExerciseApiResponse;
      setGeneratedExercise(success.generatedExercise);
      setGenerationModel(success.model);
      setGenerationProvider(success.provider);
    } catch (error) {
      setGenerationError(
        error instanceof Error ? error.message : "AI kon geen nieuwe opdracht genereren."
      );
    } finally {
      setIsGeneratingExercise(false);
    }
  }

  async function handleProcess() {
    if (!file) return;

    setState({ status: "processing", progress: "Starten...", result: null, error: null });

    try {
      const result = await extractTextFromPdf(file, (progress) => {
        setState((prev) => ({ ...prev, progress }));
      });

      setState((prev) => ({ ...prev, progress: "PDF-pagina's voorbereiden voor AI..." }));
      const pageImages = await renderPdfPagesForVision(file, {
        maxPages: 6,
        onProgress: (progress) => setState((prev) => ({ ...prev, progress })),
      });

      setState((prev) => ({ ...prev, progress: "Opdrachten herkennen..." }));
      try {
        const parseResponse = await fetch("/api/parse-exercises", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rawText: result.cleanedText,
            pageImages,
          }),
        });

        if (!parseResponse.ok) {
          throw new Error("Parse API request mislukt");
        }

        const parsed = (await parseResponse.json()) as ParseApiResponse;
        setParsedExercises(parsed.exercises);
        setParseEngine(parsed.engine);
        setParseWarning(parsed.warning ?? null);
        console.log(`Herkende opdrachten (${parsed.engine}):`, parsed.exercises);
      } catch (parseError) {
        console.error("AI parser mislukt, fallback op lokale parser:", parseError);
        const fallback = parseExerciseText(result.cleanedText);
        setParsedExercises(fallback.exercises);
        setParseEngine("heuristic");
        setParseWarning(parseError instanceof Error ? parseError.message : "AI parser mislukt");
        console.log("Herkende opdrachten (heuristic fallback):", fallback.exercises);
      }

      setState({ status: "success", progress: "", result, error: null });
    } catch (err) {
      console.error("Verwerkingsfout:", err);
      setState({
        status: "error",
        progress: "",
        result: null,
        error: "Er ging iets mis bij het verwerken van de PDF. Probeer het opnieuw.",
      });
    }
  }

  function handleReset() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setParsedExercises([]);
    setParseEngine("heuristic");
    setParseWarning(null);
    setGeneratedExercise(null);
    setGenerationModel(null);
    setGenerationProvider(null);
    setGenerationError(null);
    setClockHandoffError(null);
    setIsGeneratingExercise(false);
    setState({ status: "idle", progress: "", result: null, error: null });
  }

  const isProcessing = state.status === "processing";
  const canUseForClock = parsedExercises.length > 0 && !isProcessing;

  return (
    <main className="app-shell flex-1 flex items-start justify-center px-4 py-12 md:py-14">
      <div className="surface-card w-full max-w-3xl rounded-3xl p-8 md:p-10 space-y-7 overflow-hidden relative">
        <div className="accent-strip absolute inset-x-0 top-0 h-2" />

        <div className="pt-2">
          <span className="hero-badge inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold">
            OCR Prototype voor basisschoolmateriaal
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 mt-3">
            Opdracht Scanner
          </h1>
          <p className="text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
            Upload een PDF van een basisschoolopdracht en laat de tekst automatisch uitlezen.
            Werkt met digitale PDF&apos;s en gescande documenten.
          </p>
        </div>

        <FileUploader onFileSelected={handleFileSelected} onError={handleError} disabled={isProcessing} />

        {previewUrl && file && <PdfPreview src={previewUrl} fileName={file.name} />}

        {state.error && (
          <div className="soft-panel p-4 rounded-2xl border-red-200/80 bg-gradient-to-b from-red-50 to-red-100/75">
            <p className="text-sm text-red-700">{state.error}</p>
          </div>
        )}

        {parseWarning && (
          <div className="soft-panel p-4 rounded-2xl border-amber-200/80 bg-gradient-to-b from-amber-50 to-amber-100/70">
            <p className="text-sm text-amber-800">
              Groq niet gebruikt, fallback naar lokale herkenning: {parseWarning}
            </p>
          </div>
        )}

        {isProcessing && (
          <div className="soft-panel flex items-center gap-3 p-4 rounded-2xl border-blue-200/80 bg-gradient-to-b from-blue-50 to-cyan-50">
            <svg className="animate-spin h-5 w-5 text-blue-600 shrink-0" viewBox="0 0 24 24" fill="none">
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
            <p className="text-sm text-blue-700">{state.progress}</p>
          </div>
        )}

        <div className="flex gap-3">
          {file && !isProcessing && !state.result && (
            <button
              onClick={handleProcess}
              className="primary-btn px-5 py-2.5 text-sm font-semibold rounded-xl text-white transition cursor-pointer"
            >
              Lees tekst uit PDF
            </button>
          )}

          {(file || state.result) && (
            <button
              onClick={handleReset}
              disabled={isProcessing}
              className="secondary-btn px-5 py-2.5 text-sm font-semibold text-slate-700 rounded-xl transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Reset
            </button>
          )}
        </div>

        {state.result && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setClockHandoffError(null);
                const clockOnly = filterClockExercises(parsedExercises);
                if (!clockOnly.length) {
                  setClockHandoffError(
                    "Geen kloklezen-opdrachten gevonden in dit PDF. Er wordt niets doorgestuurd."
                  );
                  return;
                }
                setSourceExercises(clockOnly);
                router.push("/kloklezen");
              }}
              disabled={!canUseForClock}
              className="primary-btn px-5 py-2.5 text-sm font-semibold rounded-xl text-white transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Gebruik deze opdrachten voor Kloklezen
            </button>
            <span className="text-xs text-slate-500">
              Zet {parsedExercises.length} herkende opdracht{parsedExercises.length === 1 ? "" : "en"} door
              naar Kloklezen.
            </span>
          </div>
        )}

        {clockHandoffError && (
          <div className="soft-panel p-4 rounded-2xl border-amber-200/80 bg-gradient-to-b from-amber-50 to-amber-100/70">
            <p className="text-sm text-amber-800">{clockHandoffError}</p>
          </div>
        )}

        {state.result && (
          <ExtractionResultView
            result={state.result}
            parsedExercises={parsedExercises}
            parseEngine={parseEngine}
            onGenerateExercise={handleGenerateExercise}
            generatedExercise={generatedExercise}
            generationModel={generationModel}
            generationProvider={generationProvider}
            generationError={generationError}
            isGeneratingExercise={isGeneratingExercise}
          />
        )}
      </div>
    </main>
  );
}

