import { SignalScope } from "#/components/motion/signal-scope";
import { BrandConsoleBadge } from "#/components/ui/brand-logo";
import {
  ChangedValue,
  CornerTicks,
  FieldLabel,
  Lamp,
  Stamp,
} from "#/components/ui/form-primitives";
import { countDegraded, isDegraded, reading } from "#/lib/dashboard/format";
import { sheetVerdict } from "#/lib/dashboard/verdict";
import { interpolate } from "#/lib/i18n";
import { useI18n } from "#/lib/i18n/context";
import type { DashboardOverview } from "#/types/hub";

/**
 * The live instrument beside the hero statement.
 *
 * The card's own health reading is taken from the same box serving the page,
 * so the tally is a measurement rather than a claim. GSAP wipes the panel in
 * on boot and fills only the figures that change on the 15s poll.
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
  // design, so counting `state === "running"` understated this host.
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
    <div className="hero-panel instrument-panel w-full p-5 shadow-[0_18px_48px_-28px_rgba(0,0,0,0.55)] sm:p-6">
      <CornerTicks />
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BrandConsoleBadge width={44} height={31} />
          <FieldLabel>{t.subject.overall}</FieldLabel>
        </div>
        <span className="reading text-[11px] text-ink-dim">{checkedAt}</span>
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="reading flex flex-wrap items-baseline gap-1 text-[clamp(3rem,6vw,4.5rem)] leading-none font-bold text-ink">
            <ChangedValue id="hero-healthy" value={hasData ? String(healthy) : null}>
              {hasData ? healthy : "—"}
            </ChangedValue>
            <span className="text-[0.42em] text-ink-dim">
              /
              {hasData ? (
                <ChangedValue id="hero-total" value={total}>
                  {total}
                </ChangedValue>
              ) : (
                "—"
              )}
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2.5">
            <Lamp tone={tone} />
            <span className="reading text-[11px] font-semibold tracking-[0.10em] text-ink uppercase">
              {hasData ? verdict.text : t.status.noData}
            </span>
          </div>
        </div>
        <Stamp>{interpolate(t.form.verifiedStamp, { time: checkedAt })}</Stamp>
      </div>

      <div className="relative mt-6 h-24 border-y border-rule-soft bg-recess px-3 py-2">
        <CornerTicks />
        <SignalScope tone={tone} />
      </div>

      <dl className="hairline-cells mt-4 grid-cols-3">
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
            <dd className="reading text-[13px] font-semibold text-ink">
              <ChangedValue id={`hero-${item.label}`} value={item.value}>
                {item.value}
              </ChangedValue>
            </dd>
          </div>
        ))}
      </dl>

      <p className="mt-5 text-[12px] leading-[1.6] text-ink-muted">{t.dashboard.note}</p>
    </div>
  );
}
