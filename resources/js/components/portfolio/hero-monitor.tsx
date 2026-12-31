import { SignalScope } from "#/components/motion/signal-scope";
import { BrandConsoleBadge } from "#/components/ui/brand-logo";
import { CornerTicks, FieldLabel, PosterVerdict, Stamp } from "#/components/ui/form-primitives";
import { countDegraded, isDegraded, reading } from "#/lib/dashboard/format";
import { sheetVerdict } from "#/lib/dashboard/verdict";
import { interpolate } from "#/lib/i18n";
import { formatClock } from "#/lib/i18n/clock";
import { useI18n } from "#/lib/i18n/context";
import { useOverview } from "#/lib/overview-context";

/** Content hangs on the continuous 2px spine; rows add their own ink rail. */
const HANG = "ml-[calc(var(--spine-x)-clamp(20px,4vw,56px))] min-w-0 pl-6 sm:pl-8";

/**
 * The live evidence attached to the portfolio's first screen.
 *
 * The tally is measured from the same host that serves the page, not asserted
 * in prose: `healthy / total` at poster scale, a static CRT frame, the
 * verification stamp, and the three node readings. When the API has not
 * answered, the numeral is `—` and the word is `NO DATA` — never `0` and never
 * a healthy tone.
 */
export function EvidenceRail() {
  const { t } = useI18n();
  const { data, isError } = useOverview();
  const checkedAt = formatClock();

  const services = data?.services ?? [];
  const healthy = services.filter((s) => !isDegraded(s)).length;
  const total = services.length;
  const hasData = !isError && data != null;

  const verdict = sheetVerdict(
    {
      error: isError,
      services: total,
      degraded: countDegraded(services),
      load: [data?.node.cpu, data?.node.ram, data?.node.disk],
    },
    t.status,
  );
  const tone = hasData ? verdict.tone : "none";

  return (
    <div className="rule-section mt-8 pt-6 sm:mt-10 sm:pt-8">
      <div className={HANG}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandConsoleBadge width={44} height={31} />
            <FieldLabel>{t.subject.overall}</FieldLabel>
          </div>
          <Stamp>{interpolate(t.form.verifiedStamp, { time: checkedAt })}</Stamp>
        </div>

        <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <PosterVerdict
            value={hasData ? String(healthy) : "—"}
            total={hasData ? total : null}
            verdict={hasData ? verdict.text : t.status.noData}
            tone={tone}
          />

          <div className="flex min-w-0 flex-col gap-4 lg:w-[min(420px,42%)]">
            <div className="relative border-y border-rule-soft bg-recess px-3 py-3">
              <CornerTicks />
              <div className="h-20 w-full">
                <SignalScope tone={tone} />
              </div>
            </div>

            <dl className="hairline-cells grid-cols-3">
              {[
                {
                  label: t.dashboard.cpu,
                  value: reading(data?.node.cpu ?? null, (v) => `${v.toFixed(0)}%`),
                },
                {
                  label: t.dashboard.ram,
                  value: reading(data?.node.ram ?? null, (v) => `${v.toFixed(0)}%`),
                },
                {
                  label: t.dashboard.disk,
                  value: reading(data?.node.disk ?? null, (v) => `${v.toFixed(0)}%`),
                },
              ].map((item) => (
                <div key={item.label} className="flex min-w-0 flex-col gap-1 bg-surface px-3 py-2">
                  <dt className="field-label">{item.label}</dt>
                  <dd className="reading text-[13px] font-semibold text-ink">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <p className="mt-5 max-w-[68ch] text-[11px] leading-[1.6] text-ink-dim">
          {t.dashboard.note}
        </p>
      </div>
    </div>
  );
}
