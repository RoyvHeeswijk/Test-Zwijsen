"use client";

import { useEffect, useMemo, useState } from "react";
import AnalogClock from "@/components/AnalogClock";
import InteractiveAnalogClock from "@/components/InteractiveAnalogClock";
import ExerciseItemNav, {
  type ExerciseNavItem,
  type ItemStatus,
} from "@/components/ExerciseItemNav";
import type {
  ClockDisplay,
  FillBlank,
  GeneratedExerciseItem,
  GeneratedInteractiveExercise,
} from "@/lib/generatedExercise";
import { answersMatch, formatDigital } from "@/lib/generatedExercise";

type GeneratedExercisePlayerProps = {
  exercise: GeneratedInteractiveExercise;
  provider?: "pollinations" | "local" | null;
  model?: string | null;
  fallbackNote?: string | null;
};

type FieldState = "idle" | "correct" | "incorrect";

function fieldClass(state: FieldState): string {
  const base =
    "rounded-lg border px-3 py-2 text-sm outline-none transition focus:ring-2 min-w-[5rem]";
  if (state === "correct") return `${base} border-emerald-500 bg-emerald-50 focus:ring-emerald-300`;
  if (state === "incorrect") return `${base} border-red-400 bg-red-50 focus:ring-red-300`;
  return `${base} border-slate-300 bg-white focus:ring-blue-300`;
}

function renderFillTemplate(
  template: string,
  blanks: FillBlank[],
  values: Record<string, string>,
  states: Record<string, FieldState>,
  onChange: (id: string, value: string) => void
) {
  const parts = template.split(/(___+)/);
  let blankIndex = 0;
  return parts.map((part, index) => {
    if (!/^___+$/.test(part)) {
      return (
        <span key={`text-${index}`} className="text-base text-slate-800">
          {part}
        </span>
      );
    }
    const blank = blanks[blankIndex];
    blankIndex += 1;
    if (!blank) return null;
    return (
      <input
        key={blank.id}
        type="text"
        value={values[blank.id] ?? ""}
        onChange={(e) => onChange(blank.id, e.target.value)}
        placeholder={blank.placeholder}
        className={`${fieldClass(states[blank.id] ?? "idle")} inline-block mx-1`}
        aria-label={blank.placeholder}
      />
    );
  });
}

function variantLabel(item: GeneratedExerciseItem): string {
  if (item.type === "clock") return "Lees de klok";
  if (item.type === "set_clock") return "Zet de wijzers";
  if (item.type === "match_clock") return "Kies de juiste klok";
  return "Vul de zin aan";
}

function clocksMatch(a: ClockDisplay, b: ClockDisplay): boolean {
  return (a.hour % 12) === (b.hour % 12) && a.minute === b.minute;
}

export default function GeneratedExercisePlayer({
  exercise,
  provider,
  model,
  fallbackNote,
}: GeneratedExercisePlayerProps) {
  const initialValues = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of exercise.items) {
      if (item.type === "clock") map[item.id] = "";
      if (item.type === "fill") for (const b of item.blanks) map[b.id] = "";
    }
    return map;
  }, [exercise.items]);

  const initialSetTimes = useMemo(() => {
    const map: Record<string, ClockDisplay> = {};
    for (const item of exercise.items) {
      if (item.type === "set_clock") map[item.id] = { hour: 12, minute: 0 };
    }
    return map;
  }, [exercise.items]);

  const [values, setValues] = useState<Record<string, string>>(initialValues);
  const [setTimes, setSetTimes] = useState<Record<string, ClockDisplay>>(initialSetTimes);
  const [chosenChoice, setChosenChoice] = useState<Record<string, string>>({});
  const [itemStatuses, setItemStatuses] = useState<Record<string, ItemStatus>>({});
  const [fieldStates, setFieldStates] = useState<Record<string, FieldState>>({});
  const [activeId, setActiveId] = useState<string>(exercise.items[0]?.id ?? "");

  useEffect(() => {
    setValues(initialValues);
    setSetTimes(initialSetTimes);
    setChosenChoice({});
    setItemStatuses({});
    setFieldStates({});
    setActiveId(exercise.items[0]?.id ?? "");
  }, [exercise, initialValues, initialSetTimes]);

  const activeItem = useMemo(
    () => exercise.items.find((it) => it.id === activeId) ?? exercise.items[0],
    [exercise.items, activeId]
  );

  function clearItemStatus(itemId: string) {
    if (itemStatuses[itemId]) {
      setItemStatuses((prev) => {
        const next = { ...prev };
        delete next[itemId];
        return next;
      });
    }
  }

  function updateValue(itemId: string, fieldId: string, value: string) {
    setValues((prev) => ({ ...prev, [fieldId]: value }));
    setFieldStates((prev) => {
      if (!prev[fieldId]) return prev;
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });
    clearItemStatus(itemId);
  }

  function updateSetTime(itemId: string, time: ClockDisplay) {
    setSetTimes((prev) => ({ ...prev, [itemId]: time }));
    clearItemStatus(itemId);
  }

  function chooseMatch(itemId: string, choiceId: string) {
    setChosenChoice((prev) => ({ ...prev, [itemId]: choiceId }));
    clearItemStatus(itemId);
  }

  function checkItem(item: GeneratedExerciseItem) {
    if (item.type === "clock") {
      const ok = answersMatch(
        values[item.id] ?? "",
        item.correctAnswer,
        item.acceptAlternatives
      );
      setFieldStates((p) => ({ ...p, [item.id]: ok ? "correct" : "incorrect" }));
      setItemStatuses((p) => ({ ...p, [item.id]: ok ? "correct" : "incorrect" }));
      return;
    }
    if (item.type === "set_clock") {
      const current = setTimes[item.id] ?? { hour: 12, minute: 0 };
      const ok = clocksMatch(current, item.targetTime);
      setItemStatuses((p) => ({ ...p, [item.id]: ok ? "correct" : "incorrect" }));
      return;
    }
    if (item.type === "match_clock") {
      const picked = chosenChoice[item.id];
      const ok = picked === item.correctChoiceId;
      setItemStatuses((p) => ({ ...p, [item.id]: ok ? "correct" : "incorrect" }));
      return;
    }
    if (item.type === "fill") {
      let allOk = true;
      const nextFields: Record<string, FieldState> = { ...fieldStates };
      for (const blank of item.blanks) {
        const ok = answersMatch(
          values[blank.id] ?? "",
          blank.correctAnswer,
          blank.acceptAlternatives
        );
        nextFields[blank.id] = ok ? "correct" : "incorrect";
        if (!ok) allOk = false;
      }
      setFieldStates(nextFields);
      setItemStatuses((p) => ({ ...p, [item.id]: allOk ? "correct" : "incorrect" }));
      return;
    }
  }

  function resetItem(item: GeneratedExerciseItem) {
    if (item.type === "clock") {
      setValues((p) => ({ ...p, [item.id]: "" }));
    }
    if (item.type === "set_clock") {
      setSetTimes((p) => ({ ...p, [item.id]: { hour: 12, minute: 0 } }));
    }
    if (item.type === "match_clock") {
      setChosenChoice((p) => {
        const next = { ...p };
        delete next[item.id];
        return next;
      });
    }
    if (item.type === "fill") {
      const next = { ...values };
      const fs = { ...fieldStates };
      for (const b of item.blanks) {
        next[b.id] = "";
        delete fs[b.id];
      }
      setValues(next);
      setFieldStates(fs);
    }
    clearItemStatus(item.id);
  }

  function goToIndex(offset: number) {
    const i = exercise.items.findIndex((it) => it.id === activeId);
    if (i < 0) return;
    const target = exercise.items[i + offset];
    if (target) setActiveId(target.id);
  }

  const navItems: ExerciseNavItem[] = exercise.items.map((item) => ({
    id: item.id,
    label: variantLabel(item),
    status: itemStatuses[item.id] ?? "idle",
  }));

  const themePanel =
    exercise.visualStyle.theme === "speels"
      ? "bg-gradient-to-br from-amber-50 via-white to-sky-50"
      : exercise.visualStyle.theme === "rustig"
        ? "bg-gradient-to-br from-slate-50 via-white to-blue-50"
        : "bg-gradient-to-br from-white via-sky-50/80 to-white";

  const activeIndex = exercise.items.findIndex((it) => it.id === activeId);
  const correctCount = Object.values(itemStatuses).filter((s) => s === "correct").length;
  const isFallback = provider === "local";

  if (!activeItem) return null;

  return (
    <div className={`rounded-3xl border border-blue-200/60 p-5 space-y-5 ${themePanel}`}>
      <header className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h3 className="text-xl font-bold text-slate-900">{exercise.title}</h3>
          {exercise.intro ? (
            <p className="mt-1 text-sm text-slate-700 leading-relaxed">{exercise.intro}</p>
          ) : null}
        </div>
        <div className="text-right shrink-0">
          <p className="text-xs text-slate-500">
            <span className="font-semibold text-slate-800">{correctCount}</span> /{" "}
            {exercise.items.length} opdrachten goed
          </p>
          {provider || model ? (
            <p className="text-[11px] text-slate-500 mt-0.5">
              {isFallback
                ? "Lokaal samengesteld"
                : `via ${provider ?? "AI"}${model ? ` · ${model}` : ""}`}
            </p>
          ) : null}
        </div>
      </header>

      {fallbackNote ? (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {fallbackNote}
        </p>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)] lg:items-start">
        <ExerciseItemNav items={navItems} activeId={activeItem.id} onSelect={setActiveId} />

        <section className="surface-card rounded-2xl p-5 space-y-4 min-h-[420px]">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center rounded-full bg-blue-100 text-blue-800 px-2.5 py-1 text-[11px] font-semibold">
              Opdracht {activeIndex + 1} van {exercise.items.length}
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => goToIndex(-1)}
                disabled={activeIndex <= 0}
                className="secondary-btn px-3 py-1.5 text-xs font-semibold rounded-lg disabled:opacity-40 disabled:cursor-not-allowed"
              >
                ← Vorige
              </button>
              <button
                type="button"
                onClick={() => goToIndex(1)}
                disabled={activeIndex >= exercise.items.length - 1}
                className="secondary-btn px-3 py-1.5 text-xs font-semibold rounded-lg disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Volgende →
              </button>
            </div>
          </div>

          <p className="text-base font-semibold text-slate-900 leading-relaxed">
            {activeItem.prompt}
          </p>

          {activeItem.type === "clock" ? (
            <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
              <div className="soft-panel rounded-xl p-4 shrink-0">
                <AnalogClock time={activeItem.clock} style={exercise.visualStyle} size={220} />
              </div>
              <div className="w-full sm:flex-1 space-y-2">
                <label
                  className="block text-xs font-semibold text-slate-600"
                  htmlFor={`answer-${activeItem.id}`}
                >
                  {activeItem.answerMode === "words"
                    ? "Schrijf de tijd in woorden"
                    : "Schrijf de digitale tijd"}
                </label>
                <input
                  id={`answer-${activeItem.id}`}
                  type="text"
                  value={values[activeItem.id] ?? ""}
                  onChange={(e) => updateValue(activeItem.id, activeItem.id, e.target.value)}
                  placeholder={
                    activeItem.answerMode === "words" ? "bijv. kwart over drie" : "bijv. 14:30"
                  }
                  className={`w-full max-w-sm ${fieldClass(fieldStates[activeItem.id] ?? "idle")}`}
                />
              </div>
            </div>
          ) : null}

          {activeItem.type === "set_clock" ? (
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <div className="soft-panel rounded-xl p-4 shrink-0">
                <InteractiveAnalogClock
                  value={setTimes[activeItem.id] ?? { hour: 12, minute: 0 }}
                  onChange={(v) => updateSetTime(activeItem.id, v)}
                  style={exercise.visualStyle}
                  size={240}
                />
              </div>
              <div className="w-full sm:flex-1 space-y-2">
                <p className="text-sm text-slate-700">
                  Doeltijd:{" "}
                  <span className="font-bold text-slate-900">{activeItem.targetLabel}</span>{" "}
                  <span className="text-slate-500">
                    ({formatDigital(activeItem.targetTime)})
                  </span>
                </p>
                <p className="text-xs text-slate-500">
                  Sleep de wijzers of gebruik de plus/min-knoppen om de tijd te zetten.
                </p>
              </div>
            </div>
          ) : null}

          {activeItem.type === "match_clock" ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-700">
                Gegeven tijd:{" "}
                <span className="font-mono font-bold text-slate-900">
                  {formatDigital(activeItem.targetTime)}
                </span>
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {activeItem.choices.map((choice) => {
                  const picked = chosenChoice[activeItem.id] === choice.id;
                  const itemStatus = itemStatuses[activeItem.id];
                  const isCorrectChoice = choice.id === activeItem.correctChoiceId;
                  const showRight = itemStatus === "correct" && picked;
                  const showWrong = itemStatus === "incorrect" && picked;
                  const showHint = itemStatus === "incorrect" && isCorrectChoice;
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      onClick={() => chooseMatch(activeItem.id, choice.id)}
                      className={[
                        "rounded-2xl p-3 border-2 transition bg-white cursor-pointer",
                        picked && !itemStatus ? "border-blue-500" : "",
                        showRight ? "border-emerald-500 bg-emerald-50" : "",
                        showWrong ? "border-red-500 bg-red-50" : "",
                        showHint ? "border-emerald-300 bg-emerald-50/60" : "",
                        !picked && !showHint ? "border-slate-200 hover:border-blue-300" : "",
                      ].join(" ")}
                    >
                      <AnalogClock
                        time={choice.clock}
                        style={exercise.visualStyle}
                        size={120}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {activeItem.type === "fill" ? (
            <div className="soft-panel rounded-xl p-4 leading-loose flex flex-wrap items-center gap-y-2">
              {renderFillTemplate(
                activeItem.template,
                activeItem.blanks,
                values,
                fieldStates,
                (id, v) => updateValue(activeItem.id, id, v)
              )}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => checkItem(activeItem)}
              className="primary-btn px-4 py-2 text-sm font-semibold rounded-xl text-white"
            >
              Controleer
            </button>
            <button
              type="button"
              onClick={() => resetItem(activeItem)}
              className="secondary-btn px-4 py-2 text-sm font-semibold text-slate-700 rounded-xl"
            >
              Opnieuw
            </button>
            {itemStatuses[activeItem.id] === "correct" ? (
              <span className="text-sm font-semibold text-emerald-700">✓ Helemaal goed!</span>
            ) : null}
            {itemStatuses[activeItem.id] === "incorrect" ? (
              <span className="text-sm font-semibold text-red-700">
                Nog niet goed — probeer opnieuw.
              </span>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
