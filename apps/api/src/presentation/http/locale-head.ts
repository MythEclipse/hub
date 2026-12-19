/**
 * Locale- and route-aware `<head>` for the SPA document.
 *
 * The SPA is one static `index.html` served for every path, so a static
 * `<html lang="id">` or single Open Graph card would be wrong for `/en` or
 * `/dashboard` requests — browsers, screen readers, search engines and link
 * unfurlers would all see stale metadata. The server sees the real path,
 * `Accept-Language`, and proxy headers here, so all of it is normalized in
 * this one pure function.
 *
 * Kept with no Hono dependency so it can be unit tested against the real
 * `apps/web/index.html` document.
 */

const LOCALES = ["id", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export type PageKind = "portfolio" | "dashboard";

const DEFAULT_LOCALE: Locale = "id";
const SITE_NAME = "Asep Haryana Saputra — Signal Room";

interface SeoCopy {
  title: string;
  description: string;
  imageAlt: string;
  ogLocale: string;
  ogLocaleAlt: string;
}

const SEO_COPY: Record<PageKind, Record<Locale, SeoCopy>> = {
  portfolio: {
    id: {
      title: "Asep Haryana Saputra — Signal Room",
      description:
        "Engineer backend dan infrastruktur. Portofolio yang didukung telemetri host langsung, dan setiap klaimnya bisa dicek.",
      imageAlt:
        "Asep Haryana Saputra — Signal Room (portofolio infrastruktur langsung bergaya pixel 16-bit)",
      ogLocale: "id_ID",
      ogLocaleAlt: "en_US",
    },
    en: {
      title: "Asep Haryana Saputra — Signal Room",
      description:
        "Backend and infrastructure engineer. A portfolio backed by live host telemetry, where every claim is checkable.",
      imageAlt:
        "Asep Haryana Saputra — Signal Room (16-bit pixelated live infrastructure portfolio)",
      ogLocale: "en_US",
      ogLocaleAlt: "id_ID",
    },
  },
  dashboard: {
    id: {
      title: "Infrastruktur Langsung — Signal Room",
      description:
        "Monitor systemd, Prometheus, dan router LLM secara langsung dari host1760805970.",
      imageAlt:
        "Dasbor Infrastruktur Langsung — Signal Room (telemetri host1760805970 bergaya pixel 16-bit)",
      ogLocale: "id_ID",
      ogLocaleAlt: "en_US",
    },
    en: {
      title: "Live Infrastructure — Signal Room",
      description:
        "Real-time systemd, Prometheus, and LLM router monitor served directly from host1760805970.",
      imageAlt:
        "Live Infrastructure Dashboard — Signal Room (16-bit pixelated host1760805970 telemetry)",
      ogLocale: "en_US",
      ogLocaleAlt: "id_ID",
    },
  },
};

function escapeAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/** Reads the `/{locale}` prefix, if the path carries one. */
export function localeFromPath(pathname: string): Locale | null {
  const first = pathname.split("/").filter(Boolean)[0];
  return (LOCALES as readonly string[]).includes(first ?? "")
    ? (first as Locale)
    : null;
}

/** Detects whether a request targets the live dashboard or the portfolio. */
export function resolvePageKind(pathname: string): PageKind {
  const segments = pathname.split("/").filter(Boolean);
  const sub = localeFromPath(pathname) ? segments[1] : segments[0];
  return sub === "dashboard" ? "dashboard" : "portfolio";
}

/**
 * Resolves the public origin behind a reverse proxy (Caddy).
 *
 * Only accepts `http`/`https` schemes and a single sanitized host token so
 * spoofed header values cannot inject HTML or malformed URLs.
 */
export function resolvePublicOrigin(
  url: URL,
  headers: { get(name: string): string | null },
): string {
  const rawProto = headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const proto =
    rawProto === "http" || rawProto === "https"
      ? rawProto
      : url.protocol.replace(":", "");

  const rawHost = headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const safeHost =
    rawHost && /^[A-Za-z0-9.:[\]-]+$/.test(rawHost) ? rawHost : url.host;

  return `${proto}://${safeHost}`;
}

/**
 * Picks the locale for a document request.
 *
 * An explicit path prefix always wins over the header: someone who followed a
 * link to `/en` must not be redirected to Indonesian because their browser
 * happens to be set to it.
 */
export function resolveLocale(
  pathname: string,
  acceptLanguage: string | null,
): Locale {
  const fromPath = localeFromPath(pathname);
  if (fromPath) return fromPath;

  if (acceptLanguage) {
    const ranked = acceptLanguage
      .split(",")
      .map((part) => {
        const [tag, ...params] = part.trim().split(";");
        const q = params
          .map((p) => p.trim())
          .find((p) => p.startsWith("q="))
          ?.slice(2);
        return { base: tag.toLowerCase().split("-")[0], q: q ? Number(q) : 1 };
      })
      .filter((e) => Number.isFinite(e.q))
      .sort((a, b) => b.q - a.q);

    for (const { base } of ranked) {
      if ((LOCALES as readonly string[]).includes(base)) return base as Locale;
    }
  }

  return DEFAULT_LOCALE;
}

/**
 * Rewrites the document head for the resolved locale and route.
 *
 * Sets `lang`, updates `<title>` and `<meta name="description">`, and replaces
 * any existing `canonical`, `hreflang`, Open Graph, Twitter Card, and JSON-LD
 * tags so rebuilt documents never accumulate duplicates.
 */
export function withLocaleHead(
  html: string,
  locale: Locale,
  origin = "",
  pathname = "",
): string {
  const pageKind = resolvePageKind(pathname);
  const subpath = pageKind === "dashboard" ? "/dashboard" : "";
  const canonicalUrl = `${origin}/${locale}${subpath}`;
  const ogImagePath =
    pageKind === "dashboard"
      ? `/og/og-dashboard-${locale}.png`
      : `/og/og-${locale}.png`;
  const ogImageUrl = `${origin}${ogImagePath}`;
  const copy = SEO_COPY[pageKind][locale];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${origin}/#person`,
        name: "Asep Haryana Saputra",
        url: origin || "/",
        jobTitle: "Backend & Infrastructure Engineer",
        image: `${origin}/brand/logo-mark.png`,
        sameAs: [
          "https://github.com/MythEclipse",
          "https://www.linkedin.com/in/mytheclipse/",
        ],
        knowsAbout: [
          "Rust",
          "TypeScript",
          "Node.js",
          "Hono",
          "PostgreSQL",
          "Systemd",
          "Linux Infrastructure",
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        url: origin || "/",
        name: SITE_NAME,
        publisher: { "@id": `${origin}/#person` },
      },
      {
        "@type": pageKind === "dashboard" ? "WebPage" : "ProfilePage",
        "@id": `${canonicalUrl}#page`,
        url: canonicalUrl,
        name: copy.title,
        description: copy.description,
        inLanguage: locale,
        mainEntity: { "@id": `${origin}/#person` },
        isPartOf: { "@id": `${origin}/#website` },
      },
    ],
  };

  const safeJsonLd = JSON.stringify(jsonLd).replaceAll("<", "\\u003c");

  const tags = [
    `<link rel="canonical" href="${escapeAttr(canonicalUrl)}" />`,
    ...LOCALES.map(
      (l) =>
        `<link rel="alternate" hreflang="${l}" href="${escapeAttr(`${origin}/${l}${subpath}`)}" />`,
    ),
    `<link rel="alternate" hreflang="x-default" href="${escapeAttr(`${origin}/id${subpath}`)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeAttr(SITE_NAME)}" />`,
    `<meta property="og:title" content="${escapeAttr(copy.title)}" />`,
    `<meta property="og:description" content="${escapeAttr(copy.description)}" />`,
    `<meta property="og:url" content="${escapeAttr(canonicalUrl)}" />`,
    `<meta property="og:locale" content="${copy.ogLocale}" />`,
    `<meta property="og:locale:alternate" content="${copy.ogLocaleAlt}" />`,
    `<meta property="og:image" content="${escapeAttr(ogImageUrl)}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escapeAttr(copy.imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeAttr(copy.title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(copy.description)}" />`,
    `<meta name="twitter:image" content="${escapeAttr(ogImageUrl)}" />`,
    `<meta name="twitter:image:alt" content="${escapeAttr(copy.imageAlt)}" />`,
    `<script type="application/ld+json">${safeJsonLd}</script>`,
  ].join("");

  let out = html.replace(
    /<html([^>]*)\slang="[^"]*"([^>]*)>/,
    `<html$1 lang="${locale}"$2>`,
  );

  if (out === html && !/<html[^>]*\slang=/.test(html)) {
    out = html.replace(/<html/, `<html lang="${locale}"`);
  }

  // Strip existing dynamic SEO tags so re-running never duplicates them.
  out = out
    .replace(/<link[^>]*\brel="canonical"[^>]*\/?>\s*/gi, "")
    .replace(
      /<link[^>]*\brel="alternate"[^>]*\bhreflang="[^"]*"[^>]*\/?>\s*/gi,
      "",
    )
    .replace(/<meta[^>]*\bproperty="og:[^"]*"[^>]*\/?>\s*/gi, "")
    .replace(/<meta[^>]*\bname="twitter:[^"]*"[^>]*\/?>\s*/gi, "")
    .replace(
      /<script[^>]*\btype="application\/ld\+json"[^>]*>[\s\S]*?<\/script>\s*/gi,
      "",
    );

  // Replace <title> and <meta name="description"> with localized values.
  if (/<title>[\s\S]*?<\/title>/i.test(out)) {
    out = out.replace(
      /<title>[\s\S]*?<\/title>/i,
      `<title>${escapeAttr(copy.title)}</title>`,
    );
  }
  if (/<meta[^>]*\bname="description"[^>]*\/?>/i.test(out)) {
    out = out.replace(
      /<meta[^>]*\bname="description"[^>]*\/?>/i,
      `<meta name="description" content="${escapeAttr(copy.description)}" />`,
    );
  }

  if (/<head[^>]*>/.test(out)) {
    out = out.replace(/<head([^>]*)>/, `<head$1>${tags}`);
  }

  return out;
}
