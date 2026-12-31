import type { ReactNode } from "react";
import { SiteHeader } from "#/components/shell/site-header";
import { Spine } from "#/components/ui/form-primitives";
import { useI18n } from "#/lib/i18n/context";

export function SiteShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();

  return (
    <>
      <a href="#main" className="skip-link">
        {t.nav.skip}
      </a>
      <SiteHeader />
      <main id="main" className="flex flex-1 flex-col">
        <Spine className="flex flex-1 flex-col">{children}</Spine>
      </main>
    </>
  );
}
