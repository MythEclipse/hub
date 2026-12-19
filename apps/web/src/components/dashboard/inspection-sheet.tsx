import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useRef } from "react";
import { SignalScope } from "#/components/motion/signal-scope";
import { BrandConsoleBadge, BrandLogo } from "#/components/ui/brand-logo";
import { FieldLabel, Lamp, Stamp } from "#/components/ui/form-primitives";
import {
  countDegraded,
  gaugeTone,
  reading,
  routerDetail,
  routerTone,
  type ServiceState,
  safeDur,
  scheduleDetail,
  serviceLabel,
  serviceTone,
  type Tone,
  withTotal,
} from "#/lib/dashboard/format";
import { sheetVerdict } from "#/lib/dashboard/verdict";
import { interpolate } from "#/lib/i18n";
import { useI18n, useLocalePath } from "#/lib/i18n/context";
import { EASE, gsap, MOTION_QUERY, useGSAP } from "#/lib/motion";
import { orpc } from "#/libs/orpc/client";

const POLL_INTERVAL_MS = 15000;

const TONE_CLASS: Record<Tone, string> = {
  pass: "text-pass",
  pending: "text-pending",
  fail: "text-fail",
  none: "text-ink-faint",
};

export function InspectionSheet() {
  const { t, locale } = useI18n();
  const localePath = useLocalePath();
  const rootRef = useRef<HTMLDivElement>(null);

  // Same key as the header and the hero: one request serves the whole app.
  const { data, isError, isPending } = useQuery({
    ...orpc.dashboard.getOverview.queryOptions(),
    refetchInterval: POLL_INTERVAL_MS,
  });

  const checkedAt = new Date().toLocaleTimeString(
    locale === "id" ? "id-ID" : "en-GB",
    { hour: "2-digit", minute: "2-digit" },
  );

  const services = data?.services ?? [];
  // A oneshot rests in `inactive` by design, so counting `state !== "running"`
  // reported three healthy timer-driven jobs as degraded on every poll.
  const degraded = countDegraded(services);

  const verdict = sheetVerdict(
    {
      error: isError,
      services: services.length,
      degraded,
      load: [data?.node.cpu, data?.node.ram, data?.node.disk],
    },
    t.status,
  );

  // One load choreography: the head lands, the tiles deal in, the service
  // rows settle in reading order. Motion-permitted only; reduced motion shows
  // the finished sheet with nothing hidden.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_QUERY, () => {
        const tl = gsap.timeline({ defaults: { ease: EASE.out } });
        tl.from(".dash-head", { y: 18, opacity: 0, duration: 0.55 })
          .from(
            ".dash-tile",
            { y: 18, opacity: 0, duration: 0.5, stagger: 0.05 },
            "-=0.35",
          )
          .from(
            ".dash-row",
            { y: 8, opacity: 0, duration: 0.3, stagger: 0.012 },
            "-=0.3",
          );
        return () => tl.kill();
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <div
      ref={rootRef}
      className="mx-auto flex w-full max-w-[1320px] flex-1 flex-col px-5 py-10 sm:px-8 sm:py-14"
    >
      {/* ── Sheet head ──────────────────────────────────────────── */}
      <div className="dash-head flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="flex items-center gap-3">
            <BrandConsoleBadge width={48} height={34} />
            <FieldLabel>{t.subject.label}</FieldLabel>
          </div>
          <h1 className="mt-2 font-display text-[clamp(2.6rem,6vw,4.6rem)] leading-[0.95] tracking-[-0.02em]">
            {t.dashboard.title}
          </h1>
          <p className="mt-3 max-w-[58ch] text-[13px] leading-[1.6] text-ink-soft">
            {t.dashboard.note}
          </p>
          <p className="reading mt-4 flex items-center gap-2 text-[11px] font-bold">
            <Lamp tone={verdict.tone} />
            <span className={TONE_CLASS[verdict.tone]}>{verdict.text}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {services.length > 0 && (
            <Stamp>
              {interpolate(t.form.verifiedStamp, { time: checkedAt })}
            </Stamp>
          )}
          <a
            href={localePath("/")}
            className="group inline-flex items-center gap-2 rounded-full border border-rule px-4 py-2.5 font-mono text-[10px] tracking-[0.12em] text-ink-soft uppercase transition-colors hover:border-ink hover:text-ink"
          >
            <ArrowLeft
              size={12}
              aria-hidden="true"
              className="transition-transform duration-200 group-hover:-translate-x-0.5"
            />
            {t.dashboard.returnTo}
          </a>
        </div>
      </div>

      {/* The host's live trace, the same instrument the portfolio reads. */}
      <div className="mt-8 h-20 border border-rule bg-paper-raised px-3 py-2">
        <SignalScope tone={verdict.tone} />
      </div>

      {/* ── Node + router readings ──────────────────────────────── */}
      <div className="mt-6 grid grid-cols-2 gap-px border border-rule bg-rule md:grid-cols-3 lg:grid-cols-6">
        <Reading
          label={t.dashboard.cpu}
          tone={gaugeTone(data?.node.cpu ?? null)}
          pct={data?.node.cpu ?? null}
          detail={
            data?.node.cpuCores != null
              ? interpolate(t.dashboard.ofCores, { n: data.node.cpuCores })
              : null
          }
        >
          {reading(data?.node.cpu ?? null, (v) => `${v.toFixed(1)}%`)}
        </Reading>
        <Reading
          label={t.dashboard.ram}
          tone={gaugeTone(data?.node.ram ?? null)}
          pct={data?.node.ram ?? null}
          detail={
            withTotal(
              data?.node.ram ?? null,
              data?.node.ramBytes?.used ?? null,
              data?.node.ramBytes?.total ?? null,
              (v) => `${v.toFixed(1)}%`,
            ).total
          }
        >
          {reading(data?.node.ram ?? null, (v) => `${v.toFixed(1)}%`)}
        </Reading>
        <Reading
          label={t.dashboard.disk}
          tone={gaugeTone(data?.node.disk ?? null)}
          pct={data?.node.disk ?? null}
          detail={
            withTotal(
              data?.node.disk ?? null,
              data?.node.diskBytes?.used ?? null,
              data?.node.diskBytes?.total ?? null,
              (v) => `${v.toFixed(1)}%`,
            ).total
          }
        >
          {reading(data?.node.disk ?? null, (v) => `${v.toFixed(1)}%`)}
        </Reading>
        <Reading
          label={t.dashboard.routerLatency}
          tone={routerTone(data?.llm.reachable ?? null)}
          detail={
            data?.llm.checkedAt != null
              ? interpolate(t.dashboard.routerChecked, {
                  time: new Date(data.llm.checkedAt).toLocaleTimeString(
                    locale === "id" ? "id-ID" : "en-GB",
                    { hour: "2-digit", minute: "2-digit" },
                  ),
                })
              : null
          }
        >
          {reading(data?.llm.latencyMs ?? null, (v) => `${v.toFixed(0)} ms`)}
        </Reading>
        <Reading
          label={t.dashboard.tokSpeed}
          tone={routerTone(data?.llm.reachable ?? null)}
        >
          {reading(data?.llm.tokSpeed ?? null, (v) => `${v.toFixed(0)} t/s`)}
        </Reading>
        <Reading
          label={t.dashboard.routerModel}
          tone={routerTone(data?.llm.reachable ?? null)}
          detail={routerDetail(data?.llm.reachable ?? null, t.dashboard)}
        >
          {data?.llm.model ?? "—"}
        </Reading>
      </div>

      {/* ── Service ledger ──────────────────────────────────────── */}
      <section className="mt-12 flex min-h-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <FieldLabel>{t.dashboard.services}</FieldLabel>
            {/* The count states its own denominator: "29 running of 29 units"
                answers how many are expected, which a bare 29 does not. */}
            <span className="reading text-[11px] text-ink-faint">
              {services.length > 0
                ? interpolate(t.status.servicesRunning, {
                    n: services.length,
                  })
                : `${services.length} ${t.status.unitSuffix}`}
            </span>
          </div>
          {degraded > 0 && (
            <span className="reading text-[10px] font-bold text-fail">
              {degraded} {t.status.degraded}
            </span>
          )}
        </div>

        <div className="mt-4 h-px w-full bg-ink" />

        {isPending ? (
          <p className="px-1 py-6 font-mono text-[11px] text-ink-faint">
            {t.status.pending}…
          </p>
        ) : isError ? (
          // An unreachable API is not an idle host: this is the one place that
          // says so in words, rather than rendering an empty column.
          <div className="px-1 py-6">
            <p className="reading text-[12px] font-bold text-fail">
              {t.status.unreachable}
            </p>
            <p className="prose mt-1.5">{t.dashboard.note}</p>
          </div>
        ) : services.length === 0 ? (
          <p className="px-1 py-6 font-mono text-[11px] text-ink-faint">
            {t.status.noServices}
          </p>
        ) : (
          <ul className="flex flex-col">
            {services.map((service) => (
              <ServiceRow key={service.name} service={service} />
            ))}
          </ul>
        )}
      </section>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-6">
        <p className="field-label flex items-center gap-2.5">
          <BrandLogo size={20} className="border border-rule" />
          {interpolate(t.footer.built, { id: t.form.id })}
        </p>
        <p className="field-label">
          {t.subject.degree} — {t.subject.role}
        </p>
      </div>
    </div>
  );
}

function Reading({
  label,
  tone,
  detail,
  pct,
  children,
}: {
  label: string;
  tone: Tone;
  /** The denominator, when one was scraped. Absent renders nothing at all. */
  detail?: string | null;
  /** A 0–100 load reading; draws the gauge bar. Absent draws no bar. */
  pct?: number | null;
  children: React.ReactNode;
}) {
  return (
    <div className="dash-tile flex flex-col gap-1.5 bg-paper px-5 py-5">
      <FieldLabel>{label}</FieldLabel>
      <span
        className={`reading text-[clamp(1.4rem,2.2vw,1.9rem)] leading-none font-bold ${TONE_CLASS[tone]}`}
      >
        {children}
      </span>
      {pct != null && (
        <div className="mt-1 h-1 w-full bg-rule-soft">
          <div
            className={`h-full bg-current transition-[width] duration-500 ${TONE_CLASS[tone]}`}
            style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
          />
        </div>
      )}
      {detail && (
        <span className="reading mt-0.5 text-[10px] text-ink-faint">
          {detail}
        </span>
      )}
    </div>
  );
}

function ServiceRow({
  service,
}: {
  service: ServiceState & { name: string; hosts: readonly string[] };
}) {
  const tone = serviceTone(service);
  const { t, locale } = useI18n();
  const nextRun = service.schedule
    ? scheduleDetail(service.schedule, (stamp) =>
        new Date(stamp).toLocaleTimeString(
          locale === "id" ? "id-ID" : "en-GB",
          {
            hour: "2-digit",
            minute: "2-digit",
          },
        ),
      )
    : null;

  return (
    <li className="dash-row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-rule-soft px-1 py-3 transition-colors hover:bg-paper-raised sm:grid-cols-[minmax(160px,240px)_120px_minmax(0,1fr)_auto_auto] sm:px-3">
      <span className="reading truncate text-[13px] font-bold">
        {service.name}
      </span>

      <span
        className={`reading flex items-center gap-2 text-[11px] ${TONE_CLASS[tone]}`}
      >
        <Lamp tone={tone} />
        {serviceLabel(service, {
          running: t.status.running,
          scheduled: t.status.scheduled,
          completed: t.status.completed,
          state: t.status.unknown,
        })}
      </span>

      <span className="reading col-start-1 row-start-2 truncate text-[11px] text-ink-faint sm:col-start-3 sm:row-start-1">
        {service.hosts.length > 0 ? service.hosts.join(" · ") : "—"}
      </span>

      {/* The appointment, not the history: "when does this next run" is the
          question a reader has about a scheduled job, and the last run is
          yesterday's news. */}
      {nextRun && (
        <span className="reading shrink-0 text-[10px] text-ink-faint">
          {nextRun}
        </span>
      )}

      {service.hosts.length > 0 ? (
        <a
          href={`https://${service.hosts[0]}`}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 rounded-full border border-rule px-2.5 py-1 font-mono text-[9px] tracking-[0.1em] text-ink-faint uppercase transition-colors hover:border-ink hover:text-ink"
        >
          {t.actions.live}
        </a>
      ) : (
        <span />
      )}
    </li>
  );
}

/** Exported for the trace panel below the ledger. */
export function traceDuration(us: number) {
  return safeDur(us);
}
