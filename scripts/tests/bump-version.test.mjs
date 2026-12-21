import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bumpVersion } from "../bump-version.mjs";

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "hub-bump-"));
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({ name: "hub", version: "1.0.0" }, null, 2),
  );
  writeFileSync(
    join(root, "package-lock.json"),
    JSON.stringify(
      {
        name: "hub",
        version: "1.0.0",
        lockfileVersion: 3,
        requires: true,
        packages: { "": { name: "hub", version: "1.0.0" } },
      },
      null,
      2,
    ),
  );
  writeFileSync(
    join(root, "Cargo.toml"),
    '[package]\nname = "hub"\nversion = "1.0.0"\nedition = "2024"\n',
  );
  writeFileSync(
    join(root, "Cargo.lock"),
    'version = 4\n\n[[package]]\nname = "other"\nversion = "9.9.9"\n\n[[package]]\nname = "hub"\nversion = "1.0.0"\n',
  );
  return root;
}

test("bumpVersion writes the same version into package.json, package-lock.json, Cargo.toml and Cargo.lock", () => {
  const root = fixture();
  bumpVersion("2.3.4", root);
  assert.equal(JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version, "2.3.4");
  const npmLock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
  assert.equal(npmLock.version, "2.3.4");
  assert.equal(npmLock.packages[""].version, "2.3.4");
  assert.match(
    readFileSync(join(root, "Cargo.toml"), "utf8"),
    /\[package\][\s\S]*version = "2\.3\.4"/,
  );
  const lock = readFileSync(join(root, "Cargo.lock"), "utf8");
  assert.match(lock, /name = "other"\nversion = "9\.9\.9"/);
  assert.match(lock, /name = "hub"\nversion = "2\.3\.4"/);
});

test("bumpVersion rejects a non-semver version before touching files", () => {
  const root = fixture();
  assert.throws(() => bumpVersion("v2.0.0", root), /invalid semver/);
  assert.equal(JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version, "1.0.0");
});
