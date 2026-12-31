import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { globSync } from "node:fs";
import { describe, it } from "node:test";
import { en } from "./i18n/en.ts";
import { id } from "./i18n/id.ts";
import { DEFAULT_LOCALE, LOCALES } from "./i18n/index.ts";
import { projects } from "./projects.ts";

/**
 * The dictionaries are hand-edited prose that no type checker reads, and the
 * project catalogue already proved the failure mode: a project name leaked
 * into a sentence meant to be general, and stray non-Latin fragments appeared
 * in Indonesian copy. Both shipped to production unnoticed.
 *
 * These assertions cover the dictionary itself, which projects.i18n.test.ts
 * does not reach.
 */
const dictionaries = { en, id } as const;

const profileStrings = (m: typeof en): string[] => [
  m.about.p1,
  m.about.p2,
  m.about.p3,
];

describe("profile copy", () => {
  /**
   * The profile makes a general statement about how the work is done. Naming
   * a project there duplicates the catalogue entry and dates the copy the day
   * that entry is renamed — the sentence has to keep holding on its own.
   */
  it("keeps the profile free of project names", () => {
    for (const p of projects) {
      // A name like "GMW — Guild Moderation Watcher" appears as "GMW — ..."
      // in some titles; match the leading identifier so a rename is still
      // caught.
      const identifier = p.name.split(/[—\s]/)[0]?.trim();
      if (!identifier || identifier.length < 4) continue;
      for (const locale of LOCALES) {
        for (const s of profileStrings(dictionaries[locale])) {
          assert.ok(
            !s.includes(identifier),
            `the ${locale} profile names "${identifier}" — it belongs in the catalogue, not the prose`,
          );
        }
      }
    }
  });

  it("translates rather than copying the English into Indonesian", () => {
    assert.notEqual(id.about.p1, en.about.p1);
    assert.notEqual(id.about.p2, en.about.p2);
    assert.notEqual(id.about.p3, en.about.p3);
  });

  it("keeps Indonesian profile copy free of non-Latin contamination", () => {
    const allowed =
      /^[A-Za-z0-9À-ɏ\s.,;:!?'"()[\]{}/&%+=*#@<>~^$|\\—–\-_’‘“”…·×]*$/;
    for (const s of profileStrings(id)) {
      const offenders = [...s].filter((ch) => !allowed.test(ch));
      assert.deepEqual(
        offenders,
        [],
        `Indonesian profile copy contains non-Latin characters: ${offenders.join(" ")}`,
      );
      assert.doesNotMatch(s, /\|US:|\.replace\(/);
    }
  });

  /**
   * Earlier drafts tried to fix overclaiming by stating the negative — "I am
   * not claiming anyone else uses it", "no other users". That reads as
   * someone asking for reassurance: mentioning the absence of users is what
   * puts the idea of users in the reader's head, and the page already reads as
   * one person's work without it.
   *
   * These assertions forbid the disclaimer rather than require it.
   */
  it("does not announce the absence of an audience", () => {
    for (const locale of LOCALES) {
      for (const s of profileStrings(dictionaries[locale])) {
        assert.doesNotMatch(
          s,
          /\bno other users?\b|\bI claim no\b|\bnot claiming\b|\bnobody\b|\banyone else uses\b/i,
          `the ${locale} profile denies an audience it never claimed — drop it`,
        );
        assert.doesNotMatch(
          s,
          /tidak ada pengguna|tidak mengklaim|pengguna lain|tidak ada yang memakai/i,
          `the ${locale} profile denies an audience it never claimed — drop it`,
        );
      }
    }
  });

  /**
   * "rather than handing an artifact to an ops team" implied an employer and a
   * handoff. There is none: this is one person on one host. Naming any team in
   * the profile describes an organisation that does not exist.
   */
  it("keeps team language out of the profile", () => {
    for (const locale of LOCALES) {
      for (const s of profileStrings(dictionaries[locale])) {
        assert.doesNotMatch(
          s,
          /\b(ops\s+)?team\b|\btim\b/i,
          `the ${locale} profile mentions a team — this is a solo portfolio`,
        );
      }
    }
  });
});

/**
 * Every key present in one locale must exist in the other. A missing string
 * renders as `undefined` on the page, which no compiler flags.
 */
describe("dictionaries are structurally identical", () => {
  it("has no key present in one locale and absent in the other", () => {
    const walk = (obj: unknown, prefix = ""): string[] => {
      if (typeof obj !== "object" || obj === null) return [prefix];
      return Object.entries(obj).flatMap(([k, v]) =>
        walk(v, prefix ? `${prefix}.${k}` : k),
      );
    };

    const enKeys = new Set(walk(en));
    const idKeys = new Set(walk(id));

    for (const k of enKeys) {
      assert.ok(idKeys.has(k), `id is missing "${k}"`);
    }
    for (const k of idKeys) {
      assert.ok(enKeys.has(k), `en is missing "${k}"`);
    }
    assert.ok(DEFAULT_LOCALE);
  });
});

/**
 * Keys passed as a whole slice to a helper rather than addressed directly.
 * Everything else must appear as a `t.<group>.<key>` (or `m.<group>.<key>` in
 * a test) somewhere in the tree, or it is dead copy from a retired surface.
 */
const INDIRECT_KEYS = new Set([
  "status.unreachable",
  "status.noServices",
  "status.degraded",
  "status.aboveThreshold",
  "status.allOperational",
  "status.running",
  "status.scheduled",
  "status.completed",
  "status.unknown",
  "dashboard.routerReachable",
  "dashboard.routerUnreachable",
]);

const dictionaryLeaves = (obj: unknown, prefix = ""): string[] => {
  if (typeof obj !== "object" || obj === null || Array.isArray(obj)) return [prefix];
  return Object.entries(obj).flatMap(([k, v]) =>
    dictionaryLeaves(v, prefix ? `${prefix}.${k}` : k),
  );
};

const sourceFiles = (includeCopyTest = false) =>
  globSync("resources/js/**/*.{ts,tsx}", { cwd: process.cwd() }).filter(
    (path) =>
      !/^resources\/js\/lib\/i18n\/(en|id|types|index)\.ts$/.test(path) &&
      (includeCopyTest || path !== "resources/js/lib/i18n.copy.test.ts"),
  );

describe("copy is live and unhardcoded", () => {
  it("renders every key in the dictionary somewhere", () => {
    const source = sourceFiles(true)
      .map((path) => readFileSync(path, "utf8"))
      .join("\n");
    const dead = dictionaryLeaves(en).filter(
      (key) => !INDIRECT_KEYS.has(key) && !source.includes(key),
    );
    assert.deepEqual(dead, [], `unused i18n keys: ${dead.join(", ")}`);
  });

  it("keeps user-facing strings out of components and SEO copy", () => {
    for (const path of sourceFiles()) {
      const contents = readFileSync(path, "utf8");
      assert.doesNotMatch(contents, /linkedin\.com\/in\/mytheclipse/, `${path} hardcodes the LinkedIn label`);
      assert.doesNotMatch(contents, /host1760805970/, `${path} exposes an opaque host in user-facing copy`);
      assert.doesNotMatch(contents, /label:\s*"(Live|Source)"/, `${path} couples display copy to an English link label`);
      assert.doesNotMatch(contents, /noDataLabel\s*=\s*"NO DATA"/, `${path} hardcodes an English no-data label`);
      assert.doesNotMatch(
        contents,
        /locale\s*===\s*"id"\s*\?\s*"[^"]*\s[^"]*"/,
        `${path} branches on locale for prose instead of i18n`,
      );
    }
    // SEO copy lives in Rust; only the opaque host must stay out of it.
    // The LinkedIn URL in JSON-LD `sameAs` is canonical structured data.
    const seo = readFileSync("src/http/seo.rs", "utf8");
    assert.doesNotMatch(seo, /host1760805970/, "src/http/seo.rs exposes an opaque host in user-facing copy");
  });

  it("writes the operational prose natively in both languages", () => {
    for (const key of [
      "hero.statement",
      "dashboard.note",
      "error.detail",
      "error.returnTo",
      "error.inspect",
      "status.live",
      "actions.details",
    ]) {
      const value = (dict: typeof en) =>
        key.split(".").reduce<unknown>((acc, part) => (acc as Record<string, unknown>)[part], dict);
      assert.notEqual(value(id), value(en), `${key} is copied verbatim between locales`);
    }
  });
});
