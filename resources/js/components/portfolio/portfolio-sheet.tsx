import { Link } from "@inertiajs/react";
import { ArrowDown, ArrowRight, ArrowUp, ExternalLink, Mail } from "lucide-react";
import { useRef } from "react";
import { Marquee } from "#/components/motion/marquee";
import { AccessPanel } from "#/components/portfolio/access-panel";
import { ClaimLedger } from "#/components/portfolio/claim-ledger";
import { HeroMonitor } from "#/components/portfolio/hero-monitor";
import { BrandLogo } from "#/components/ui/brand-logo";
import { FieldLabel, Stamp } from "#/components/ui/form-primitives";
import { interpolate } from "#/lib/i18n";
import { formatClock } from "#/lib/i18n/clock";
import { useI18n, useLocalePath } from "#/lib/i18n/context";
import { EASE, gsap, MOTION_QUERY, useGSAP } from "#/lib/motion";
import { useOverview } from "#/lib/overview-context";

export function PortfolioSheet() {
  const { t } = useI18n();
  const localePath = useLocalePath();
  const { data, isError } = useOverview();
  const checkedAt = formatClock();
  const rootRef = useRef<HTMLDivElement>(null);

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
          .from(".hero-line", { yPercent: 114, duration: 0.95, stagger: 0.09 }, "-=0.2")
          .from(".hero-fade", { y: 16, opacity: 0, duration: 0.55, stagger: 0.07 }, "-=0.55")
          .from(".hero-panel", { clipPath: "inset(0 0 100% 0)", duration: 0.8 }, "-=0.75")
          .from(".hero-panel > *", { y: 12, opacity: 0, duration: 0.4, stagger: 0.06 }, "-=0.4");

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
      <section id="top" className="relative overflow-hidden border-b border-rule">
        <div aria-hidden="true" className="grid-lines pointer-events-none absolute inset-0" />
        <div className="relative mx-auto grid max-w-[1320px] gap-12 px-5 pt-14 pb-16 sm:px-8 lg:grid-cols-12 lg:gap-10 lg:pt-20 lg:pb-24">
          <div className="flex flex-col lg:col-span-7">
            <p className="hero-kicker flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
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

            <div className="hero-fade mt-8">
              <FieldLabel>{t.subject.countersign}</FieldLabel>
              <div className="mt-3">
                <Link
                  href={localePath("/dashboard")}
                  className="group inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 font-mono text-[11px] font-bold tracking-[0.1em] text-accent-ink uppercase transition-colors hover:bg-ink hover:text-paper"
                >
                  {t.actions.seeRunning}
                  <ArrowRight
                    size={13}
                    aria-hidden="true"
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </Link>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2.5">
                {counterSign.map(({ href, label, icon: Icon, external }) => (
                  <a
                    key={label}
                    href={href}
                    {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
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

          <div className="flex items-center lg:col-span-5 lg:items-start lg:pt-6">
            <HeroMonitor data={data} isError={isError} checkedAt={checkedAt} />
          </div>
        </div>
      </section>

      {/* ── Ticker ──────────────────────────────────────────────── */}
      <Marquee items={t.ticker} />

      {/* ── Claim ledger: a horizontal track while the page holds ── */}
      <ClaimLedger />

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
                <Link
                  href={localePath("/dashboard")}
                  className="group inline-flex items-center gap-3 rounded-full bg-accent px-6 py-3.5 font-mono text-[11px] font-bold tracking-[0.12em] text-accent-ink uppercase transition-colors hover:bg-ink hover:text-paper"
                >
                  {t.actions.seeRunning}
                  <ArrowRight
                    size={14}
                    aria-hidden="true"
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </Link>
                <Stamp>{interpolate(t.form.verifiedStamp, { time: checkedAt })}</Stamp>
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
