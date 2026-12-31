import { Link } from "@inertiajs/react";
import { useRef } from "react";
import { SignalScope } from "#/components/motion/signal-scope";
import { cn } from "#/lib/cn";
import {
  ChangedValue,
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
  groupServices,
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
import { EASE, gsap, MOTION_QUERY, useGSAP, visibleEntrance } from "#/lib/motion";
import { useOverview } from "#/lib/overview-context";
import { useNewRows } from "#/lib/use-data-change";
import type { Service } from "#/types/hub";

const pct = (v: number) => `${v.toFixed(1)}%`;

/**
 * Operative inspection sheet.
 *
 * Opens straight into the poster verdict — no display intro before the reading —
 * followed by threshold gauges, router readouts and one ruled service ledger.
 * The header, the hero and this sheet all read `sheetVerdict` from the same
 * 15s overview state, so the three can never disagree. GSAP deals the sheet
 * in once on arrival, then only changed figures and newly inserted rows move.
 */
export function InspectionSheet() {
  const { t } = useI18n();
  const localePath = useLocalePath();
  const { data, isError, isPending, refresh } = useOverview();
  const rootRef = useRef<HTMLDivElement>(null);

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

  // One load choreography: the head lands, the tiles deal in, the service
  // rows settle in reading order. Motion-permitted only; reduced motion shows
  // the finished sheet with nothing hidden.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_QUERY, () =>
        visibleEntrance(rootRef.current, () => {
          const tl = gsap.timeline({ defaults: { ease: EASE.out } });
          tl.from(".dash-head", { y: 18, opacity: 0, duration: 0.55 })
            .from(".dash-tile", { y: 18, opacity: 0, duration: 0.5, stagger: 0.05 }, "-=0.35")
            .from(".dash-row", { y: 8, opacity: 0, duration: 0.3, stagger: 0.012 }, "-=0.3");
        }),
      );
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <div ref={rootRef} className="flex w-full flex-1 flex-col">
      {/* ── 1. Poster verdict ─────────────────────────────────── */}
      <section className="rule-section relative flex flex-col gap-6 pt-8 pb-8">
        <span aria-hidden="true" className="band-index">
          01
        </span>
        <div className="dash-head flex flex-wrap items-start justify-between gap-6">
          <PosterVerdict
            as="h1"
            value={
              hasData ? (
                <ChangedValue id="dash-healthy" value={healthy}>
                  {healthy}
                </ChangedValue>
              ) : (
                "—"
              )
            }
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

        <div
          aria-hidden="true"
          className="relative h-10 border-y border-rule-soft bg-recess px-3 py-1.5"
        >
          <SignalScope tone={tone} />
        </div>
      </section>

      {/* ── 2. Threshold gauges + router readouts ─────────────── */}
      <section className="rule-section relative band--surface pt-6 pb-8">
        <span aria-hidden="true" className="band-index">
          02
        </span>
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
            className="dash-tile px-4 py-4"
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
            className="dash-tile px-4 py-4"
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
            className="dash-tile px-4 py-4"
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
      <section className="rule-section relative flex flex-1 flex-col pt-6 pb-8">
        <span aria-hidden="true" className="band-index">
          03
        </span>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <FieldLabel>{t.dashboard.services}</FieldLabel>
            {hasData ? (
              <span className="reading text-[11px] text-ink-dim">
                <ChangedValue id="dash-service-summary" value={healthy}>
                  {healthy}
                </ChangedValue>{" "}
                {interpolate(t.status.servicesRunning, { n: total })}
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
              onClick={() => void refresh()}
              className="control mt-4 rounded-full border border-rule-strong px-4 font-mono text-[11px] font-semibold tracking-[0.10em] text-ink uppercase"
            >
              {t.actions.retry}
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
      <footer className="rule-section band--recess relative flex flex-wrap items-center justify-between gap-3 pt-6 pb-8">
        <span aria-hidden="true" className="band-index">
          04
        </span>
        <p className="field-label">{interpolate(t.footer.built, { id: t.form.id })}</p>
        <p className="field-label">
          {t.subject.degree} — {t.subject.role}
        </p>
      </footer>
    </div>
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
    <div className="dash-tile flex min-w-0 flex-col gap-2 px-4 py-4">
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
          <ChangedValue id={`router-${label}`} value={value}>
            {value}
          </ChangedValue>
        </span>
      )}
      {detail && <span className="reading text-[11px] text-ink-dim">{detail}</span>}
    </div>
  );
}

/** One ruled ledger, grouped by the unit's own `kind` (daemon / timer-oneshot). */
function ServiceLedger({ services, words }: { services: readonly Service[]; words: StatusWords }) {
  const groups = groupServices(services);
  const fresh = useNewRows(services);
  const freshKey = [...fresh].sort().join(",");

  // Only newly inserted rows on a 15s poll get the GSAP arrival; the first
  // snapshot arrives with the sheet's dash-row load choreography instead.
  useGSAP(
    () => {
      if (!freshKey) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_QUERY, () =>
        visibleEntrance(undefined, () => {
          const els = gsap.utils.toArray<HTMLElement>("[data-new-row]");
          if (els.length === 0) return;
          gsap.fromTo(
            els,
            { opacity: 0, y: -10, scale: 0.98 },
            { opacity: 1, y: 0, scale: 1, duration: 0.32, stagger: 0.03, ease: EASE.out },
          );
        }),
      );
      return () => mm.revert();
    },
    { dependencies: [freshKey] },
  );

  return (
    <div className="mt-6 flex flex-col gap-8">
      {groups.map((group) => (
        <div key={group.key} className="rule-section pt-4">
          <FieldLabel>{group.key === "scheduled" ? words.scheduled : words.running}</FieldLabel>
          <ul className="mt-2 flex flex-col">
            {group.items.map((service) => (
              <ServiceRow
                key={service.name}
                service={service}
                words={words}
                isNew={fresh.has(service.name)}
              />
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
  isNew,
}: {
  service: ServiceState & { name: string; hosts: readonly string[] };
  words: StatusWords;
  isNew: boolean;
}) {
  const { t } = useI18n();
  const tone = serviceTone(service);
  const nextRun = service.schedule ? scheduleDetail(service.schedule, formatClock) : null;

  return (
    <RuleRow
      as="li"
      data-new-row={isNew ? "" : undefined}
      className="service-row dash-row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(112px,156px)_minmax(84px,120px)_auto]"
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
