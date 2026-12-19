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
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-24 text-center">
      <span className="font-display text-[clamp(5rem,18vw,12rem)] leading-none italic">
        404
      </span>
      <p className="field-label">not found</p>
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
