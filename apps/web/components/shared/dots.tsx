import { cn } from "@/lib/utils";

type DotMeterProps = {
  value: number;
  max: number;
  /** What the meter measures, for screen readers. */
  label: string;
  /** `brand` is the accent: at most one per screen. */
  tone?: "ink" | "brand" | "success";
  /** Rows of dots. */
  rows?: 1 | 2 | 3;
  className?: string;
};

const TONES = {
  ink: "bg-foreground",
  brand: "bg-brand",
  success: "bg-success",
};

/** Dot-matrix progress: a share of `max` drawn as filled squares. */
export function DotMeter({
  value,
  max,
  label,
  tone = "ink",
  rows = 3,
  className,
}: DotMeterProps) {
  const share = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  const percent = Math.round(share * 100);

  return (
    // biome-ignore lint/a11y/useSemanticElements: <meter> can't be drawn as dots
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={`${percent}%`}
      className={cn("mask-dots w-full bg-input", className)}
      style={{ height: rows * 6 - 2 }}
    >
      <div
        className={cn("h-full", TONES[tone])}
        // Snap to whole columns so no square is cut in half.
        style={{ width: `round(up, ${share * 100}%, 6px)` }}
      />
    </div>
  );
}

/** Small dot-matrix spinner. */
export function DotLoader({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-grid shrink-0 grid-cols-3 gap-[2px]", className)}
    >
      {[0, 1, 2, 1, 2, 3, 2, 3, 4].map((step, index) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed 3x3 grid
          key={index}
          className="size-[3px] animate-[dot-pulse_1.1s_ease-in-out_infinite] bg-current"
          style={{ animationDelay: `${step * 110}ms` }}
        />
      ))}
    </span>
  );
}

const COLS = 120;
const ROWS = 56;
const PITCH = 6;
/** 4x4 ordered-dither thresholds (Bayer matrix). */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Halftone cloud, dense at the right edge and scattering to the left. */
function halftone() {
  let ink = "";
  let accent = "";
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const dx = (x - COLS * 0.98) / (COLS * 0.62);
      const dy = (y - ROWS * 0.4) / (ROWS * 0.85);
      const density = 1 - (dx * dx + dy * dy);
      const threshold = (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16;
      if (density * 0.8 <= threshold) continue;
      const square = `M${x * PITCH} ${y * PITCH}h4v4h-4z`;
      // A few squares on the thin outer edge carry the accent.
      if (density < 0.2 && (x * 7 + y * 13) % 5 === 0) accent += square;
      else ink += square;
    }
  }
  return { ink, accent };
}

const HALFTONE = halftone();

/** Decorative dithered backdrop. Position it inside a `relative` parent. */
export function DitherField({ className }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${COLS * PITCH} ${ROWS * PITCH}`}
      preserveAspectRatio="xMaxYMid slice"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={cn("pointer-events-none text-foreground", className)}
    >
      <path d={HALFTONE.ink} fill="currentColor" />
      <path d={HALFTONE.accent} fill="var(--brand)" />
    </svg>
  );
}
