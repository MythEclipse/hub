import { usePage } from "@inertiajs/react";
import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";
import { I18nProvider } from "#/lib/i18n/context";
import { OverviewProvider } from "#/libs/overview-context";
import type { DashboardOverview } from "#/types/hub";

interface RootProps {
  [key: string]: unknown;
  locale?: unknown;
  overview?: unknown;
}

/**
 * App-wide providers read the CURRENT Inertia page, not the initial one, so
 * switching /id <-> /en updates the i18n context without a full reload.
 */
export function RootLayout({ children }: { children: ReactNode }) {
  const { props } = usePage<RootProps>();
  const locale = props.locale === "en" ? "en" : "id";
  const overview = props.overview as DashboardOverview | undefined;

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      disableTransitionOnChange
    >
      <I18nProvider locale={locale}>
        <OverviewProvider overview={overview}>{children}</OverviewProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
