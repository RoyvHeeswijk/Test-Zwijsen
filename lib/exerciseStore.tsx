"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ParsedExercise } from "@/lib/types";

const STORAGE_KEY = "clockExercises:v1";

type ExerciseStoreState = {
  sourceExercises: ParsedExercise[];
  setSourceExercises: (exercises: ParsedExercise[]) => void;
  clearSourceExercises: () => void;
};

const ExerciseStoreContext = createContext<ExerciseStoreState | null>(null);

function safeParseStored(value: string | null): ParsedExercise[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? (parsed as ParsedExercise[]) : [];
  } catch {
    return [];
  }
}

export function ExerciseStoreProvider({ children }: { children: React.ReactNode }) {
  const [sourceExercises, setSourceExercisesState] = useState<ParsedExercise[]>(() => {
    if (typeof window === "undefined") return [];
    return safeParseStored(window.localStorage.getItem(STORAGE_KEY));
  });

  const setSourceExercises = useCallback((exercises: ParsedExercise[]) => {
    const normalized = Array.isArray(exercises) ? exercises : [];
    setSourceExercisesState(normalized);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  }, []);

  const clearSourceExercises = useCallback(() => {
    setSourceExercisesState([]);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const value = useMemo(
    () => ({ sourceExercises, setSourceExercises, clearSourceExercises }),
    [sourceExercises, setSourceExercises, clearSourceExercises]
  );

  return <ExerciseStoreContext.Provider value={value}>{children}</ExerciseStoreContext.Provider>;
}

export function useExerciseStore() {
  const ctx = useContext(ExerciseStoreContext);
  if (!ctx) {
    throw new Error("useExerciseStore must be used within ExerciseStoreProvider");
  }
  return ctx;
}

