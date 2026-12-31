import { ArrowUpRight } from "lucide-react";
import { CheckMark, FieldLabel, RuleRow } from "#/components/ui/form-primitives";
import { useI18n } from "#/lib/i18n/context";
import { type Project } from "#/lib/projects";

const HANG = "ml-[calc(var(--spine-x)-clamp(20px,4vw,56px))] min-w-0 pl-6 sm:pl-8";

/**
 * One claim in the ledger: a full-measure ruled row hanging on the spine.
 *
 * The 2px ink rail and the leading stack word identify the project — no
 * decorative tag colours. Links use their target to distinguish source from
 * live, so the label never depends on an English string in the data.
 */
export function ClaimRow({ index, project }: { index: number; project: Project }) {
  const { t, locale } = useI18n();

  return (
    <RuleRow as="li" className="rule-section">
      <div className={`${HANG} border-l-2 border-ink py-6 sm:py-8`}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="reading text-[11px] font-semibold text-ink-dim">
              {String(index + 1).padStart(2, "0")}
            </span>
            <FieldLabel>{project.stack[0]}</FieldLabel>
          </div>

          <div className="flex flex-wrap items-center gap-x-4">
            {project.links.map((link) => {
              const isSource = link.href.startsWith("https://github.com/");
              return (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 font-mono text-[11px] font-semibold tracking-[0.10em] text-pass uppercase"
                >
                  <CheckMark state="pass" label={isSource ? t.status.source : t.status.live} />
                  <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              );
            })}
          </div>
        </div>

        <h3 className="mt-3 text-h3 font-semibold text-ink">{project.name}</h3>
        <p className="mt-2 max-w-[68ch] text-[15px] leading-[1.6] text-ink">
          {project.tagline[locale]}
        </p>
        <p className="mt-2 max-w-[68ch] text-[13px] leading-[1.6] text-ink-muted">
          {project.summary[locale]}
        </p>

        <details className="mt-3">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-mono text-[11px] font-semibold tracking-[0.10em] text-ink uppercase underline decoration-rule-strong underline-offset-4">
            {t.ledger.details}
          </summary>
          <ul className="flex max-w-[68ch] flex-col gap-2 pb-4">
            {project.highlights[locale].map((highlight) => (
              <li key={highlight} className="flex gap-2.5 text-[13px] leading-[1.6] text-ink-muted">
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 bg-ink" />
                {highlight}
              </li>
            ))}
          </ul>
        </details>

        <p className="mt-1 font-mono text-[11px] leading-[1.6] text-ink-dim">
          {project.stack.join(" · ")}
        </p>
        {project.context && (
          <p className="mt-2 text-[11px] leading-[1.6] text-ink-dim">{project.context[locale]}</p>
        )}
      </div>
    </RuleRow>
  );
}
