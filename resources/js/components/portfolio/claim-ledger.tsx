import { ClaimRow } from "#/components/portfolio/project-panel";
import { FieldLabel } from "#/components/ui/form-primitives";
import { useI18n } from "#/lib/i18n/context";
import { projects } from "#/lib/projects";

const HANG = "ml-[calc(var(--spine-x)-clamp(20px,4vw,56px))] min-w-0 pl-6 sm:pl-8";

/**
 * The claim ledger: every project as a full-measure ruled row on the spine.
 *
 * No pinned horizontal track, no progress bar, no scroll choreography — one
 * vertical reading order where each row's 2px ink rail carries its identity.
 */
export function ClaimLedger() {
  const { t } = useI18n();

  return (
    <section id="work" className="rule-section pt-10 pb-6 sm:pt-12">
      <div className={HANG}>
        <FieldLabel>{t.form.ledger}</FieldLabel>
        <h2 className="mt-3 text-h2 font-semibold text-ink">{t.ledger.heading}</h2>
        <p className="mt-3 max-w-[58ch] text-[13px] leading-[1.6] text-ink-muted">
          {t.form.ledgerNote}
        </p>
      </div>

      <ol className="mt-8 flex flex-col">
        {projects.map((project, index) => (
          <ClaimRow key={project.name} index={index} project={project} />
        ))}
      </ol>
    </section>
  );
}
