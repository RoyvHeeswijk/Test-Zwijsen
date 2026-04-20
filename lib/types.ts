export interface ExtractionResult {
  rawText: string;
  cleanedText: string;
  method: "pdf-text" | "ocr";
  pageCount: number;
  confidence: number | null;
  timestamp: Date;
}

export interface ParsedExercise {
  id: string;
  type: "opdracht" | "vraag" | "onbekend";
  label: string;
  content: string;
  startLine: number;
  endLine: number;
  confidence: number;
  rawSource: string;
}

export interface ParsedExercisesResult {
  exercises: ParsedExercise[];
  raw: string;
}

export type ParseEngine = "heuristic" | "groq";

export interface ParseApiResponse extends ParsedExercisesResult {
  engine: ParseEngine;
  warning?: string;
}

export interface GenerateExerciseApiResponse {
  generatedExercise: string;
  model: string;
  provider: "openai" | "groq";
}

export type ProcessingStatus = "idle" | "processing" | "success" | "error";

export interface ProcessingState {
  status: ProcessingStatus;
  progress: string;
  result: ExtractionResult | null;
  error: string | null;
}

export const ACCEPTED_FILE_TYPES = ["application/pdf"];
export const ACCEPTED_EXTENSIONS = ".pdf";

export const MAX_FILE_SIZE_MB = 10;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
