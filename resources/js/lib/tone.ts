/** Semantic tone for a reading. `null` is neutral, never "healthy". */
export type Tone = "pass" | "pending" | "fail" | "none";

/** One text colour per tone, shared by the header, hero, ledger, lamp and scope. */
export const TONE_TEXT: Record<Tone, string> = {
  pass: "text-pass",
  pending: "text-pending",
  fail: "text-fail",
  none: "text-ink-faint",
};
