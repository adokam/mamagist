import type { ReactNode } from "react";

/** Ring geometry: the full circle length, and how much of it stays empty. */
export function ringStroke(fraction: number, radius: number): {
  circumference: number;
  offset: number;
} {
  const clamped = Math.min(1, Math.max(0, fraction));
  const circumference = 2 * Math.PI * radius;
  return { circumference, offset: circumference * (1 - clamped) };
}

interface ProgressRingProps {
  size: number;
  stroke: number;
  /** 0 to 1. */
  fraction: number;
  trackClassName: string;
  progressClassName: string;
  /** Short text for a screen reader, like "27 weeks complete". */
  label: string;
  children?: ReactNode;
}

/** A ring drawn with SVG. The progress is a round-ended stroke over a track. */
export function ProgressRing({
  size,
  stroke,
  fraction,
  trackClassName,
  progressClassName,
  label,
  children,
}: ProgressRingProps) {
  const radius = (size - stroke) / 2;
  const { circumference, offset } = ringStroke(fraction, radius);
  const center = size / 2;
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(fraction * 100)}
      aria-label={label}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className={trackClassName}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${center} ${center})`}
          className={progressClassName}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}
