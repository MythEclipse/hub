import { createFileRoute } from "@tanstack/react-router";
import { PortfolioSheet } from "#/components/portfolio/portfolio-sheet";
import { useI18n } from "#/lib/i18n/context";
import { useDocumentSeo } from "#/lib/seo";

export const Route = createFileRoute("/$locale/")({
  component: PortfolioRoute,
});

function PortfolioRoute() {
  const { locale, t } = useI18n();
  useDocumentSeo({
    locale,
    title: t.meta.title,
    description: t.meta.description,
  });
  return <PortfolioSheet />;
}
