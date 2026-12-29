/**
 * The console's clock: one 24-hour HH:MM reading.
 *
 * Fixed to `en-GB` on purpose — `id-ID` prints `10.05` in ICU while `en-GB`
 * prints `10:05`, and a live instrument should not change its punctuation when
 * the visitor switches language.
 */
export function formatClock(epochMs = Date.now()): string {
  return new Date(epochMs).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
