import { useEffect } from "react";
import type { Locale } from "./i18n";

/**
 * Keeps client-side navigation in sync with the server-rendered SEO head.
 *
 * On first load Hono injects full localized `<head>` metadata; on subsequent
 * TanStack Router transitions this updates `<html lang>`, `document.title`,
 * and `<meta name="description">`.
 */
export function useDocumentSeo({
  locale,
  title,
  description,
}: {
  locale: Locale;
  title: string;
  description: string;
}) {
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = title;

    let meta = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]',
    );
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.appendChild(meta);
    }
    meta.content = description;
  }, [locale, title, description]);
}
