import { Link, usePage } from "@inertiajs/react";
import { ArrowUpRight, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import { BrandLogo } from "#/components/ui/brand-logo";
import { Lamp } from "#/components/ui/form-primitives";
import { countDegraded, TONE_TEXT } from "#/lib/dashboard/format";
import { sheetVerdict } from "#/lib/dashboard/verdict";
import { formatClock } from "#/lib/i18n/clock";
import { useI18n, useLocalePath } from "#/lib/i18n/context";
import { cn } from "#/lib/cn";
import { gsap, MOTION_QUERY, ScrollTrigger, useGSAP } from "#/lib/motion";
import { useOverview } from "#/lib/overview-context";

/**
 * The console's top bar.
 *
 * Every screen shares the same head: the form number, the nav, the live lamp
 * and its verdict word, the clock, the locale switch and the theme toggle. The
 * lamp reports the same verdict the hero and the dashboard read, so the three
 * can never disagree. GSAP slides the bar out of the way on scroll down and
 * returns it on scroll up; with reduced motion it simply stays put.
 */
export function SiteHeader() {
  const { t, locale } = useI18n();
  const localePath = useLocalePath();
  const { url } = usePage();
  const pathname = url.split("?")[0];
  const { resolvedTheme, setTheme } = useTheme();
  const [time, setTime] = useState(() => formatClock());
  const headerRef = useRef<HTMLElement>(null);

  const otherLocale = locale === "id" ? "en" : "id";
  const subpath = pathname.replace(/^\/(id|en)(?=\/|$)/, "") || "";
  const switchHref = `/${otherLocale}${subpath}`;
  const onPortfolio = subpath === "";

  // Same query key as the hero and the ledger: one interval costs one request
  // rather than two independent pollers.
  const { data, isError } = useOverview();

  const total = data?.services.length ?? 0;
  const degraded = countDegraded(data?.services ?? []);

  useEffect(() => {
    const tick = () => setTime(formatClock());
    tick();
    const id = setInterval(tick, 10000);
    return () => clearInterval(id);
  }, []);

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
      return () => mm.revert();
    },
    { scope: headerRef },
  );

  return (
    <header ref={headerRef} className="sticky top-0 z-50 border-b-2 border-rule bg-ground">
      <div className="mx-auto flex min-h-16 max-w-[1320px] flex-wrap items-center justify-between gap-x-4 px-5 sm:px-8 md:h-16 md:flex-nowrap">
        <Link
          href={localePath("/")}
          aria-current={onPortfolio ? "page" : undefined}
          className="group inline-flex min-h-11 items-center gap-3 no-underline transition-colors hover:text-ink"
        >
          <BrandLogo
            size={36}
            className="border border-rule transition-transform duration-150 group-hover:scale-105"
          />
          <span className="flex flex-col leading-tight">
            <span className="font-mono text-[11px] font-semibold tracking-[0.10em] text-ink">
              {t.form.id}
            </span>
            <span className="hidden text-[11px] text-ink-dim sm:block">{t.form.kind}</span>
          </span>
        </Link>

        <nav
          aria-label={t.nav.primary}
          className="order-3 flex w-full items-center gap-1 overflow-x-auto border-t border-rule-soft py-0.5 md:order-none md:w-auto md:gap-2 md:border-t-0 md:py-0"
        >
          {onPortfolio ? (
            <>
              <a href="#work" className="nav-link px-2 whitespace-nowrap text-ink-muted">
                {t.nav.work}
              </a>
              <a href="#profile" className="nav-link px-2 whitespace-nowrap text-ink-muted">
                {t.nav.profile}
              </a>
              <a href="#access" className="nav-link px-2 whitespace-nowrap text-ink-muted">
                {t.nav.access}
              </a>
            </>
          ) : (
            <Link href={localePath("/")} className="nav-link px-2 whitespace-nowrap text-ink-muted">
              {t.dashboard.returnTo}
            </Link>
          )}
          <Link
            href={localePath("/dashboard")}
            aria-current={onPortfolio ? undefined : "page"}
            className="group nav-link gap-1.5 px-2 whitespace-nowrap text-ink-muted"
          >
            {t.nav.dashboard}
            <ArrowUpRight
              size={13}
              aria-hidden="true"
              className="link-arrow--up-right shrink-0 text-ink-dim"
            />
          </Link>
        </nav>

        <div className="order-2 flex items-center gap-2 sm:gap-3 md:order-none">
          <span className="inline-flex items-center gap-2">
            <Lamp tone={verdict.tone} live />
            <span
              className={cn(
                "reading hidden text-[11px] font-semibold tracking-[0.10em] uppercase sm:inline",
                TONE_TEXT[verdict.tone],
              )}
            >
              {verdict.text}
            </span>
          </span>
          <span className="reading hidden text-[11px] text-ink-dim tabular-nums sm:inline">
            {time}
          </span>
          <Link
            href={switchHref}
            hrefLang={otherLocale}
            aria-label={t.nav.switchLocale}
            title={t.nav.switchLocale}
            className="control rounded-full border border-rule px-3 font-mono text-[11px] font-semibold tracking-[0.10em] uppercase"
          >
            <span className={locale === "id" ? "text-ink" : "text-ink-dim"}>ID</span>
            <span aria-hidden="true" className="mx-1 text-ink-dim">
              /
            </span>
            <span className={locale === "en" ? "text-ink" : "text-ink-dim"}>EN</span>
          </Link>
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            aria-label={t.actions.toggleTheme}
            className="control size-11 cursor-pointer rounded-full border border-rule text-ink"
          >
            <Sun className="hidden dark:block" size={16} aria-hidden="true" />
            <Moon className="block dark:hidden" size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
