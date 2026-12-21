export const LOCALES = ["id", "en"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "id";

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/**
 * The full copy surface, in one shape.
 *
 * Every field is required, so adding a string to one locale and forgetting the
 * other is a type error rather than an `undefined` that renders as blank space
 * in half the product. Contact values live here rather than in components:
 * they are content, they are translated (the label anyway), and they must
 * change in exactly one place.
 */
export interface Messages {
  meta: {
    title: string;
    description: string;
    dashboardTitle: string;
    dashboardDescription: string;
  };
  hero: {
    statement: string;
    scroll: string;
  };
  nav: {
    work: string;
    profile: string;
    access: string;
    dashboard: string;
    switchLocale: string;
  };
  /** The background ticker strip — one short word per item. */
  ticker: readonly string[];
  form: {
    id: string;
    kind: string;
    revision: string;
    cycle: string;
    verifiedStamp: string;
    ledger: string;
    ledgerNote: string;
  };
  subject: {
    label: string;
    role: string;
    degree: string;
    degreeNote: string;
    countersign: string;
    overall: string;
    summary: string;
  };
  actions: {
    seeRunning: string;
    email: string;
    linkedin: string;
    github: string;
    dashboard: string;
    live: string;
    source: string;
    emailAddress: string;
    linkedinUrl: string;
    /** Copies the router key or the example request to the clipboard. */
    copy: string;
    copied: string;
  };
  status: {
    live: string;
    source: string;
    always: string;
    pass: string;
    fail: string;
    pending: string;
    noData: string;
    running: string;
    /** A job a timer will start again; it rests inactive between runs. */
    scheduled: string;
    /** A `Type=oneshot` job that finished with nothing left to run it. */
    completed: string;
    degraded: string;
    down: string;
    unknown: string;
    unreachable: string;
    allOperational: string;
    noServices: string;
    aboveThreshold: string;
    unitSuffix: string;
    servicesRunning: string;
  };
  about: {
    heading: string;
    headline: string;
    p1: string;
    p2: string;
    p3: string;
  };
  ledger: {
    count: string;
    heading: string;
    whatItDoes: string;
    whatItDoesHint: string;
    whatItDoesClose: string;
    details: string;
    maintained: string;
  };
  dashboard: {
    title: string;
    note: string;
    cpu: string;
    ofCores: string;
    ram: string;
    disk: string;
    services: string;
    tokSpeed: string;
    returnTo: string;
    /** The ROUTER block's own labels, now that it is probed, not scraped. */
    routerReachable: string;
    routerUnreachable: string;
    routerModel: string;
    routerLatency: string;
    routerChecked: string;
  };
  /**
   * The credentials block on the portfolio. The prose here states the terms of
   * use, because a published key with no stated limits is an invitation to
   * abuse it and a surprise when it is revoked.
   */
  access: {
    heading: string;
    note: string;
    baseUrl: string;
    model: string;
    apiKey: string;
    example: string;
    freeNote: string;
  };
  footer: { built: string; heading: string; backToTop: string };
}
