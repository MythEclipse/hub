import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  localeFromPath,
  resolveLocale,
  resolvePageKind,
  resolvePublicOrigin,
  withLocaleHead,
} from "./locale-head.ts";

const indexHtml = readFileSync(
  new URL("../../../../web/index.html", import.meta.url),
  "utf8",
);

describe("localeFromPath", () => {
  it("extracts supported locale prefixes", () => {
    assert.equal(localeFromPath("/id"), "id");
    assert.equal(localeFromPath("/en/dashboard"), "en");
    assert.equal(localeFromPath("/fr/dashboard"), null);
    assert.equal(localeFromPath("/"), null);
  });
});

describe("resolvePageKind", () => {
  it("distinguishes dashboard from portfolio routes", () => {
    assert.equal(resolvePageKind("/"), "portfolio");
    assert.equal(resolvePageKind("/id"), "portfolio");
    assert.equal(resolvePageKind("/en"), "portfolio");
    assert.equal(resolvePageKind("/id/dashboard"), "dashboard");
    assert.equal(resolvePageKind("/en/dashboard"), "dashboard");
    assert.equal(resolvePageKind("/dashboard"), "dashboard");
  });
});

describe("resolvePublicOrigin", () => {
  it("uses forwarded proto and host from Caddy when valid", () => {
    const url = new URL("http://127.0.0.1:4003/en/dashboard");
    const headers = new Headers({
      "x-forwarded-proto": "https",
      "x-forwarded-host": "asepharyana.my.id",
    });
    assert.equal(
      resolvePublicOrigin(url, headers),
      "https://asepharyana.my.id",
    );
  });

  it("falls back to request origin if forwarded headers are missing or invalid", () => {
    const url = new URL("http://localhost:4003/id");
    assert.equal(
      resolvePublicOrigin(url, new Headers()),
      "http://localhost:4003",
    );
    assert.equal(
      resolvePublicOrigin(
        url,
        new Headers({
          "x-forwarded-proto": "javascript",
          "x-forwarded-host": 'evil.com"><script>',
        }),
      ),
      "http://localhost:4003",
    );
  });
});

describe("resolveLocale", () => {
  it("prefers explicit path prefix over Accept-Language", () => {
    assert.equal(resolveLocale("/en", "id-ID,id;q=0.9"), "en");
    assert.equal(resolveLocale("/id/dashboard", "en-US,en;q=0.9"), "id");
  });

  it("reads Accept-Language quality weights when no prefix exists", () => {
    assert.equal(resolveLocale("/", "en-US,en;q=0.9,id;q=0.5"), "en");
    assert.equal(resolveLocale("/", "id-ID,id;q=0.8,en;q=0.4"), "id");
    assert.equal(resolveLocale("/", null), "id");
  });
});

describe("withLocaleHead", () => {
  it("rewrites lang, canonical, hreflang, OG, Twitter, and JSON-LD without duplicating tags", () => {
    const out = withLocaleHead(
      indexHtml,
      "en",
      "https://asepharyana.my.id",
      "/en",
    );

    assert.match(out, /<html[^>]*\slang="en"/);
    assert.equal((out.match(/rel="canonical"/g) ?? []).length, 1);
    assert.equal((out.match(/hreflang="id"/g) ?? []).length, 1);
    assert.equal((out.match(/hreflang="en"/g) ?? []).length, 1);
    assert.equal((out.match(/hreflang="x-default"/g) ?? []).length, 1);
    assert.equal((out.match(/property="og:image"/g) ?? []).length, 1);
    assert.equal((out.match(/name="twitter:image"/g) ?? []).length, 1);
    assert.equal((out.match(/type="application\/ld\+json"/g) ?? []).length, 1);

    assert.match(out, /href="https:\/\/asepharyana\.my\.id\/en"/);
    assert.match(
      out,
      /content="https:\/\/asepharyana\.my\.id\/og\/og-en\.png"/,
    );

    const ldMatch = out.match(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
    );
    assert.ok(ldMatch?.[1], "JSON-LD script must exist");
    const parsed = JSON.parse(ldMatch[1]) as {
      "@context": string;
      "@graph": Array<{ "@type": string }>;
    };
    assert.equal(parsed["@context"], "https://schema.org");
    assert.ok(parsed["@graph"].some((n) => n["@type"] === "Person"));
    assert.ok(parsed["@graph"].some((n) => n["@type"] === "ProfilePage"));
  });

  it("uses dashboard metadata and pixelated dashboard OG image on /id/dashboard", () => {
    const out = withLocaleHead(
      indexHtml,
      "id",
      "https://asepharyana.my.id",
      "/id/dashboard",
    );

    assert.match(out, /<title>Infrastruktur Langsung — Signal Room<\/title>/);
    assert.match(out, /href="https:\/\/asepharyana\.my\.id\/id\/dashboard"/);
    assert.match(
      out,
      /content="https:\/\/asepharyana\.my\.id\/og\/og-dashboard-id\.png"/,
    );
  });
});
