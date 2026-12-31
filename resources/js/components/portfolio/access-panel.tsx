import { Check, Copy } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { FieldLabel } from "#/components/ui/form-primitives";
import { useI18n } from "#/lib/i18n/context";
import type { PublicAccess } from "#/types/hub";

const HANG = "ml-[calc(var(--spine-x)-clamp(20px,4vw,56px))] min-w-0 pl-6 sm:pl-8";

/**
 * The router credentials, published on the portfolio.
 *
 * Rendered as a 2px top rule, three hairline field cells and a `<pre>` well in
 * `--recess` — no terminal window chrome. Full values wrap in every field so a
 * touch visitor can read them without hovering.
 */
export function AccessPanel({ access }: { access: PublicAccess | null }) {
  const { t } = useI18n();

  if (!access) return null;

  return (
    <section
      id="access"
      className="relative rule-section band--recess pt-10 pb-12 sm:pt-14 sm:pb-16"
    >
      <span aria-hidden="true" className="band-index">
        04
      </span>
      <div className={HANG}>
        <FieldLabel>{t.access.heading}</FieldLabel>
        <p className="mt-3 max-w-[68ch] text-[15px] leading-[1.6] text-ink-muted">
          {t.access.note}
        </p>

        <dl className="hairline-cells mt-6 grid-cols-1 sm:grid-cols-3">
          <Value label={t.access.baseUrl} value={access.baseUrl} />
          <Value label={t.access.model} value={access.model} />
          <Value label={t.access.apiKey} value={access.apiKey} />
        </dl>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t-2 border-rule pt-4">
          <FieldLabel>{t.access.example}</FieldLabel>
          <CopyButton text={access.curl} />
        </div>

        <pre className="mt-3 overflow-x-auto border border-rule bg-surface px-4 py-4 font-mono text-[11px] leading-[1.75] text-ink transition-colors duration-200 hover:border-rule-strong">
          <code>
            <span aria-hidden="true" className="text-signal-text select-none">
              ${" "}
            </span>
            {access.curl}
          </code>
        </pre>

        <p className="mt-4 max-w-[68ch] text-[11px] leading-[1.6] text-ink-dim">
          {t.access.freeNote.split(/`([^`]+)`/g).map((part, i) =>
            i % 2 === 1 ? (
              <code key={i} className="font-mono text-ink">
                {part}
              </code>
            ) : (
              part
            ),
          )}
        </p>
      </div>
    </section>
  );
}

/** A credential field shown in full — never truncated behind a hover `title`. */
function Value({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 bg-surface px-4 py-3">
      <dt className="field-label">{label}</dt>
      <dd className="reading select-all break-all text-[13px] text-ink">{value}</dd>
    </div>
  );
}

/**
 * Copy-to-clipboard with an announced confirmation that resets.
 *
 * `navigator.clipboard` is unavailable on insecure origins and can reject on a
 * denied permission, so the failure path is silent: the text is selectable
 * either way and a rejected promise must not surface as an unhandled rejection.
 */
function CopyButton({ text }: { text: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);

  const copy = useCallback(() => {
    navigator.clipboard
      ?.writeText(text)
      .then(() => setCopied(true))
      .catch(() => {});
  }, [text]);

  return (
    <button
      type="button"
      onClick={copy}
      className="control inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-rule-strong px-3 font-mono text-[11px] font-semibold tracking-[0.10em] text-ink uppercase"
    >
      {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
      <span role="status" aria-live="polite">
        {copied ? t.actions.copied : t.actions.copy}
      </span>
    </button>
  );
}
