#!/usr/bin/env node
// Syncs the release version into every manifest that carries one.
//
// semantic-release updates package.json itself; this script exists so the
// Cargo manifests (which the npm plugin knows nothing about) move in the same
// commit instead of drifting until someone notices `hub --version` lies.
// It also updates package-lock.json to keep npm ci fast and reproducible.
//
// Usage: node scripts/bump-version.mjs <x.y.z> [root]
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z.-]+)?$/;

export function bumpVersion(version, root = process.cwd()) {
  if (!SEMVER.test(version)) {
    throw new Error(`invalid semver version: ${version}`);
  }

  const packagePath = join(root, "package.json");
  const pkg = JSON.parse(readFileSync(packagePath, "utf8"));
  pkg.version = version;
  writeFileSync(packagePath, `${JSON.stringify(pkg, null, 2)}\n`);

  const lockPath = join(root, "package-lock.json");
  const lock = JSON.parse(readFileSync(lockPath, "utf8"));
  lock.name = pkg.name;
  lock.version = version;
  if (lock.packages[""]) {
    lock.packages[""].name = pkg.name;
    lock.packages[""].version = version;
  }
  writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`);

  const cargoPath = join(root, "Cargo.toml");
  const cargo = readFileSync(cargoPath, "utf8");
  const nextCargo = cargo.replace(/(\[package\][\s\S]*?^version = ")[^"]*(")/m, `$1${version}$2`);
  if (nextCargo === cargo) {
    throw new Error("Cargo.toml has no [package] version line");
  }
  writeFileSync(cargoPath, nextCargo);

  const lockFilePath = join(root, "Cargo.lock");
  const lockFile = readFileSync(lockFilePath, "utf8");
  const nextLockFile = lockFile.replace(
    /(\[\[package\]\]\nname = "hub"\nversion = ")[^"]*(")/,
    `$1${version}$2`,
  );
  if (nextLockFile === lockFile && !lockFile.includes(`name = "hub"\nversion = "${version}"`)) {
    throw new Error('Cargo.lock has no package named "hub"');
  }
  writeFileSync(lockFilePath, nextLockFile);

  return { version, files: ["package.json", "package-lock.json", "Cargo.toml", "Cargo.lock"] };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [version, root] = process.argv.slice(2);
  if (!version) {
    console.error("usage: bump-version.mjs <version> [root]");
    process.exit(1);
  }
  try {
    const result = bumpVersion(version, root || process.cwd());
    console.log(`bumped ${result.files.join(", ")} to ${result.version}`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
