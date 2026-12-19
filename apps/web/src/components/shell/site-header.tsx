import { useQuery } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { ArrowUpRight, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import { BrandLogo } from "#/components/ui/brand-logo";
import { Lamp } from "#/components/ui/form-primitives";
import { countDegraded } from "#/lib/dashboard/format";
import { sheetVerdict } from "#/lib/dashboard/verdict";
import { useI18n, useLocalePath } from "#/lib/i18n/context";
import { gsap, MOTION_QUERY, ScrollTrigger, useGSAP } from "#/lib/motion";
import { orpc } from "#/libs/orpc/client";

const POLL_INTERVAL_MS = 15000;

const TONE_CLASS = {
  pass: "text-pass",
  pending: "text-pending",
  fail: "text-fail",
  none: "text-ink-faint",
} as const;

/**
 * The console's top bar.
 *
 * Every screen shares the same head: the form number, the nav, the lamp, the
 * clock. The lamp reports the same verdict the hero and the dashboard read, so
 * the three can never disagree. The bar slides out of the way on scroll down
 * and returns on scroll up (GSAP, motion-permitted only); with reduced motion
 * it simply stays put.
 */
export function SiteHeader() {
  const { t, locale } = useI18n();
  const localePath = useLocalePath();
  const { pathname } = useLocation();
  const { theme, setTheme } = useTheme();
  const [time, setTime] = useState("");
  const headerRef = useRef<HTMLElement>(null);

  const otherLocale = locale === "id" ? "en" : "id";
  const subpath = pathname.replace(/^\/(id|en)(?=\/|$)/, "") || "";
  const switchHref = `/${otherLocale}${subpath}`;

  // Same query key as the hero and the ledger: one interval costs one request
  // rather than two independent pollers.
  const { data, isError } = useQuery({
    ...orpc.dashboard.getOverview.queryOptions(),
    refetchInterval: POLL_INTERVAL_MS,
  });

  const total = data?.services.length ?? 0;
  const degraded = countDegraded(data?.services ?? []);

  useEffect(() => {
    const tick = () =>
      setTime(
        new Date().toLocaleTimeString(locale === "id" ? "id-ID" : "en-GB", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
    tick();
    const id = setInterval(tick, 10000);
    return () => clearInterval(id);
  }, [locale]);

  // An unreachable API is not an idle system: without this the bar would read
  // "0 units" and a total outage would look like a quiet host.
  const verdict = sheetVerdict(
    {
      error: isError,
      services: total,
      degraded,
      load: [data?.node.cpu, data?.node.ram, data?.node.disk],
    },
    t.status,
  );

  useGSAP(
    () => {
      const el = headerRef.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_QUERY, () => {
        const hide = gsap.to(el, {
          yPercent: -115,
          duration: 0.35,
          ease: "power2.out",
          paused: true,
        });
        const trigger = ScrollTrigger.create({
          start: 0,
          end: "max",
          onUpdate: (self) => {
            if (self.scroll() < 72) {
              hide.reverse();
              return;
            }
            if (self.direction === 1) hide.play();
            else hide.reverse();
          },
        });
        return () => {
          trigger.kill();
          hide.kill();
        };
      });
    },
    { scope: headerRef },
  );

  const navLink =
    "rounded-full px-3 py-1.5 text-[13px] text-ink-soft transition-colors hover:bg-paper-raised hover:text-ink";

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50 border-b border-rule bg-paper"
    >
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-8">
        <a
          href={localePath("/")}
          className="flex items-center gap-3 no-underline"
        >
          <BrandLogo size={36} className="border border-rule" />
          <span className="flex flex-col leading-tight">
            <span className="font-mono text-[11px] font-bold tracking-[0.12em] text-ink">
              {t.form.id}
            </span>
            <span className="hidden text-[11px] text-ink-faint sm:block">
              {t.form.kind}
            </span>
          </span>
        </a>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          <a href="#work" className={navLink}>
            {t.nav.work}
          </a>
          <a href="#profile" className={navLink}>
            {t.nav.profile}
          </a>
          <a href="#access" className={navLink}>
            {t.nav.access}
          </a>
          <a
            href={localePath("/dashboard")}
            className="group ml-1 inline-flex items-center gap-1.5 rounded-full border border-rule px-3 py-1.5 text-[13px] text-ink transition-colors hover:border-ink"
          >
            {t.nav.dashboard}
            <ArrowUpRight
              size={13}
              aria-hidden="true"
              className="text-ink-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink"
            />
          </a>
        </nav>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <span className="hidden items-center gap-2 rounded-full border border-rule px-3 py-1.5 sm:flex">
            <Lamp tone={verdict.tone} />
            <span
              className={`reading text-[10px] font-bold tracking-[0.08em] uppercase ${TONE_CLASS[verdict.tone]}`}
            >
              {verdict.text}
            </span>
          </span>
          <span className="reading hidden text-[11px] text-ink-faint tabular-nums sm:inline">
            {time}
          </span>
          <a
            href={switchHref}
            hrefLang={otherLocale}
            aria-label={t.nav.switchLocale}
            title={t.nav.switchLocale}
            className="inline-flex h-9 items-center rounded-full border border-rule px-2.5 font-mono text-[10px] font-bold tracking-[0.1em] text-ink uppercase transition-colors hover:border-ink hover:bg-paper-raised"
          >
            {otherLocale}
          </a>
          <button
            type="button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label="Toggle theme"
            className="grid size-9 cursor-pointer place-items-center rounded-full border border-rule text-ink transition-colors hover:border-ink hover:bg-paper-raised"
          >
            <Sun className="hidden dark:block" size={14} />
            <Moon className="block dark:hidden" size={14} />
          </button>
        </div>
      </div>
    </header>
  );
}
