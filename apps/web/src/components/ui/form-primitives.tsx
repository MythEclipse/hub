import { cn } from "#/lib/cn";

/**
 * The Signal Room atoms.
 *
 * Both surfaces are built from the same five: a label is tracked mono
 * uppercase, a figure is tabular mono, a boundary is a 1px hairline, the lamp
 * is the only thing that glows, and colour only ever reports a state. Keeping
 * them here stops the portfolio and the dashboard drifting into two worlds.
 */

/** A label in the operator's hand. Never a heading, never a sentence. */
export function FieldLabel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <span className={cn("field-label", className)}>{children}</span>;
}

/**
 * The console's atom: a label above a value.
 *
 * Deliberately not a card. A panel in this world is bounded by a hairline, so
 * it has no fill, no radius and no shadow.
 */
export function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <FieldLabel>{label}</FieldLabel>
      <div className="reading text-[12px] text-ink">{children}</div>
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
    empty: "border-rule text-transparent",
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
      <span className="font-mono text-[10px] tracking-[0.12em] text-inherit uppercase">
        {label}
      </span>
    </span>
  );
}

/**
 * The page's one piece of hand presence: a 2px box, set slightly askew,
 * marking the reading verified at a time. The askew rotation is set in CSS so
 * reduced motion keeps the stamp tilted but does not animate it in.
 */
export function Stamp({ children }: { children: React.ReactNode }) {
  return (
    <span className="stamp border-2 border-pass px-3 py-1.5 font-mono text-[10px] font-bold tracking-[0.12em] text-pass uppercase">
      {children}
    </span>
  );
}

/**
 * The on-air lamp.
 *
 * Pure decoration — the verdict text beside it carries the meaning — but it is
 * the one element allowed to glow, and its behaviour is the page's heartbeat:
 * healthy burns steady, anything else pulses until it is looked at.
 */
export function Lamp({
  tone,
  className,
}: {
  tone: "pass" | "fail" | "pending" | "none";
  className?: string;
}) {
  const color = {
    pass: "text-pass",
    fail: "text-fail",
    pending: "text-pending",
    none: "text-ink-faint",
  }[tone];

  return (
    <span
      aria-hidden="true"
      className={cn(
        "lamp",
        tone === "fail" || tone === "pending" ? "lamp-pulse" : null,
        color,
        className,
      )}
    />
  );
}

/** Four registration ticks framing a panel — drawn, not decoration. */
export function CornerTicks({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0", className)}
    >
      <span className="absolute top-0 left-0 h-3 w-3 border-t-2 border-l-2 border-ink" />
      <span className="absolute top-0 right-0 h-3 w-3 border-t-2 border-r-2 border-ink" />
      <span className="absolute bottom-0 left-0 h-3 w-3 border-b-2 border-l-2 border-ink" />
      <span className="absolute right-0 bottom-0 h-3 w-3 border-r-2 border-b-2 border-ink" />
    </div>
  );
}
