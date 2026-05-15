"use client";

import type { ClockDisplay, ExerciseVisualStyle } from "@/lib/generatedExercise";

type AnalogClockProps = {
  time: ClockDisplay;
  style: ExerciseVisualStyle;
  size?: number;
};

function handAngle(hour: number, minute: number, isMinute: boolean): number {
  if (isMinute) return minute * 6;
  return (hour % 12) * 30 + minute * 0.5;
}

export default function AnalogClock({ time, style, size = 200 }: AnalogClockProps) {
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.42;
  const minuteAngle = handAngle(time.hour, time.minute, true);
  const hourAngle = handAngle(time.hour, time.minute, false);

  const tickMarks = Array.from({ length: 12 }, (_, index) => {
    const angle = (index * 30 - 90) * (Math.PI / 180);
    const inner = radius * 0.86;
    const outer = radius * 0.96;
    const x1 = cx + inner * Math.cos(angle);
    const y1 = cy + inner * Math.sin(angle);
    const x2 = cx + outer * Math.cos(angle);
    const y2 = cy + outer * Math.sin(angle);
    return (
      <line
        key={`tick-${index}`}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={style.primaryColor}
        strokeWidth={index % 3 === 0 ? 2.5 : 1.5}
        strokeLinecap="round"
      />
    );
  });

  const numbers =
    style.clockFace === "dots"
      ? null
      : Array.from({ length: 12 }, (_, index) => {
          const value = index === 0 ? 12 : index;
          const angle = (value * 30 - 90) * (Math.PI / 180);
          const numberRadius = radius * 0.72;
          const x = cx + numberRadius * Math.cos(angle);
          const y = cy + numberRadius * Math.sin(angle);
          return (
            <text
              key={`num-${value}`}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={size * 0.11}
              fontWeight={700}
              fill="#1e293b"
            >
              {value}
            </text>
          );
        });

  const dots =
    style.clockFace === "numbers"
      ? null
      : Array.from({ length: 60 }, (_, index) => {
          if (index % 5 === 0) return null;
          const angle = (index * 6 - 90) * (Math.PI / 180);
          const dotRadius = radius * 0.9;
          const x = cx + dotRadius * Math.cos(angle);
          const y = cy + dotRadius * Math.sin(angle);
          return <circle key={`dot-${index}`} cx={x} cy={y} r={1.2} fill="#94a3b8" />;
        });

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`Analoge klok: ${time.hour}:${String(time.minute).padStart(2, "0")}`}
      className="mx-auto"
    >
      <defs>
        <linearGradient
          id={`clockFace-${time.hour}-${time.minute}-${size}`}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#f0f7ff" />
        </linearGradient>
      </defs>
      <circle cx={cx} cy={cy} r={radius + 8} fill={style.accentColor} opacity={0.25} />
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill={`url(#clockFace-${time.hour}-${time.minute}-${size})`}
        stroke={style.primaryColor}
        strokeWidth={3}
      />
      {tickMarks}
      {dots}
      {numbers}
      <line
        x1={cx}
        y1={cy}
        x2={cx}
        y2={cy - radius * 0.55}
        stroke={style.primaryColor}
        strokeWidth={4}
        strokeLinecap="round"
        transform={`rotate(${hourAngle} ${cx} ${cy})`}
      />
      <line
        x1={cx}
        y1={cy}
        x2={cx}
        y2={cy - radius * 0.78}
        stroke={style.accentColor}
        strokeWidth={2.5}
        strokeLinecap="round"
        transform={`rotate(${minuteAngle} ${cx} ${cy})`}
      />
      <circle cx={cx} cy={cy} r={5} fill={style.primaryColor} />
    </svg>
  );
}
