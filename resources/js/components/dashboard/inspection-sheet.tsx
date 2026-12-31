import { Link } from "@inertiajs/react";
import { SignalScope } from "#/components/motion/signal-scope";
import { cn } from "#/lib/cn";
import {
  CheckMark,
  FieldLabel,
  PosterVerdict,
  RuleRow,
  Stamp,
  ThresholdGauge,
} from "#/components/ui/form-primitives";
import {
  countDegraded,
  gaugeTone,
  reading,
  routerDetail,
  routerTone,
  type ServiceState,
  type StatusWords,
  scheduleDetail,
  serviceLabel,
  serviceTone,
  type Tone,
  TONE_TEXT,
  withTotal,
} from "#/lib/dashboard/format";
import { sheetVerdict } from "#/lib/dashboard/verdict";
import { interpolate } from "#/lib/i18n";
import { formatClock } from "#/lib/i18n/clock";
import { useI18n, useLocalePath } from "#/lib/i18n/context";
import { useOverview } from "#/lib/overview-context";
import type { Service } from "#/types/hub";

const pct = (v: number) => `${v.toFixed(1)}%`;

/**
 * Operative inspection sheet.
 *
 * Opens straight into the poster verdict — no display intro before the reading —
 * followed by threshold gauges, router readouts and one ruled service ledger.
 * The header, the hero and this sheet all read `sheetVerdict` from the same
 * 15s overview state, so the three can never disagree.
 */
export function InspectionSheet() {
  const { t, locale } = useI18n();
  const localePath = useLocalePath();
  const { data, isError, isPending } = useOverview();

  const checkedAt = formatClock();
  const services = data?.services ?? [];
  const total = services.length;
  const degraded = countDegraded(services);
  const healthy = total - degraded;
  const hasData = !isError && data != null;
  const noDataWord = `— ${t.status.noData}`;

  const verdict = sheetVerdict(
    {
      error: isError,
      services: total,
      degraded,
      load: [data?.node.cpu, data?.node.ram, data?.node.disk],
    },
    t.status,
  );

  const words: StatusWords = {
    running: t.status.running,
    scheduled: t.status.scheduled,
    completed: t.status.completed,
    state: t.status.unknown,
  };

  const tone = hasData ? verdict.tone : "none";
  const cpu = hasData ? (data.node.cpu ?? null) : null;
  const ram = hasData ? (data.node.ram ?? null) : null;
  const disk = hasData ? (data.node.disk ?? null) : null;
  const routerToneValue = hasData ? routerTone(data.llm.reachable) : "none";

  return (
    <>
      {/* ── 1. Poster verdict ─────────────────────────────────── */}
      <section className="rule-section flex flex-col gap-6 pt-8 pb-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <PosterVerdict
            value={hasData ? healthy : "—"}
            total={hasData ? total : undefined}
            verdict={verdict.text}
            tone={verdict.tone}
          >
            <div className="flex flex-wrap items-center gap-3">
              <p className="reading text-[11px] text-ink-dim">
                {interpolate(t.form.verifiedStamp, { time: checkedAt })}
              </p>
              {!hasData && <span className="no-data">{noDataWord}</span>}
            </div>
          </PosterVerdict>
          <div className="flex flex-wrap items-center gap-4">
            {hasData && <Stamp>{interpolate(t.form.verifiedStamp, { time: checkedAt })}</Stamp>}
            <Link href={localePath("/")} className="nav-link px-2 whitespace-nowrap text-ink-muted">
              {t.dashboard.returnTo}
            </Link>
          </div>
        </div>

        {/* One static quantized trace in the recess: no canvas loop. */}
        <div aria-hidden="true" className="h-7 bg-recess px-3 py-1">
          <SignalScope tone={tone} />
        </div>
      </section>

      {/* ── 2. Threshold gauges + router readouts ─────────────── */}
      <section className="rule-section pt-6 pb-8">
        <div className="hairline-cells grid-cols-1 sm:grid-cols-3">
          <ThresholdGauge
            label={t.dashboard.cpu}
            value={cpu}
            tone={gaugeTone(cpu)}
            noDataLabel={noDataWord}
            detail={
              hasData && data.node.cpuCores != null
                ? interpolate(t.dashboard.ofCores, { n: data.node.cpuCores })
                : undefined
            }
            className="px-4 py-4"
          />
          <ThresholdGauge
            label={t.dashboard.ram}
            value={ram}
            tone={gaugeTone(ram)}
            noDataLabel={noDataWord}
            detail={
              hasData
                ? (withTotal(ram, data.node.ramBytes.used, data.node.ramBytes.total, pct).total ??
                  undefined)
                : undefined
            }
            className="px-4 py-4"
          />
          <ThresholdGauge
            label={t.dashboard.disk}
            value={disk}
            tone={gaugeTone(disk)}
            noDataLabel={noDataWord}
            detail={
              hasData
                ? (withTotal(disk, data.node.diskBytes.used, data.node.diskBytes.total, pct)
                    .total ?? undefined)
                : undefined
            }
            className="px-4 py-4"
          />
        </div>

        <div className="hairline-cells mt-px grid-cols-1 sm:grid-cols-3">
          <RouterReading
            label={t.dashboard.routerLatency}
            value={hasData ? reading(data.llm.latencyMs, (v) => `${v.toFixed(0)} ms`) : null}
            tone={routerToneValue}
            noDataLabel={noDataWord}
            detail={
              hasData && data.llm.checkedAt != null
                ? interpolate(t.dashboard.routerChecked, {
                    time: formatClock(data.llm.checkedAt),
                  })
                : undefined
            }
          />
          <RouterReading
            label={t.dashboard.tokSpeed}
            value={hasData ? reading(data.llm.tokSpeed, (v) => `${v.toFixed(0)} t/s`) : null}
            tone={routerToneValue}
            noDataLabel={noDataWord}
          />
          <RouterReading
            label={t.dashboard.routerModel}
            value={hasData ? (data.llm.model ?? null) : null}
            tone={routerToneValue}
            noDataLabel={noDataWord}
            detail={
              hasData ? (routerDetail(data.llm.reachable, t.dashboard) ?? undefined) : undefined
            }
          />
        </div>
      </section>

      {/* ── 3. Service ledger ─────────────────────────────────── */}
      <section className="rule-section flex flex-1 flex-col pt-6 pb-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <FieldLabel>{t.dashboard.services}</FieldLabel>
            {hasData ? (
              <span className="reading text-[11px] text-ink-dim">
                {healthy} {interpolate(t.status.servicesRunning, { n: total })}
              </span>
            ) : (
              <span className="no-data">{noDataWord}</span>
            )}
          </div>
          {hasData && degraded > 0 && (
            <span className="reading text-[11px] font-semibold text-fail">
              {degraded} {t.status.degraded}
            </span>
          )}
        </div>

        {isError ? (
          <div className="mt-6 border-l-2 border-fail py-2 pl-4">
            <p className="reading text-[13px] font-semibold text-fail">{t.status.unreachable}</p>
            <p className="prose mt-2">{t.dashboard.note}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="control mt-4 rounded-full border border-rule-strong px-4 font-mono text-[11px] font-semibold tracking-[0.10em] text-ink uppercase"
            >
              {locale === "id" ? "Coba lagi" : "Retry"}
            </button>
          </div>
        ) : isPending ? (
          <p className="reading mt-6 text-[11px] text-ink-dim">{noDataWord}</p>
        ) : total === 0 ? (
          <p className="reading mt-6 text-[11px] text-ink-dim">{t.status.noServices}</p>
        ) : (
          <ServiceLedger services={services} words={words} />
        )}
      </section>

      {/* ── 4. Compact footer ─────────────────────────────────── */}
      <footer className="rule-section flex flex-wrap items-center justify-between gap-3 pt-6 pb-8">
        <p className="field-label">{interpolate(t.footer.built, { id: t.form.id })}</p>
        <p className="field-label">
          {t.subject.degree} — {t.subject.role}
        </p>
      </footer>
    </>
  );
}

/** A router reading is text, never a gauge: latency, throughput or model id. */
function RouterReading({
  label,
  value,
  tone,
  noDataLabel,
  detail,
}: {
  label: string;
  value: string | null;
  tone: Tone;
  noDataLabel: string;
  detail?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2 px-4 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <FieldLabel>{label}</FieldLabel>
        {value == null && <span className="no-data">{noDataLabel}</span>}
      </div>
      {value == null ? (
        <div
          aria-hidden="true"
          className="flex min-h-7 items-center border border-dashed border-rule-strong px-3"
        >
          <span className="reading text-[13px] text-ink-dim">—</span>
        </div>
      ) : (
        <span className={cn("reading truncate text-[15px] font-semibold", TONE_TEXT[tone])}>
          {value}
        </span>
      )}
      {detail && <span className="reading text-[11px] text-ink-dim">{detail}</span>}
    </div>
  );
}

/** One ruled ledger, grouped by the unit's own `kind` (daemon / timer-oneshot). */
function ServiceLedger({ services, words }: { services: readonly Service[]; words: StatusWords }) {
  const groups = [
    { label: words.running, items: services.filter((s) => s.kind !== "oneshot") },
    { label: words.scheduled, items: services.filter((s) => s.kind === "oneshot") },
  ].filter((group) => group.items.length > 0);

  return (
    <div className="mt-6 flex flex-col gap-8">
      {groups.map((group) => (
        <div key={group.label} className="rule-section pt-4">
          <FieldLabel>{group.label}</FieldLabel>
          <ul className="mt-2 flex flex-col">
            {group.items.map((service) => (
              <ServiceRow key={service.name} service={service} words={words} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function ServiceRow({
  service,
  words,
}: {
  service: ServiceState & { name: string; hosts: readonly string[] };
  words: StatusWords;
}) {
  const { t } = useI18n();
  const tone = serviceTone(service);
  const nextRun = service.schedule ? scheduleDetail(service.schedule, formatClock) : null;

  return (
    <RuleRow
      as="li"
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(112px,156px)_minmax(84px,120px)_auto]"
    >
      <span
        className="reading min-w-0 truncate text-[13px] font-semibold text-ink"
        title={service.name}
      >
        {service.name}
      </span>
      <span
        className={cn("reading flex items-center justify-end sm:justify-start", TONE_TEXT[tone])}
      >
        <CheckMark state={tone === "pass" ? "pass" : "fail"} label={serviceLabel(service, words)} />
      </span>
      <span className="reading col-start-1 row-start-2 text-[11px] text-ink-dim sm:col-start-3 sm:row-start-1">
        {nextRun ?? "—"}
      </span>
      <span className="col-start-2 row-start-2 flex justify-end sm:col-start-4 sm:row-start-1">
        {service.hosts.length > 0 ? (
          <a
            href={`https://${service.hosts[0]}`}
            target="_blank"
            rel="noopener noreferrer"
            className="control rounded-full border border-rule-strong px-3 font-mono text-[11px] font-semibold tracking-[0.10em] text-pass uppercase"
          >
            {t.actions.live}
          </a>
        ) : (
          <span className="reading text-[11px] text-ink-dim">—</span>
        )}
      </span>
    </RuleRow>
  );
}
