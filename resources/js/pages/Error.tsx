import { Head, Link } from "@inertiajs/react";
import { SiteShell } from "#/layouts/SiteShell";
import { interpolate } from "#/lib/i18n";
import { useI18n, useLocalePath } from "#/lib/i18n/context";

/**
 * Operative recovery: top-aligned on the same spine as every other surface,
 * inside the static header. The status code is the headline reading; the two
 * links lead back to the portfolio and to the live host.
 */
export default function Error({ status }: { status?: number }) {
  const { t } = useI18n();
  const localePath = useLocalePath();
  const code = status ?? 404;

  return (
    <>
      <Head title={`${code} — Signal Room`} />
      <SiteShell>
        <section className="rule-section flex flex-col gap-8 pt-8 pb-12 md:flex-row md:gap-12">
          <img
            src="/brand/not-found-crt.png"
            width={288}
            height={216}
            alt={interpolate(t.error.artAlt, { code })}
            className="pixel-art select-none"
          />
          <div className="flex min-w-0 flex-1 flex-col items-start gap-6 border-l-2 border-fail pl-6">
            <h1 className="poster text-fail">{code}</h1>
            <p className="prose">{t.error.detail}</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href={localePath("/")}
                className="control rounded-full border border-rule-strong px-5 font-mono text-[11px] font-semibold tracking-[0.10em] text-ink uppercase"
              >
                {t.error.returnTo}
              </Link>
              <Link
                href={localePath("/dashboard")}
                className="control rounded-full border border-rule-strong px-5 font-mono text-[11px] font-semibold tracking-[0.10em] text-pass uppercase"
              >
                {t.error.inspect}
              </Link>
            </div>
          </div>
        </section>
      </SiteShell>
    </>
  );
}
