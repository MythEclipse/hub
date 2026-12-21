import type { ReactNode } from "react";
import { SiteHeader } from "#/components/shell/site-header";

export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      {children}
    </>
  );
}
