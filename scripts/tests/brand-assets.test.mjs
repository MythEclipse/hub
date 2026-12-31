import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PUBLIC = fileURLToPath(new URL("../../public", import.meta.url));

// Sizes and colour types written by scripts/generate-brand-assets.py.
const PNG_ASSETS = {
  "apple-touch-icon.png": [180, 180],
  "favicon-16x16.png": [16, 16],
  "favicon-32x32.png": [32, 32],
  "icon-192.png": [192, 192],
  "icon-512.png": [512, 512],
  "icon-512-maskable.png": [512, 512],
  "brand/console-badge.png": [160, 112],
  "brand/logo-mark.png": [128, 128],
  "brand/not-found-crt.png": [384, 288],
  "og/og-dashboard-en.png": [1200, 630],
  "og/og-dashboard-id.png": [1200, 630],
  "og/og-en.png": [1200, 630],
  "og/og-id.png": [1200, 630],
};

const DARK_PALETTE = new Set([
  "#09111a",
  "#0e1722",
  "#101924",
  "#16212f",
  "#202e40",
  "#2d3e52",
  "#5a708c",
  "#6ee0a8",
  "#8495a9",
  "#a9b8c9",
  "#edf2f7",
  "#ff7d6e",
  "#ffbe4d",
  "#ffcc6b",
  "#8ab8ff",
]);

const CRC_TABLE = Array.from({ length: 256 }, (_, i) => {
  let crc = i;
  for (let bit = 0; bit < 8; bit++) {
    crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return crc >>> 0;
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunks(bytes) {
  assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], "not a PNG");
  const chunks = [];
  let offset = 8;
  while (offset < bytes.length) {
    assert.ok(offset + 12 <= bytes.length, "truncated PNG chunk header");
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    assert.ok(offset + 12 + length <= bytes.length, `truncated ${type} chunk`);
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    const stored = bytes.readUInt32BE(offset + 8 + length);
    assert.equal(
      crc32(bytes.subarray(offset + 4, offset + 8 + length)),
      stored,
      `${type} chunk CRC mismatch`,
    );
    chunks.push({ type, data });
    offset += 12 + length;
  }
  return chunks;
}

test("generated PNG assets keep their exact palette-free RGBA encoding and dimensions", () => {
  for (const [name, [width, height]] of Object.entries(PNG_ASSETS)) {
    const chunks = pngChunks(readFileSync(join(PUBLIC, name)));
    assert.equal(chunks[0].type, "IHDR", `${name}: IHDR must come first`);
    assert.equal(chunks.at(-1).type, "IEND", `${name}: IEND must come last`);
    assert.equal(chunks[0].data.readUInt32BE(0), width, `${name}: width`);
    assert.equal(chunks[0].data.readUInt32BE(4), height, `${name}: height`);
    assert.equal(chunks[0].data[8], 8, `${name}: 8-bit channels`);
    assert.equal(chunks[0].data[9], 6, `${name}: RGBA colour type`);
    assert.deepEqual(
      chunks.map((chunk) => chunk.type),
      ["IHDR", "IDAT", "IEND"],
      `${name}: no re-encoded palette or optimizer metadata chunks`,
    );
  }
});

test("favicon.svg stays a readable 16x16 crisp pixel grid in the Signal Room palette", () => {
  const svg = readFileSync(join(PUBLIC, "favicon.svg"), "utf8");
  assert.match(
    svg,
    /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 16 16" width="32" height="32" shape-rendering="crispEdges">\n/,
  );
  assert.match(svg, /\n  <title>AH Signal Room<\/title>\n/);

  const rects = [
    ...svg.matchAll(/<rect x="(\d+)" y="(\d+)" width="1" height="1" fill="(#[0-9a-f]{6})"\/>/g),
  ];
  assert.equal(rects.length, 256, "one rect per pixel");
  const cells = new Set();
  for (const [, x, y, fill] of rects) {
    assert.ok(Number(x) < 16 && Number(y) < 16, "rect inside the 16x16 grid");
    assert.ok(DARK_PALETTE.has(fill), `${fill} is not a dark Signal Room hex literal`);
    cells.add(`${x},${y}`);
  }
  assert.equal(cells.size, 256, "every grid cell is painted exactly once");
});

test("favicon.svg ends with a single LF newline and no trailing whitespace", () => {
  const svg = readFileSync(join(PUBLIC, "favicon.svg"), "utf8");
  assert.ok(svg.endsWith("</svg>\n"), "final newline required by .editorconfig");
  assert.ok(!svg.endsWith("\n\n"), "no extra blank line");
  assert.ok(!svg.includes("\r"), "LF line endings only");
  for (const line of svg.split("\n")) {
    assert.equal(line.trimEnd(), line, "no trailing whitespace on any line");
  }
});
