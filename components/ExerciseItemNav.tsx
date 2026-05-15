"use client";

export type ItemStatus = "idle" | "correct" | "incorrect";

export type ExerciseNavItem = {
  id: string;
  label: string;
  status: ItemStatus;
};

type Props = {
  items: ExerciseNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
};

const STATUS_BADGE: Record<ItemStatus, string> = {
  idle: "bg-slate-200 text-slate-700",
  correct: "bg-emerald-500 text-white",
  incorrect: "bg-red-500 text-white",
};

const STATUS_LABEL: Record<ItemStatus, string> = {
  idle: "Open",
  correct: "Goed",
  incorrect: "Fout",
};

export default function ExerciseItemNav({ items, activeId, onSelect }: Props) {
  return (
    <nav
      className="soft-panel rounded-2xl p-3 space-y-2 border border-slate-200 self-start"
      aria-label="Opdrachten"
    >
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500 px-2 pt-1">
        Opdrachten
      </p>
      <ol className="space-y-1">
        {items.map((item, index) => {
          const isActive = item.id === activeId;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelect(item.id)}
                className={[
                  "w-full text-left rounded-xl px-3 py-2 transition border",
                  "flex items-center gap-3 cursor-pointer",
                  isActive
                    ? "border-blue-500 bg-blue-50"
                    : "border-transparent bg-white hover:border-blue-300",
                ].join(" ")}
              >
                <span
                  className={[
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                    isActive ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-700",
                  ].join(" ")}
                >
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-slate-900 truncate">
                    {item.label}
                  </span>
                </span>
                <span
                  className={[
                    "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                    STATUS_BADGE[item.status],
                  ].join(" ")}
                >
                  {STATUS_LABEL[item.status]}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
