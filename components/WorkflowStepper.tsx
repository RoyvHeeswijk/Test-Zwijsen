"use client";

export type WorkflowStepId = "source" | "generate" | "practice";

export type WorkflowStep = {
  id: WorkflowStepId;
  title: string;
  description: string;
  disabled?: boolean;
};

type Props = {
  steps: WorkflowStep[];
  current: WorkflowStepId;
  onSelect: (id: WorkflowStepId) => void;
};

export default function WorkflowStepper({ steps, current, onSelect }: Props) {
  const colsClass =
    steps.length === 2
      ? "sm:grid-cols-2"
      : steps.length === 4
        ? "sm:grid-cols-2 lg:grid-cols-4"
        : "sm:grid-cols-3";
  return (
    <ol className={`grid gap-2 ${colsClass}`}>
      {steps.map((step, index) => {
        const isActive = step.id === current;
        const number = index + 1;
        return (
          <li key={step.id}>
            <button
              type="button"
              onClick={() => !step.disabled && onSelect(step.id)}
              disabled={step.disabled}
              className={[
                "w-full text-left rounded-2xl px-4 py-3 transition border",
                "flex items-start gap-3",
                isActive
                  ? "border-blue-500 bg-blue-50 shadow-sm"
                  : "border-slate-200 bg-white hover:border-blue-300",
                step.disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer",
              ].join(" ")}
            >
              <span
                className={[
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                  isActive ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-700",
                ].join(" ")}
              >
                {number}
              </span>
              <span className="min-w-0">
                <p
                  className={[
                    "text-sm font-semibold leading-tight",
                    isActive ? "text-blue-900" : "text-slate-900",
                  ].join(" ")}
                >
                  {step.title}
                </p>
                <p className="mt-0.5 text-xs text-slate-600 leading-snug">
                  {step.description}
                </p>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
