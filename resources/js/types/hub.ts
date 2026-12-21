/** Dashboard read model shared with the server's Inertia props. */

export interface Service {
  name: string;
  state: string;
  kind: "running" | "oneshot";
  result: string;
  schedule: { lastRun: number; nextRun: number | null } | null;
  hasWeb: boolean;
  hosts: readonly string[];
}

export interface Capacity {
  used: number | null;
  total: number | null;
}

export interface NodeResources {
  cpu: number | null;
  ram: number | null;
  disk: number | null;
  cpuCores: number | null;
  ramBytes: Capacity;
  diskBytes: Capacity;
}

export interface LlmMetrics {
  reachable: boolean | null;
  model: string | null;
  latencyMs: number | null;
  tokSpeed: number | null;
  checkedAt: number | null;
}

export interface DashboardLink {
  url: string;
  label: string;
}

export interface PublicAccess {
  baseUrl: string;
  model: string;
  apiKey: string;
  curl: string;
}

export interface DashboardOverview {
  services: Service[];
  node: NodeResources;
  links: DashboardLink[];
  llm: LlmMetrics;
  access: PublicAccess | null;
}
