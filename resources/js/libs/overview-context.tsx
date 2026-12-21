import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { DashboardOverview } from "#/types/hub";

interface OverviewState {
  data: DashboardOverview | undefined;
  isError: boolean;
  isPending: boolean;
}

const OverviewContext = createContext<OverviewState | null>(null);

const POLL_INTERVAL_MS = 15000;

/**
 * The single dashboard reading shared by the header, the hero and the ledger.
 * Seeded from the Inertia prop, then refreshed from the JSON endpoint on the
 * same cadence the old query used so every screen reports the same verdict.
 */
export function OverviewProvider({
  overview,
  children,
}: {
  overview: DashboardOverview | undefined;
  children: ReactNode;
}) {
  const [state, setState] = useState<OverviewState>({
    data: overview,
    isError: false,
    isPending: overview === undefined,
  });

  useEffect(() => {
    let cancelled = false;

    async function fetchOverview() {
      const response = await fetch("/api/overview", {
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`overview ${response.status}`);
      return (await response.json()) as DashboardOverview;
    }

    async function poll() {
      try {
        let data: DashboardOverview;
        try {
          data = await fetchOverview();
        } catch {
          // One retry, matching the old query client's retry: 1.
          await new Promise((resolve) => setTimeout(resolve, 500));
          data = await fetchOverview();
        }
        if (!cancelled) setState({ data, isError: false, isPending: false });
      } catch {
        if (!cancelled) {
          setState((prev) => ({ ...prev, isError: true, isPending: false }));
        }
      }
    }

    const id = setInterval(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return <OverviewContext value={state}>{children}</OverviewContext>;
}

export function useOverview(): OverviewState {
  const value = useContext(OverviewContext);
  if (!value) {
    throw new Error("useOverview must be used inside <OverviewProvider>");
  }
  return value;
}
