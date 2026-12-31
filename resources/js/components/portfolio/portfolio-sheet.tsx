import { Link } from "@inertiajs/react";
import { ArrowUp, ExternalLink, Mail } from "lucide-react";
import { AccessPanel } from "#/components/portfolio/access-panel";
import { ClaimLedger } from "#/components/portfolio/claim-ledger";
import { EvidenceRail } from "#/components/portfolio/hero-monitor";
import { BrandLogo } from "#/components/ui/brand-logo";
import { FieldLabel } from "#/components/ui/form-primitives";
import { interpolate } from "#/lib/i18n";
import { useI18n, useLocalePath } from "#/lib/i18n/context";
import { useOverview } from "#/lib/overview-context";
import { projects } from "#/lib/projects";

const HANG = "ml-[calc(var(--spine-x)-clamp(20px,4vw,56px))] min-w-0 pl-6 sm:pl-8";

/**
 * The Signal Room portfolio, in seven bands on one continuous vertical spine.
 *
 * The first screen answers the only two questions a recruiter has: is this
 * person real, and can I reach him. Everything below is checkable evidence —
 * the claim ledger, the published router access, the profile, and the contact
 * lines. No scroll choreography, no ticker, no second primary action.
 */
export function PortfolioSheet() {
  const { t } = useI18n();
  const localePath = useLocalePath();
  const { data } = useOverview();
  const subjectName = t.meta.title.split(" — ")[0] ?? t.meta.title;
  const firstName = subjectName.split(" ")[0] ?? subjectName;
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

  return (
    <div className="flex w-full flex-1 flex-col">
      {/* ② Evidence header — the whole first-screen answer, on the spine. */}
      <section id="top" className="pt-8 pb-4 sm:pt-12">
        <div className={HANG}>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <FieldLabel>{t.form.id}</FieldLabel>
            <FieldLabel>· {t.form.kind}</FieldLabel>
            <FieldLabel>· {t.form.revision}</FieldLabel>
          </p>

          <h1 className="mt-4 text-display text-ink">{subjectName}</h1>
          <p className="mt-4 max-w-[46ch] text-lead text-ink">{t.hero.statement}</p>
          <p className="mt-2 font-mono text-[11px] tracking-[0.06em] text-ink-dim">
            {t.subject.degree} — {t.subject.role}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a href={`mailto:${t.actions.emailAddress}`} className="cta rounded-full px-5">
              {ctaLabel}
              <Mail size={14} aria-hidden="true" className="ml-2" />
            </a>
            <Link
              href={localePath("/dashboard")}
              className="inline-flex min-h-11 items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.10em] text-pass uppercase underline decoration-rule-strong underline-offset-4"
            >
              {t.actions.seeRunning}
            </Link>
          </div>
        </div>

        <EvidenceRail />
      </section>

      {/* ③ Claim ledger — exact project count, full-measure ruled rows. */}
      <ClaimLedger />

      {/* ④ Open router access — credentials and a curl example. */}
      <AccessPanel access={data?.access ?? null} />

      {/* ⑤ Profile — three paragraphs in one 68ch column. */}
      <section id="profile" className="rule-section pt-10 pb-12 sm:pt-12 sm:pb-16">
        <div className={HANG}>
          <FieldLabel>{t.about.heading}</FieldLabel>
          <h2 className="mt-3 text-h2 font-semibold text-ink">{t.about.headline}</h2>
          <div className="mt-6 flex max-w-[68ch] flex-col gap-4 text-[15px] leading-[1.6] text-ink-muted">
            <p>{t.about.p1}</p>
            <p>{t.about.p2}</p>
            <p>{t.about.p3}</p>
          </div>
        </div>
      </section>

      {/* ⑥ Contact band — one headline, plain links with 44px hit areas. */}
      <section id="contact" className="rule-section pt-10 pb-10 sm:pt-12 sm:pb-12">
        <div className={HANG}>
          <FieldLabel>{t.subject.countersign}</FieldLabel>
          <h2 className="mt-3 text-h2 font-semibold text-ink">{t.footer.heading}</h2>
          <ul className="mt-5 flex flex-col">
            {contact.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <a
                  href={href}
                  {...(href.startsWith("mailto:")
                    ? {}
                    : { target: "_blank", rel: "noopener noreferrer" })}
                  className="inline-flex min-h-11 items-center gap-2.5 font-mono text-[13px] text-ink underline decoration-rule-strong underline-offset-4"
                >
                  <Icon size={14} aria-hidden="true" className="shrink-0 text-ink-dim" />
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ⑦ Compact footer — no oversized wordmark, no duplicate CTA. */}
      <footer className="rule-section py-6">
        <div className={`${HANG} flex flex-wrap items-center justify-between gap-x-6 gap-y-3`}>
          <p className="field-label flex items-center gap-2.5">
            <BrandLogo size={20} className="border border-rule" />
            {interpolate(t.footer.built, { id: t.form.id })}
          </p>
          <a
            href="#top"
            className="inline-flex min-h-11 items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.10em] text-ink-muted uppercase"
          >
            {t.footer.backToTop}
            <ArrowUp size={13} aria-hidden="true" />
          </a>
        </div>
      </footer>
    </div>
  );
}
