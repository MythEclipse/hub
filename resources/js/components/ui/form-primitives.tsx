import type { ReactNode } from "react";
import { cn } from "#/lib/cn";
import { TONE_TEXT, type Tone } from "#/lib/tone";

/**
 * The Signal Room atoms.
 *
 * Both surfaces are built from the same set: a label is tracked mono
 * uppercase, a figure is tabular mono, a boundary is a 2px section rule or a
 * 1px row divider, the lamp is static, and colour only ever reports a state.
 * Keeping them here stops the portfolio and the dashboard drifting into two
 * worlds.
 */

/** A label in the operator's hand. Never a heading, never a sentence. */
export function FieldLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("field-label", className)}>{children}</span>;
}

/**
 * The console's atom: a label above a value.
 *
 * Deliberately not a card. A panel in this world is bounded by a rule, so it
 * has no fill, no radius and no shadow.
 */
export function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <FieldLabel>{label}</FieldLabel>
      <div className="reading min-w-0 text-[13px] text-ink">{children}</div>
    </div>
  );
}

/**
 * A drawn checkbox mark.
 *
 * Status is a square with a stroke, never a unicode glyph and never a bare
 * coloured dot — a tick reads as a technician's decision.
 */
export function CheckMark({
  state,
  label,
}: {
  state: "pass" | "fail" | "pending" | "empty";
  label: string;
}) {
  const tone = {
    pass: "border-pass text-pass",
    fail: "border-fail text-fail",
    pending: "border-pending text-pending",
    empty: "border-rule-strong text-transparent",
  }[state];

  return (
    <span className="inline-flex items-center gap-1.5">
      <svg
        aria-hidden="true"
        viewBox="0 0 12 12"
        className={cn("size-2.5 shrink-0 border", tone)}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="square"
        strokeLinejoin="miter"
      >
        {state === "pass" && <path d="M2 6.5 4.6 9 10 3.2" />}
        {state === "fail" && <path d="M2.5 2.5 9.5 9.5M9.5 2.5 2.5 9.5" />}
        {state === "pending" && <path d="M2.5 6h7" />}
      </svg>
      <span className="font-mono text-[11px] font-semibold tracking-[0.10em] text-inherit uppercase">
        {label}
      </span>
    </span>
  );
}

/**
 * The page's one piece of hand presence: a 2px box, set slightly askew,
 * marking the reading verified at a time. Static; the tilt lives in CSS.
 */
export function Stamp({ children }: { children: ReactNode }) {
  return (
    <span className="stamp border-2 border-signal-text px-3 py-1.5 font-mono text-[11px] font-semibold tracking-[0.10em] text-signal-text uppercase">
      {children}
    </span>
  );
}

/**
 * The on-air lamp.
 *
 * Pure decoration — the verdict text beside it carries the meaning. Static in
 * this system: 8px dot, no glow, no pulse. `live` paints phosphor amber; a
 * reading tone paints its semantic colour.
 */
export function Lamp({
  tone,
  live = false,
  className,
}: {
  tone?: Tone;
  live?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("lamp", live ? "lamp--live" : tone ? TONE_TEXT[tone] : null, className)}
    />
  );
}

/** Four registration ticks framing a panel — drawn, not decoration. */
export function CornerTicks({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0", className)}>
      <span className="absolute top-0 left-0 h-3 w-3 border-t-2 border-l-2 border-ink" />
      <span className="absolute top-0 right-0 h-3 w-3 border-t-2 border-r-2 border-ink" />
      <span className="absolute bottom-0 left-0 h-3 w-3 border-b-2 border-l-2 border-ink" />
      <span className="absolute right-0 bottom-0 h-3 w-3 border-r-2 border-b-2 border-ink" />
    </div>
  );
}

/**
 * The page's structural spine: one continuous 2px vertical rule at
 * clamp(0px, 26vw, 336px) inside the 1320px container on >=900px, and on the
 * left gutter below. Every band and ledger row hangs on it.
 */
export function Spine({
  children,
  className,
  as: Tag = "div",
  id,
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "main" | "section" | "article";
  id?: string;
}) {
  return (
    <Tag id={id} className={cn("spine", className)}>
      <span aria-hidden="true" data-carriage="" className="carriage" />
      {children}
    </Tag>
  );
}

/**
 * The dashboard's headline reading: filled numerator at poster scale with an
 * outlined denominator, the verdict word and lamp beneath.
 */
export function PosterVerdict({
  value,
  total,
  verdict,
  tone,
  as: Tag = "div",
  children,
  className,
}: {
  value: ReactNode;
  total?: ReactNode;
  verdict: string;
  tone: Tone;
  as?: "h1" | "div";
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <Tag className="flex flex-col gap-4">
        <span className="poster flex flex-wrap items-baseline gap-x-1 text-ink">
          <span>{value}</span>
          {total != null && (
            <span className="poster__outlined" aria-hidden="true">
              /{total}
            </span>
          )}
        </span>
        <span className="flex items-center gap-2.5">
          <Lamp tone={tone} />
          <span
            className={cn(
              "font-mono text-[13px] font-semibold tracking-[0.10em] uppercase",
              TONE_TEXT[tone],
            )}
          >
            {verdict}
          </span>
        </span>
      </Tag>
      {children}
    </div>
  );
}

/**
 * A 0-100 reading against a threshold: the fill in the reading's tone and a
 * fixed 80% tick. `null` renders the dashed NO DATA state, never zero.
 */
export function ThresholdGauge({
  label,
  value,
  tone,
  noDataLabel,
  detail,
  className,
}: {
  label: string;
  value: number | null;
  tone: Tone;
  noDataLabel: string;
  detail?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <FieldLabel>{label}</FieldLabel>
        {value == null ? (
          <span className="no-data">{noDataLabel}</span>
        ) : (
          <span className={cn("reading text-[13px] font-semibold", TONE_TEXT[tone])}>
            {value.toFixed(1)}%
          </span>
        )}
      </div>
      {value == null ? (
        <div aria-hidden="true" className="h-2 w-full border border-dashed border-rule-strong" />
      ) : (
        <div
          role="img"
          aria-label={`${label}: ${value.toFixed(1)}%`}
          className={cn("gauge", TONE_TEXT[tone])}
        >
          <div className="gauge__fill" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
        </div>
      )}
      {detail && <span className="reading text-[11px] text-ink-dim">{detail}</span>}
    </div>
  );
}

/**
 * One ruled ledger row: a 1px row divider on the ground, hanging from the
 * spine, with its cells laid out by the caller.
 */
export function RuleRow({
  children,
  className,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "li";
}) {
  return <Tag className={cn("rule-row min-w-0", className)}>{children}</Tag>;
}
