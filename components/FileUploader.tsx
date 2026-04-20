"use client";

import { useRef } from "react";
import {
  ACCEPTED_FILE_TYPES,
  ACCEPTED_EXTENSIONS,
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_MB,
} from "@/lib/types";

interface FileUploaderProps {
  onFileSelected: (file: File) => void;
  onError: (message: string) => void;
  disabled?: boolean;
}

export default function FileUploader({
  onFileSelected,
  onError,
  disabled = false,
}: FileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  function validateFile(file: File): string | null {
    if (!ACCEPTED_FILE_TYPES.includes(file.type)) {
      return "Ongeldig bestandstype. Alleen PDF-bestanden zijn toegestaan.";
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return `Bestand is te groot. Maximaal ${MAX_FILE_SIZE_MB}MB toegestaan.`;
    }
    return null;
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const error = validateFile(file);
    if (error) {
      onError(error);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    onFileSelected(file);
  }

  return (
    <div className="w-full">
      <label
        htmlFor="pdf-upload"
        className={`soft-panel flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-2xl cursor-pointer transition-all ${
          disabled
            ? "border-slate-200 bg-slate-50/80 cursor-not-allowed opacity-70"
            : "border-sky-300/90 hover:border-blue-500 hover:-translate-y-0.5 hover:shadow-lg"
        }`}
      >
        <div className="flex flex-col items-center justify-center pt-5 pb-6">
          <svg
            className="w-8 h-8 mb-2 text-slate-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
          <p className="text-sm text-slate-700">
            <span className="font-semibold text-sky-700">
              Klik om een PDF te kiezen
            </span>
          </p>
          <p className="text-xs text-slate-500 mt-1">
            PDF-bestand (max {MAX_FILE_SIZE_MB}MB)
          </p>
        </div>
        <input
          ref={inputRef}
          id="pdf-upload"
          type="file"
          className="hidden"
          accept={ACCEPTED_EXTENSIONS}
          onChange={handleChange}
          disabled={disabled}
        />
      </label>
    </div>
  );
}
