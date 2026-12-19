import { createFileRoute } from "@tanstack/react-router";
import { InspectionSheet } from "#/components/dashboard/inspection-sheet";
import { useI18n } from "#/lib/i18n/context";
import { useDocumentSeo } from "#/lib/seo";

export const Route = createFileRoute("/$locale/dashboard")({
  component: DashboardRoute,
});

function DashboardRoute() {
  const { locale, t } = useI18n();
  useDocumentSeo({
    locale,
    title: t.meta.dashboardTitle,
    description: t.meta.dashboardDescription,
  });
  return <InspectionSheet />;
}
