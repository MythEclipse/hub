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
import { EASE, gsap, MOTION_QUERY, useGSAP, visibleEntrance } from "#/lib/motion";
import { useOverview } from "#/lib/overview-context";
import { projects } from "#/lib/projects";

const HANG = "ml-[calc(var(--spine-x)-clamp(20px,4vw,56px))] min-w-0 pl-6 sm:pl-8";

/**
 * The Signal Room portfolio, in seven bands on one continuous vertical spine.
 *
 * The first screen answers the only two questions a recruiter has: is this
 * person real, and can I reach him. Everything below is checkable evidence —
 * the claim ledger, the published router access, the profile, and the contact
 * lines. GSAP boots the hero in reading order, reveals section headlines once
 * on scroll and pins the horizontal work ledger on wide screens.
 */
export function PortfolioSheet() {
  const { t } = useI18n();
  const localePath = useLocalePath();
  const { data, isError } = useOverview();
  const checkedAt = formatClock();
  const rootRef = useRef<HTMLDivElement>(null);

  const subjectName = t.meta.title.split(" — ")[0] ?? t.meta.title;
  const nameWords = subjectName.split(" ");
  const firstName = nameWords[0] ?? subjectName;
  const middleName = nameWords.slice(1, -1).join(" ");
  const lastName = nameWords.length > 1 ? (nameWords.at(-1) ?? "") : "";
  const ctaLabel = interpolate(t.actions.emailCta, { name: firstName });
  const githubUrl = projects
    .flatMap((p) => p.links)
    .find((link) => link.kind === "source" && link.href.startsWith("https://github.com/"))?.href;

  const contact = [
    {
      href: `mailto:${t.actions.emailAddress}`,
      label: t.actions.emailAddress,
      icon: Mail,
    },
    {
      href: t.actions.linkedinUrl,
      label: t.contact.linkedin,
      icon: ExternalLink,
    },
    ...(githubUrl ? [{ href: githubUrl, label: t.contact.github, icon: ExternalLink }] : []),
  ];

  // The boot: headline lines lift out of their masks, the monitor clips in,
  // and the two section headings arrive once as the page is scrolled to them.
  // Everything is inside the motion-permitted media query, so a visitor who
  // asked for less motion sees the finished page with nothing hidden.
  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(MOTION_QUERY, () =>
        visibleEntrance(rootRef.current, () => {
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
        }),
      );

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <div ref={rootRef} className="flex w-full flex-1 flex-col">
      {/* ② Evidence header — the console on air. */}
      <section id="top" className="relative overflow-hidden pt-8 pb-8 sm:pt-12 sm:pb-12">
        <div aria-hidden="true" className="grid-lines pointer-events-none absolute inset-0" />
        <span aria-hidden="true" className="band-index">
          02
        </span>
        <div className={`${HANG} relative grid gap-8 lg:grid-cols-12 lg:gap-6`}>
          <div className="flex flex-col lg:col-span-7">
            <p className="hero-kicker flex flex-wrap items-center gap-x-3 gap-y-1">
              <span aria-hidden="true" className="lamp lamp--live" />
              <FieldLabel>{t.form.id}</FieldLabel>
              <FieldLabel>· {t.form.kind}</FieldLabel>
              <FieldLabel>· {t.form.revision}</FieldLabel>
            </p>

            <h1 className="mt-5 font-display text-display text-ink">
              <span className="line-mask">
                <span className="line-inner hero-line">{firstName}</span>
              </span>
              {middleName && (
                <span className="line-mask">
                  <span className="line-inner hero-line">{middleName}</span>
                </span>
              )}
              {lastName && (
                <span className="line-mask">
                  <span className="line-inner hero-line italic">
                    {lastName}
                    <span className="text-signal-text">.</span>
                  </span>
                </span>
              )}
            </h1>

            <p className="hero-fade mt-6 max-w-[46ch] text-lead text-ink">{t.hero.statement}</p>
            <p className="hero-fade mt-2 font-mono text-[11px] tracking-[0.06em] text-ink-dim">
              {t.subject.degree} — {t.subject.role}
            </p>

            <div className="hero-fade mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
              <a href={`mailto:${t.actions.emailAddress}`} className="cta group rounded-full px-5">
                {ctaLabel}
                <Mail size={14} aria-hidden="true" className="cta__icon ml-2" />
              </a>
              <Link
                href={localePath("/dashboard")}
                className="group inline-flex min-h-11 items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.10em] text-pass uppercase underline decoration-rule-strong underline-offset-4 transition-colors hover:decoration-pass"
              >
                {t.actions.seeRunning}
                <ArrowRight
                  size={13}
                  aria-hidden="true"
                  className="link-arrow transition-transform duration-150 group-hover:translate-x-1"
                />
              </Link>
            </div>

            <p className="hero-fade mt-8 flex items-center gap-2.5 font-mono text-[11px] tracking-[0.14em] text-ink-dim uppercase">
              <ArrowDown size={12} aria-hidden="true" />
              {t.hero.scroll}
            </p>
          </div>

          <div className="hero-fade min-w-0 lg:col-span-5">
            <HeroMonitor data={data} isError={isError} checkedAt={checkedAt} />
          </div>
        </div>
      </section>

      {/* ── Ticker ─────────────────────────────────────────────── */}
      <Marquee items={t.ticker} />

      {/* ③ Claim ledger — the pinned horizontal work track. */}
      <ClaimLedger />

      {/* ④ Open router access — credentials and a curl example. */}
      <AccessPanel access={data?.access ?? null} />

      {/* ⑤ Profile — three paragraphs in two columns. */}
      <section
        id="profile"
        className="relative rule-section band--surface pt-10 pb-12 sm:pt-14 sm:pb-16"
      >
        <span aria-hidden="true" className="band-index">
          05
        </span>
        <div className={HANG}>
          <FieldLabel>{t.about.heading}</FieldLabel>
          <h2 data-reveal className="mt-3 max-w-[20ch] font-display text-h2 text-ink">
            {t.about.headline}
          </h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2 md:gap-10">
            <div className="flex flex-col gap-5">
              <p className="prose">{t.about.p1}</p>
              <p className="prose">{t.about.p2}</p>
            </div>
            <p className="prose">{t.about.p3}</p>
          </div>
        </div>
      </section>

      {/* ⑥ Contact band — one headline, verified stamp and 44px links. */}
      <section id="contact" className="relative rule-section pt-10 pb-12 sm:pt-14 sm:pb-16">
        <span aria-hidden="true" className="band-index">
          06
        </span>
        <div className={HANG}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <FieldLabel>{t.subject.countersign}</FieldLabel>
            <Stamp>{interpolate(t.form.verifiedStamp, { time: checkedAt })}</Stamp>
          </div>
          <h2
            data-reveal
            className="mt-3 max-w-[14ch] font-display text-[clamp(2.8rem,6.5vw,5.4rem)] leading-[0.92] tracking-[-0.02em] text-ink"
          >
            {t.footer.heading}
          </h2>
          <ul className="mt-7 flex flex-col">
            {contact.map(({ href, label, icon: Icon }) => (
              <li key={href} className="rule-row">
                <a
                  href={href}
                  {...(href.startsWith("mailto:")
                    ? {}
                    : { target: "_blank", rel: "noopener noreferrer" })}
                  className="group inline-flex min-h-11 items-center gap-2.5 font-mono text-[13px] text-ink underline decoration-rule-strong underline-offset-4 transition-colors hover:decoration-signal-text hover:text-signal-text"
                >
                  <Icon
                    size={14}
                    aria-hidden="true"
                    className="link-arrow shrink-0 text-ink-dim transition-colors group-hover:text-signal-text"
                  />
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ⑦ Footer — clipped italic wordmark as the visual climax. */}
      <footer className="rule-section band--recess relative overflow-hidden pt-10 pb-6">
        <span aria-hidden="true" className="band-index">
          07
        </span>
        <div className={`${HANG} flex flex-wrap items-center justify-between gap-x-6 gap-y-3`}>
          <p className="field-label flex items-center gap-2.5">
            <BrandLogo size={20} className="border border-rule" />
            {interpolate(t.footer.built, { id: t.form.id })}
          </p>
          <a
            href="#top"
            className="group inline-flex min-h-11 items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.10em] text-ink-muted uppercase transition-colors hover:text-ink"
          >
            {t.footer.backToTop}
            <ArrowUp
              size={13}
              aria-hidden="true"
              className="link-arrow--up-right transition-transform duration-150 group-hover:-translate-y-0.5"
            />
          </a>
        </div>
        <p aria-hidden="true" className="wordmark mt-10 overflow-clip px-4 select-none">
          {subjectName}
        </p>
      </footer>
    </div>
  );
}
