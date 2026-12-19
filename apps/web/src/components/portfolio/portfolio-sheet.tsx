import { useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  ExternalLink,
  Mail,
} from "lucide-react";
import { type CSSProperties, useRef } from "react";
import { Marquee } from "#/components/motion/marquee";
import { SignalScope } from "#/components/motion/signal-scope";
import { AccessPanel } from "#/components/portfolio/access-panel";
import { BrandConsoleBadge, BrandLogo } from "#/components/ui/brand-logo";
import {
  CheckMark,
  CornerTicks,
  FieldLabel,
  Lamp,
  Stamp,
} from "#/components/ui/form-primitives";
import {
  countDegraded,
  isDegraded,
  reading,
  type Tone,
} from "#/lib/dashboard/format";
import { sheetVerdict } from "#/lib/dashboard/verdict";
import { interpolate } from "#/lib/i18n";
import { useI18n, useLocalePath } from "#/lib/i18n/context";
import { EASE, gsap, MOTION_QUERY, ScrollTrigger, useGSAP } from "#/lib/motion";
import { projects } from "#/lib/projects";
import { orpc } from "#/libs/orpc/client";

const POLL_INTERVAL_MS = 15000;

/* Full literal values so Tailwind can see the chips: each project carries one
   signal tag as its identity. */
const TAGS = [
  { className: "bg-tag-yellow", color: "var(--color-tag-yellow)" },
  { className: "bg-tag-cyan", color: "var(--color-tag-cyan)" },
  { className: "bg-tag-green", color: "var(--color-tag-green)" },
  { className: "bg-tag-magenta", color: "var(--color-tag-magenta)" },
  { className: "bg-tag-red", color: "var(--color-tag-red)" },
  { className: "bg-tag-blue", color: "var(--color-tag-blue)" },
] as const;

const TONE_TEXT: Record<Tone, string> = {
  pass: "text-pass",
  pending: "text-pending",
  fail: "text-fail",
  none: "text-ink-faint",
};

export function PortfolioSheet() {
  const { t, locale } = useI18n();
  const localePath = useLocalePath();

  // The card's own health reading is taken from the same box the page is served
  // from, so the tally is a measurement rather than a claim.
  const { data, isError } = useQuery({
    ...orpc.dashboard.getOverview.queryOptions(),
    refetchInterval: POLL_INTERVAL_MS,
  });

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

  const checkedAt = new Date().toLocaleTimeString(
    locale === "id" ? "id-ID" : "en-GB",
    { hour: "2-digit", minute: "2-digit" },
  );

  const rootRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLSpanElement>(null);

  // The boot: headline lines lift out of their masks, the monitor clips in,
  // and the two section headings arrive once as the page is scrolled to them.
  // Everything is inside the motion-permitted media query, so a visitor who
  // asked for less motion sees the finished page with nothing hidden.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(MOTION_QUERY, () => {
        const tl = gsap.timeline({ defaults: { ease: EASE.out } });
        tl.from(".hero-kicker", { y: 12, opacity: 0, duration: 0.45 })
          .from(
            ".hero-line",
            { yPercent: 114, duration: 0.95, stagger: 0.09 },
            "-=0.2",
          )
          .from(
            ".hero-fade",
            { y: 16, opacity: 0, duration: 0.55, stagger: 0.07 },
            "-=0.55",
          )
          .from(
            ".hero-panel",
            { clipPath: "inset(0 0 100% 0)", duration: 0.8 },
            "-=0.75",
          )
          .from(
            ".hero-panel > *",
            { y: 12, opacity: 0, duration: 0.4, stagger: 0.06 },
            "-=0.4",
          );

        for (const el of gsap.utils.toArray<HTMLElement>("[data-reveal]")) {
          gsap.from(el, {
            y: 26,
            opacity: 0,
            duration: 0.8,
            ease: EASE.out,
            scrollTrigger: { trigger: el, start: "top 86%", once: true },
          });
        }

        return () => tl.kill();
      });

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  // The work ledger rides a horizontal track while the page holds. The layout
  // switch is the same media query in styles.css, so the pinned layout and the
  // animation can never disagree; elsewhere the panels are a plain grid.
  useGSAP(
    () => {
      const pin = pinRef.current;
      const track = trackRef.current;
      const progress = progressRef.current;
      if (!pin || !track) return;

      const mm = gsap.matchMedia();
      mm.add(
        "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
        () => {
          const distance = () =>
            Math.max(0, track.scrollWidth - window.innerWidth + 64);

          const tween = gsap.to(track, {
            x: () => -distance(),
            ease: "none",
            scrollTrigger: {
              trigger: pin,
              start: "top top",
              end: () => `+=${distance()}`,
              pin: true,
              scrub: 1,
              anticipatePin: 1,
              invalidateOnRefresh: true,
              onUpdate: (self) => {
                if (progress) {
                  progress.style.transform = `scaleX(${self.progress})`;
                }
                if (currentRef.current) {
                  const index = Math.min(
                    projects.length,
                    Math.max(
                      1,
                      Math.round(self.progress * (projects.length - 1)) + 1,
                    ),
                  );
                  currentRef.current.textContent = String(index).padStart(
                    2,
                    "0",
                  );
                }
              },
            },
          });

          // Fonts can land after the first measure; re-measure the track.
          document.fonts.ready.then(() => ScrollTrigger.refresh());

          return () => {
            tween.scrollTrigger?.kill();
            tween.kill();
          };
        },
      );

      return () => mm.revert();
    },
    { scope: sectionRef },
  );

  const counterSign = [
    {
      href: `mailto:${t.actions.emailAddress}`,
      label: t.actions.emailAddress,
      icon: Mail,
      external: false,
    },
    {
      href: t.actions.linkedinUrl,
      label: "linkedin.com/in/mytheclipse",
      icon: ExternalLink,
      external: true,
    },
    {
      href: "https://github.com/MythEclipse",
      label: "github.com/MythEclipse",
      icon: ExternalLink,
      external: true,
    },
  ];

  return (
    <div ref={rootRef} className="flex w-full flex-1 flex-col">
      {/* ── Hero: the console on air ──────────────────────────── */}
      <section
        id="top"
        className="relative overflow-hidden border-b border-rule"
      >
        <div
          aria-hidden="true"
          className="grid-lines pointer-events-none absolute inset-0"
        />
        <div className="relative mx-auto grid max-w-[1320px] gap-12 px-5 pt-14 pb-16 sm:px-8 lg:grid-cols-12 lg:gap-10 lg:pt-20 lg:pb-24">
          <div className="flex flex-col lg:col-span-7">
            <p className="hero-kicker flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-accent"
              />
              <span className="field-label text-ink">{t.form.id}</span>
              <span className="field-label">· {t.form.kind}</span>
              <span className="field-label">· {t.form.revision}</span>
            </p>

            <h1 className="mt-6 font-display text-[clamp(3.6rem,9vw,8.6rem)] leading-[0.84] font-normal tracking-[-0.02em]">
              <span className="line-mask">
                <span className="line-inner hero-line">Asep</span>
              </span>
              <span className="line-mask">
                <span className="line-inner hero-line">Haryana</span>
              </span>
              <span className="line-mask">
                <span className="line-inner hero-line italic">
                  Saputra<span className="text-accent-strong">.</span>
                </span>
              </span>
            </h1>

            <p className="hero-fade mt-7 max-w-[46ch] text-[17px] leading-[1.55] text-ink">
              {t.hero.statement}
            </p>
            <p className="hero-fade mt-3 text-[13px] text-ink-faint">
              {t.subject.degree} — {t.subject.role}
            </p>

            {/* The countersign is the primary action: the block a recruiter
                acts on, so it sits high and is never hidden behind a menu. */}
            <div className="hero-fade mt-8">
              <FieldLabel>{t.subject.countersign}</FieldLabel>
              <div className="mt-3">
                <a
                  href={localePath("/dashboard")}
                  className="group inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 font-mono text-[11px] font-bold tracking-[0.1em] text-accent-ink uppercase transition-colors hover:bg-ink hover:text-paper"
                >
                  {t.actions.seeRunning}
                  <ArrowRight
                    size={13}
                    aria-hidden="true"
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </a>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2.5">
                {counterSign.map(({ href, label, icon: Icon, external }) => (
                  <a
                    key={label}
                    href={href}
                    {...(external
                      ? { target: "_blank", rel: "noopener noreferrer" }
                      : {})}
                    className="group inline-flex items-center gap-2 font-mono text-[11px] text-ink-soft underline decoration-rule underline-offset-[6px] transition-colors hover:text-ink hover:decoration-ink"
                  >
                    <Icon
                      size={12}
                      aria-hidden="true"
                      className="shrink-0 text-ink-faint transition-colors group-hover:text-ink"
                    />
                    {label}
                  </a>
                ))}
              </div>
            </div>

            <p className="hero-fade mt-10 flex items-center gap-2.5 font-mono text-[10px] tracking-[0.18em] text-ink-faint uppercase">
              <ArrowDown size={12} aria-hidden="true" />
              {t.hero.scroll}
            </p>
          </div>

          {/* ── Live monitor: the machine's own reading ─────────── */}
          <div className="flex items-center lg:col-span-5 lg:items-start lg:pt-6">
            <div className="hero-panel relative w-full border border-rule bg-paper-raised p-6 sm:p-7">
              <CornerTicks />
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <BrandConsoleBadge width={44} height={31} />
                  <FieldLabel>{t.subject.overall}</FieldLabel>
                </div>
                <span className="reading text-[10px] text-ink-faint">
                  {checkedAt}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div
                    className={`reading text-[clamp(3rem,6vw,4.5rem)] leading-none font-bold ${
                      hasData ? TONE_TEXT[verdict.tone] : "text-ink-faint"
                    }`}
                  >
                    {hasData ? healthy : "—"}
                    <span className="text-[0.42em] text-ink-faint">
                      /{hasData ? total : "—"}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Lamp tone={hasData ? verdict.tone : "none"} />
                    <span
                      className={`reading text-[10px] font-bold tracking-[0.1em] uppercase ${
                        hasData ? TONE_TEXT[verdict.tone] : "text-ink-faint"
                      }`}
                    >
                      {hasData ? verdict.text : t.status.noData}
                    </span>
                    <span className="reading text-[10px] text-ink-faint">
                      {hasData ? t.status.unitSuffix : null}
                    </span>
                  </div>
                </div>
                <Stamp>
                  {interpolate(t.form.verifiedStamp, { time: checkedAt })}
                </Stamp>
              </div>

              <div className="mt-6 h-24 border-y border-rule-soft py-2">
                <SignalScope tone={hasData ? verdict.tone : "none"} />
              </div>

              <dl className="mt-4 grid grid-cols-3 gap-3">
                {[
                  {
                    label: t.dashboard.cpu,
                    value: reading(
                      data?.node.cpu ?? null,
                      (v) => `${v.toFixed(0)}%`,
                    ),
                  },
                  {
                    label: t.dashboard.ram,
                    value: reading(
                      data?.node.ram ?? null,
                      (v) => `${v.toFixed(0)}%`,
                    ),
                  },
                  {
                    label: t.dashboard.disk,
                    value: reading(
                      data?.node.disk ?? null,
                      (v) => `${v.toFixed(0)}%`,
                    ),
                  },
                ].map((item) => (
                  <div key={item.label} className="flex flex-col gap-1">
                    <dt className="field-label">{item.label}</dt>
                    <dd className="reading text-[15px] font-bold text-ink">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <p className="mt-5 text-[12px] leading-[1.6] text-ink-soft">
                {t.dashboard.note}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Ticker ──────────────────────────────────────────────── */}
      <Marquee items={t.ticker} />

      {/* ── Claim ledger: a horizontal track while the page holds ── */}
      <section
        ref={sectionRef}
        id="work"
        className="relative border-b border-rule"
      >
        <div ref={pinRef} className="ledger-pin">
          <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <FieldLabel>{t.form.ledger}</FieldLabel>
                <h2
                  data-reveal
                  className="mt-2 font-display text-[clamp(2.4rem,5vw,4.2rem)] leading-[0.95] tracking-[-0.02em]"
                >
                  {t.ledger.heading}
                </h2>
              </div>
              <p className="max-w-[36ch] text-[13px] leading-[1.6] text-ink-soft">
                {t.form.ledgerNote}
              </p>
            </div>
          </div>

          <div className="ledger-viewport mt-7 lg:mt-8">
            <div ref={trackRef} className="ledger-track">
              {projects.map((project, i) => (
                <ProjectPanel key={project.name} index={i} project={project} />
              ))}
            </div>
          </div>

          <div className="ledger-progress mx-auto mt-5 w-full max-w-[1320px] px-5 sm:px-8">
            <div className="flex items-center gap-4">
              <span
                ref={currentRef}
                className="reading text-[10px] font-bold text-accent-strong"
              >
                01
              </span>
              <div className="h-0.5 flex-1 bg-rule">
                <div
                  ref={progressRef}
                  className="h-0.5 origin-left scale-x-0 bg-accent-strong"
                />
              </div>
              <span className="reading text-[10px] text-ink-faint">
                {String(projects.length).padStart(2, "0")}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Router credentials: the proof, handed over ──────────── */}
      <AccessPanel access={data?.access ?? null} />

      {/* ── Profile ─────────────────────────────────────────────── */}
      <section id="profile" className="border-b border-rule py-20">
        <div className="mx-auto grid max-w-[1320px] grid-cols-1 gap-8 px-5 sm:px-8 lg:grid-cols-[200px_minmax(0,1fr)]">
          <FieldLabel>{t.about.heading}</FieldLabel>
          <div className="min-w-0">
            <h2
              data-reveal
              className="max-w-[20ch] font-display text-[clamp(2.2rem,4.6vw,3.8rem)] leading-[0.98] tracking-[-0.015em]"
            >
              {t.about.headline}
            </h2>
            <div className="mt-9 grid gap-5 md:grid-cols-2 md:gap-10">
              <p className="prose">{t.about.p1}</p>
              <div className="flex flex-col gap-5">
                <p className="prose">{t.about.p2}</p>
                <p className="prose">{t.about.p3}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Primary action + footer ─────────────────────────────── */}
      <footer className="relative overflow-hidden">
        <div className="mx-auto max-w-[1320px] px-5 pt-20 pb-10 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-8">
            <div>
              <FieldLabel>{t.form.cycle}</FieldLabel>
              <h2
                data-reveal
                className="mt-3 max-w-[14ch] font-display text-[clamp(2.8rem,6.5vw,5.4rem)] leading-[0.92] tracking-[-0.02em]"
              >
                {t.footer.heading}
              </h2>
              <div className="mt-7 flex flex-wrap items-center gap-4">
                <a
                  href={localePath("/dashboard")}
                  className="group inline-flex items-center gap-3 rounded-full bg-accent px-6 py-3.5 font-mono text-[11px] font-bold tracking-[0.12em] text-accent-ink uppercase transition-colors hover:bg-ink hover:text-paper"
                >
                  {t.actions.seeRunning}
                  <ArrowRight
                    size={14}
                    aria-hidden="true"
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </a>
                <Stamp>
                  {interpolate(t.form.verifiedStamp, { time: checkedAt })}
                </Stamp>
              </div>
            </div>
            <a
              href="#top"
              className="group inline-flex items-center gap-2 rounded-full border border-rule px-4 py-2.5 font-mono text-[10px] tracking-[0.14em] text-ink-soft uppercase transition-colors hover:border-ink hover:text-ink"
            >
              {t.footer.backToTop}
              <ArrowUp
                size={12}
                aria-hidden="true"
                className="transition-transform duration-200 group-hover:-translate-y-0.5"
              />
            </a>
          </div>

          <div className="mt-16 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-6">
            <p className="field-label flex items-center gap-2.5">
              <BrandLogo size={20} className="border border-rule" />
              {interpolate(t.footer.built, { id: t.form.id })}
            </p>
            <p className="field-label">
              {t.subject.degree} — {t.subject.role}
            </p>
          </div>
        </div>

        <p
          aria-hidden="true"
          className="pointer-events-none translate-y-[0.12em] overflow-hidden px-4 font-display text-[clamp(2rem,11vw,10.5rem)] leading-[0.78] tracking-[-0.03em] whitespace-nowrap text-ink/15 italic select-none"
        >
          Asep Haryana Saputra
        </p>
      </footer>
    </div>
  );
}

function ProjectPanel({
  index,
  project,
}: {
  index: number;
  project: (typeof projects)[number];
}) {
  const { t, locale } = useI18n();
  const tag = TAGS[index % TAGS.length] ?? TAGS[0];

  return (
    <article
      className="project-panel"
      style={{ "--panel-tag": tag.color } as CSSProperties}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className={`size-2.5 rounded-full ${tag.className}`}
          />
          <span className="reading text-[11px] font-bold text-ink-faint">
            {String(index + 1).padStart(2, "0")}
          </span>
          <span className="field-label">{project.stack[0]}</span>
        </div>
        <div className="flex items-center gap-3">
          {project.links.map((link) => (
            <a
              key={`${link.label}-${link.href}`}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group/link inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.1em] text-ink-faint uppercase transition-colors hover:text-ink"
            >
              <CheckMark
                state="pass"
                label={link.label === "Live" ? t.status.live : t.status.source}
              />
              <ArrowUpRight
                size={10}
                aria-hidden="true"
                className="transition-transform duration-150 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5"
              />
            </a>
          ))}
        </div>
      </div>

      <h3 className="font-display text-[clamp(2rem,3.2vw,2.9rem)] leading-[0.95] tracking-[-0.01em]">
        {project.name}
      </h3>
      <p className="text-[14px] leading-[1.55] text-ink">
        {project.tagline[locale]}
      </p>
      <p className="line-clamp-3 text-[12.5px] leading-[1.6] text-ink-soft">
        {project.summary[locale]}
      </p>

      <ul className="mt-auto flex flex-col gap-1.5 border-t border-rule-soft pt-4">
        {project.highlights[locale].map((highlight) => (
          <li
            key={highlight}
            className="flex gap-2.5 text-[12px] leading-[1.5] text-ink-soft"
          >
            <span
              aria-hidden="true"
              className="mt-[7px] size-1 shrink-0 rounded-full bg-ink-faint"
            />
            {highlight}
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-1.5 border-t border-rule-soft pt-3">
        {project.stack.map((tech) => (
          <span
            key={tech}
            className="rounded-full border border-rule px-2 py-0.5 font-mono text-[9.5px] tracking-[0.04em] text-ink-faint"
          >
            {tech}
          </span>
        ))}
      </div>

      {project.context && (
        <p className="text-[11px] leading-[1.5] text-ink-faint">
          {project.context[locale]}
        </p>
      )}
    </article>
  );
}
