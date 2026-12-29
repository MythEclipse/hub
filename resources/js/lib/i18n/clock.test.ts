import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatClock } from "./clock.ts";

describe("formatClock", () => {
  it("renders HH:MM in 24-hour time", () => {
    assert.equal(formatClock(new Date(2026, 11, 29, 10, 5).getTime()), "10:05");
    assert.equal(formatClock(new Date(2026, 11, 29, 22, 5).getTime()), "22:05");
  });

  it("pads single-digit hours and minutes", () => {
    assert.equal(formatClock(new Date(2026, 0, 1, 1, 2).getTime()), "01:02");
  });
});
