"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { ClockDisplay, ExerciseVisualStyle } from "@/lib/generatedExercise";

type Props = {
  value: ClockDisplay;
  onChange: (value: ClockDisplay) => void;
  style: ExerciseVisualStyle;
  size?: number;
  disabled?: boolean;
};

type DragTarget = "hour" | "minute" | null;

function angleFromPoint(cx: number, cy: number, x: number, y: number): number {
  const dx = x - cx;
  const dy = y - cy;
  let angle = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
  if (angle < 0) angle += 360;
  return angle;
}

function snapMinute(angle: number): number {
  const minute = Math.round(angle / 6);
  return ((minute % 60) + 60) % 60;
}

function snapHour(angle: number, minute: number): number {
  const rawHour = (angle - minute * 0.5) / 30;
  const h = Math.round(rawHour);
  return ((h % 12) + 12) % 12 || 12;
}

export default function InteractiveAnalogClock({
  value,
  onChange,
  style,
  size = 240,
  disabled = false,
}: Props) {
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.42;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragTarget, setDragTarget] = useState<DragTarget>(null);
  const gradientId = useId();

  const minuteAngle = value.minute * 6;
  const hourAngle = ((value.hour % 12) + value.minute / 60) * 30;

  const updateFromPoint = useCallback(
    (clientX: number, clientY: number, target: DragTarget) => {
      const svg = svgRef.current;
      if (!svg || !target) return;
      const rect = svg.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * size;
      const y = ((clientY - rect.top) / rect.height) * size;
      const angle = angleFromPoint(cx, cy, x, y);
      if (target === "minute") {
        const minute = snapMinute(angle);
        onChange({ hour: value.hour, minute });
      } else {
        const hour12 = snapHour(angle, value.minute);
        const isPm = value.hour >= 12;
        const finalHour = isPm ? (hour12 === 12 ? 12 : hour12 + 12) : hour12 === 12 ? 0 : hour12;
        onChange({ hour: finalHour, minute: value.minute });
      }
    },
    [cx, cy, size, value, onChange]
  );

  useEffect(() => {
    if (!dragTarget) return;

    function onMove(e: PointerEvent) {
      e.preventDefault();
      updateFromPoint(e.clientX, e.clientY, dragTarget);
    }
    function onUp() {
      setDragTarget(null);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [dragTarget, updateFromPoint]);

  function step(action: "hour-1" | "hour+1" | "min-1" | "min+1" | "min-5" | "min+5") {
    if (disabled) return;
    const map: Record<typeof action, [number, number]> = {
      "hour-1": [-1, 0],
      "hour+1": [1, 0],
      "min-1": [0, -1],
      "min+1": [0, 1],
      "min-5": [0, -5],
      "min+5": [0, 5],
    } as const;
    const [dh, dm] = map[action];
    let minute = value.minute + dm;
    let hour = value.hour + dh;
    if (minute < 0) {
      minute += 60;
      hour -= 1;
    }
    if (minute >= 60) {
      minute -= 60;
      hour += 1;
    }
    if (hour < 0) hour += 24;
    if (hour >= 24) hour -= 24;
    onChange({ hour, minute });
  }

  const tickMarks = Array.from({ length: 12 }, (_, index) => {
    const a = (index * 30 - 90) * (Math.PI / 180);
    const inner = radius * 0.86;
    const outer = radius * 0.96;
    return (
      <line
        key={`tick-${index}`}
        x1={cx + inner * Math.cos(a)}
        y1={cy + inner * Math.sin(a)}
        x2={cx + outer * Math.cos(a)}
        y2={cy + outer * Math.sin(a)}
        stroke={style.primaryColor}
        strokeWidth={index % 3 === 0 ? 2.5 : 1.5}
        strokeLinecap="round"
      />
    );
  });

  const numbers = Array.from({ length: 12 }, (_, index) => {
    const value12 = index === 0 ? 12 : index;
    const a = (value12 * 30 - 90) * (Math.PI / 180);
    const r = radius * 0.72;
    return (
      <text
        key={`num-${value12}`}
        x={cx + r * Math.cos(a)}
        y={cy + r * Math.sin(a)}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={size * 0.11}
        fontWeight={700}
        fill="#1e293b"
      >
        {value12}
      </text>
    );
  });

  return (
    <div className="flex flex-col items-center gap-3 select-none">
      <svg
        ref={svgRef}
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        className="touch-none"
        style={{ cursor: dragTarget ? "grabbing" : "default" }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#f0f7ff" />
          </linearGradient>
        </defs>
        <circle cx={cx} cy={cy} r={radius + 8} fill={style.accentColor} opacity={0.25} />
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill={`url(#${gradientId})`}
          stroke={style.primaryColor}
          strokeWidth={3}
        />
        {tickMarks}
        {numbers}

        <line
          x1={cx}
          y1={cy}
          x2={cx}
          y2={cy - radius * 0.55}
          stroke={style.primaryColor}
          strokeWidth={6}
          strokeLinecap="round"
          transform={`rotate(${hourAngle} ${cx} ${cy})`}
        />
        <line
          x1={cx}
          y1={cy}
          x2={cx}
          y2={cy - radius * 0.78}
          stroke={style.accentColor}
          strokeWidth={4}
          strokeLinecap="round"
          transform={`rotate(${minuteAngle} ${cx} ${cy})`}
        />

        {!disabled ? (
          <>
            <circle
              cx={cx}
              cy={cy - radius * 0.55}
              r={11}
              fill={style.primaryColor}
              opacity={0.001}
              transform={`rotate(${hourAngle} ${cx} ${cy})`}
              style={{ cursor: "grab" }}
              onPointerDown={(e) => {
                e.preventDefault();
                setDragTarget("hour");
              }}
            />
            <circle
              cx={cx}
              cy={cy - radius * 0.78}
              r={11}
              fill={style.accentColor}
              opacity={0.001}
              transform={`rotate(${minuteAngle} ${cx} ${cy})`}
              style={{ cursor: "grab" }}
              onPointerDown={(e) => {
                e.preventDefault();
                setDragTarget("minute");
              }}
            />
            <circle
              cx={cx}
              cy={cy - radius * 0.55}
              r={7}
              fill={style.primaryColor}
              transform={`rotate(${hourAngle} ${cx} ${cy})`}
              pointerEvents="none"
            />
            <circle
              cx={cx}
              cy={cy - radius * 0.78}
              r={6}
              fill={style.accentColor}
              transform={`rotate(${minuteAngle} ${cx} ${cy})`}
              pointerEvents="none"
            />
          </>
        ) : null}

        <circle cx={cx} cy={cy} r={5} fill={style.primaryColor} />
      </svg>

      {!disabled ? (
        <div className="grid grid-cols-2 gap-2 w-full max-w-xs">
          <div className="flex items-center justify-between gap-1 rounded-xl bg-slate-100 px-2 py-1">
            <button
              type="button"
              onClick={() => step("hour-1")}
              className="rounded-lg bg-white px-3 py-1.5 text-sm font-bold shadow-sm hover:bg-blue-50"
              aria-label="Uur verlagen"
            >
              −
            </button>
            <span className="text-xs font-bold text-slate-700">Uur</span>
            <button
              type="button"
              onClick={() => step("hour+1")}
              className="rounded-lg bg-white px-3 py-1.5 text-sm font-bold shadow-sm hover:bg-blue-50"
              aria-label="Uur verhogen"
            >
              +
            </button>
          </div>
          <div className="flex items-center justify-between gap-1 rounded-xl bg-slate-100 px-2 py-1">
            <button
              type="button"
              onClick={() => step("min-5")}
              className="rounded-lg bg-white px-2 py-1.5 text-xs font-bold shadow-sm hover:bg-blue-50"
              aria-label="5 minuten terug"
            >
              −5
            </button>
            <span className="text-xs font-bold text-slate-700">Min</span>
            <button
              type="button"
              onClick={() => step("min+5")}
              className="rounded-lg bg-white px-2 py-1.5 text-xs font-bold shadow-sm hover:bg-blue-50"
              aria-label="5 minuten verder"
            >
              +5
            </button>
          </div>
        </div>
      ) : null}

      <p className="font-mono text-base font-bold text-slate-800">
        {value.hour}:{String(value.minute).padStart(2, "0")}
      </p>
    </div>
  );
}
