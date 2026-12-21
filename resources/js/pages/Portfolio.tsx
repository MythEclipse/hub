import { Head } from "@inertiajs/react";
import { SiteShell } from "#/layouts/SiteShell";
import { PortfolioSheet } from "#/components/portfolio/portfolio-sheet";
import { useI18n } from "#/lib/i18n/context";
import { useDocumentSeo } from "#/lib/seo";

export default function Portfolio() {
  const { locale, t } = useI18n();
  useDocumentSeo({ locale, title: t.meta.title, description: t.meta.description });
  return (
    <>
      <Head title={t.meta.title} />
      <SiteShell>
        <PortfolioSheet />
      </SiteShell>
    </>
  );
}
