import { Head } from "@inertiajs/react";
import { SiteShell } from "#/layouts/SiteShell";
import { InspectionSheet } from "#/components/dashboard/inspection-sheet";
import { useI18n } from "#/lib/i18n/context";
import { useDocumentSeo } from "#/lib/seo";

export default function Dashboard() {
  const { locale, t } = useI18n();
  useDocumentSeo({
    locale,
    title: t.meta.dashboardTitle,
    description: t.meta.dashboardDescription,
  });
  return (
    <>
      <Head title={t.meta.dashboardTitle} />
      <SiteShell>
        <InspectionSheet />
      </SiteShell>
    </>
  );
}
