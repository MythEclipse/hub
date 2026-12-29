import { SignalScope } from "#/components/motion/signal-scope";
import { BrandConsoleBadge } from "#/components/ui/brand-logo";
import { CornerTicks, FieldLabel, Lamp, Stamp } from "#/components/ui/form-primitives";
import { countDegraded, isDegraded, reading, TONE_TEXT } from "#/lib/dashboard/format";
import { sheetVerdict } from "#/lib/dashboard/verdict";
import { interpolate } from "#/lib/i18n";
import { useI18n } from "#/lib/i18n/context";
import type { DashboardOverview } from "#/types/hub";

/**
 * The live monitor beside the hero statement.
 *
 * The card's own health reading is taken from the same box serving the page,
 * so the tally is a measurement rather than a claim.
 */
export function HeroMonitor({
  data,
  isError,
  checkedAt,
}: {
  data: DashboardOverview | undefined;
  isError: boolean;
  checkedAt: string;
}) {
  const { t } = useI18n();

  const services = data?.services ?? [];
  // "Passing", not "running": a Type=oneshot job finishes and rests inactive by
  // design, so counting `state === "running"` understated this host by three
  // healthy timer-driven jobs and tinted the tally as a partial failure.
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
    <div className="hero-panel relative w-full border border-rule bg-paper-raised p-6 sm:p-7">
      <CornerTicks />
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BrandConsoleBadge width={44} height={31} />
          <FieldLabel>{t.subject.overall}</FieldLabel>
        </div>
        <span className="reading text-[10px] text-ink-faint">{checkedAt}</span>
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div
            className={`reading text-[clamp(3rem,6vw,4.5rem)] leading-none font-bold ${TONE_TEXT[tone]}`}
          >
            {hasData ? healthy : "—"}
            <span className="text-[0.42em] text-ink-faint">/{hasData ? total : "—"}</span>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Lamp tone={tone} />
            <span
              className={`reading text-[10px] font-bold tracking-[0.1em] uppercase ${TONE_TEXT[tone]}`}
            >
              {hasData ? verdict.text : t.status.noData}
            </span>
            <span className="reading text-[10px] text-ink-faint">
              {hasData ? t.status.unitSuffix : null}
            </span>
          </div>
        </div>
        <Stamp>{interpolate(t.form.verifiedStamp, { time: checkedAt })}</Stamp>
      </div>

      <div className="mt-6 h-24 border-y border-rule-soft py-2">
        <SignalScope tone={tone} />
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-3">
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
          <div key={item.label} className="flex flex-col gap-1">
            <dt className="field-label">{item.label}</dt>
            <dd className="reading text-[15px] font-bold text-ink">{item.value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-5 text-[12px] leading-[1.6] text-ink-soft">{t.dashboard.note}</p>
    </div>
  );
}
