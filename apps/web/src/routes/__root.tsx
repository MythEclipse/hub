import type { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  Outlet,
  useRouteContext,
} from "@tanstack/react-router";
import { ThemeProvider } from "next-themes";

export interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootComponent,
  notFoundComponent: () => (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 py-24 text-center">
      <img
        src="/brand/not-found-crt.png"
        width={288}
        height={216}
        alt="404 — No Signal CRT monitor"
        className="pixel-art select-none"
      />
      <p className="field-label text-fail">no signal {"//"} not found</p>
      <a
        href="/"
        className="inline-flex items-center rounded-full border border-rule px-5 py-2 font-mono text-[10px] font-bold tracking-[0.14em] text-ink uppercase transition-colors hover:border-ink hover:bg-paper-raised"
      >
        return to signal room
      </a>
    </div>
  ),
});

function RootComponent() {
  const { queryClient } = useRouteContext({ from: Route.id });

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      disableTransitionOnChange
    >
      <QueryClientProvider client={queryClient}>
        <div className="flex min-h-full flex-col bg-paper text-ink">
          {/* The site header is locale-scoped copy, so it renders inside the
              $locale layout rather than here: this route sits above the
              I18nProvider and has no locale to read. */}
          <Outlet />
        </div>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
