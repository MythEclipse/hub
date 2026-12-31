/**
 * Project catalogue for the portfolio ledger.
 *
 * Every entry is a project that exists in a repo under github.com/MythEclipse
 * and, where claimed, answers 200 on its public hostname. Descriptions state
 * what the code actually does — a claim here that the repository contradicts
 * is a bug in this file.
 *
 * Bilingual by construction: `name`, `stack` and `links` are product truth and
 * stay in one language, because a project name and its tech list are proper
 * nouns a recruiter searches. Only the prose that explains the work is
 * translated, and the Indonesian is written as Indonesian rather than as a
 * rendering of the English.
 *
 * Static data: fine for a personal portfolio. Move to a CMS/content layer if
 * this ever exceeds ~50 items.
 */

import type { Locale } from "./i18n";

export interface ProjectLink {
  /** Target role, never a translated display label. */
  kind: "live" | "source";
  href: string;
}

export interface Project {
  /** Display name, matching the repo name where one exists. Never translated. */
  name: string;
  /** One line, no period — it sits directly under the name. */
  tagline: Record<Locale, string>;
  /** Two or three sentences on what it does and why it exists. */
  summary: Record<Locale, string>;
  /** Concrete mechanisms, not adjectives. */
  highlights: Record<Locale, readonly string[]>;
  stack: readonly string[];
  links: readonly ProjectLink[];
  /** Attribution that is not implied by the name: team work, or a fork. */
  context?: Record<Locale, string>;
}

/** Live site first, then source. Omit a link rather than point it nowhere. */
function links(live?: string, source?: string): ProjectLink[] {
  const out: ProjectLink[] = [];
  if (live) out.push({ kind: "live", href: live });
  if (source) out.push({ kind: "source", href: source });
  return out;
}

export const projects: readonly Project[] = [
  {
    name: "GMW — Guild Moderation Watcher",
    tagline: {
      en: "LLM moderation for a Discord guild, with an audit trail",
      id: "Moderasi LLM untuk server Discord, lengkap dengan jejak audit",
    },
    summary: {
      en: "A self-hosted watcher for a Discord guild built on Laravel for Rust. Discord capture, the moderation worker, and the live dashboard run in one Rust binary over PostgreSQL and Reverb.",
      id: "Penjaga self-hosted untuk satu server Discord di atas Laravel for Rust. Capture Discord, worker moderasi, dan dasbor langsung berjalan di satu binary Rust dengan PostgreSQL dan Reverb.",
    },
    highlights: {
      en: [
        "Capture never waits on the model — messages queue as rows, workers claim them under a time-boxed lease",
        "A message the model could not read is never auto-deleted, at any confidence",
        "Every enforcement attempt is written to an audit table, not inferred from a deleted_at flag",
        "Live dashboard over PostgreSQL and Reverb, updated in realtime over WebSocket",
      ],
      id: [
        "Penangkapan tidak pernah menunggu model — pesan masuk antrean sebagai baris, worker mengambilnya dengan lease berdurasi tetap",
        "Pesan yang tidak terbaca model tidak pernah dihapus otomatis, berapa pun tingkat keyakinannya",
        "Setiap upaya penindakan ditulis ke tabel audit, bukan disimpulkan dari flag deleted_at",
        "Dasbor langsung di atas PostgreSQL dan Reverb, diperbarui secara realtime lewat WebSocket",
      ],
    },
    stack: [
      "Rust",
      "Laravel for Rust",
      "Axum",
      "Tokio",
      "PostgreSQL",
      "Reverb",
      "React",
      "Inertia",
      "TypeScript",
    ],
    links: links("https://gmw.asepharyana.my.id", "https://github.com/MythEclipse/GMW"),
  },
  {
    name: "scraper",
    tagline: {
      en: "Laravel for Rust scraping and image-proxy API",
      id: "API scraping dan image-proxy berbasis Laravel for Rust",
    },
    summary: {
      en: "A public HTTP API built as a single-crate Laravel for Rust app over sources that have no usable API: anime and comic aggregators, social-media video, and an image proxy. Ships an OpenAPI document, Swagger UI, and a live endpoint status dashboard.",
      id: "API HTTP publik yang dibangun sebagai satu crate Laravel for Rust untuk sumber-sumber yang memang tidak punya API yang layak: agregator anime dan komik, video media sosial, serta image proxy. Menyertakan dokumen OpenAPI, Swagger UI, dan dasbor status endpoint langsung.",
    },
    highlights: {
      en: [
        "Nine route groups — anime, comics, downloaders, search, stalk, image proxy, tools — behind one Laravel for Rust router",
        "In-process route telemetry persisted to Redis by a background tick, feeding a live status dashboard",
        "OpenAPI catalog kept in parity with mounted routes by a test, served with Swagger UI",
        "Playwright fallback for hosts where a plain HTTP fetch hits an anti-bot challenge",
      ],
      id: [
        "Sembilan route group — anime, komik, downloader, pencarian, stalk, image proxy, tools — di belakang satu router Laravel for Rust",
        "Telemetri route in-process yang dipersist ke Redis lewat tick latar belakang untuk dasbor status langsung",
        "Katalog OpenAPI yang dijaga tetap sinkron dengan route terpasang lewat tes, disajikan dengan Swagger UI",
        "Fallback Playwright untuk host yang menaruh tembok anti-bot saat diambil dengan HTTP biasa",
      ],
    },
    stack: [
      "Rust",
      "Laravel for Rust",
      "Axum",
      "Tokio",
      "utoipa",
      "OpenTelemetry",
      "Redis",
      "Playwright",
      "Swagger UI",
    ],
    links: links("https://scraper.asepharyana.my.id/", "https://github.com/MythEclipse/scraper"),
  },
  {
    name: "TeleUploader",
    tagline: {
      en: "File uploads to Telegram, and an S3-compatible front door",
      id: "Upload file ke Telegram, plus pintu masuk kompatibel S3",
    },
    summary: {
      en: "A Telegram-backed object store built as a single Laravel for Rust app with an Inertia + React dashboard for browsing buckets, sharing files, and issuing access keys. Speaks enough S3 to be mounted as a bucket.",
      id: "Object store berbasis Telegram yang dibangun sebagai satu aplikasi Laravel for Rust lengkap dengan dasbor Inertia + React untuk menjelajahi bucket, berbagi file, dan menerbitkan access key. Bicara cukup banyak S3 untuk dipasang sebagai bucket.",
    },
    highlights: {
      en: [
        "S3-compatible surface: SigV4 auth, range reads, multipart, path-style addressing",
        "Single Rust binary serving both the S3 data plane and the Inertia + React dashboard under /app",
        "PostgreSQL storage metadata with Telegram Bot API as the backing object store",
        "Deploys as a single systemd unit with public/build/manifest.json readiness gating",
      ],
      id: [
        "Permukaan S3-compatible: autentikasi SigV4, range read, multipart, alamat path-style",
        "Satu binary Rust yang melayani data plane S3 sekaligus dasbor Inertia + React di bawah /app",
        "Metadata penyimpanan di PostgreSQL dengan Telegram Bot API sebagai object store di belakangnya",
        "Deploy sebagai satu unit systemd dengan gate kesiapan public/build/manifest.json",
      ],
    },
    stack: [
      "Rust",
      "Laravel for Rust",
      "PostgreSQL",
      "Telegram Bot API",
      "S3 API",
      "React",
      "Inertia",
      "TypeScript",
    ],
    links: links(
      "https://upload.asepharyana.my.id/",
      "https://github.com/MythEclipse/TeleUploader",
    ),
  },
  {
    name: "pr-agent-server",
    tagline: {
      en: "GitHub App that reviews and merges its own PRs",
      id: "GitHub App yang melakukan review dan merge atas pull request-nya sendiri",
    },
    summary: {
      en: "A GitHub App built on Laravel for Rust that runs an LLM review over every pull request and can merge on its own judgement. Webhook in, Postgres review queue, diff budgeted into a prompt, verdict posted back — all from one binary with an Inertia + React dashboard.",
      id: "GitHub App di atas Laravel for Rust yang menjalankan review LLM atas setiap pull request dan bisa merge berdasarkan penilaiannya sendiri. Webhook masuk, antrean review di Postgres, diff yang dibatasi masuk ke prompt, lalu verdict dikirim balik — semuanya dari satu binary dengan dasbor Inertia + React.",
    },
    highlights: {
      en: [
        "One binary plays three roles: serve (HTTP + queue pump), worker (5-minute PR loop), and review (one-shot)",
        "HMAC-verified webhook, deduped per PR in Postgres review_queue_jobs, two concurrent reviews",
        "Diff is token-budgeted before prompting, so a large PR cannot blow the context window",
        "Inertia + React history UI with live polling, Prometheus metrics, and OpenAPI docs",
      ],
      id: [
        "Satu binary menjalankan tiga peran: serve (HTTP + queue pump), worker (loop PR 5 menit), dan review (sekali jalan)",
        "Webhook diverifikasi HMAC, didedup per PR di review_queue_jobs Postgres, dua review berjalan bersamaan",
        "Diff dibatasi token sebelum masuk prompt, jadi PR besar tidak bisa menabrak context window",
        "UI riwayat Inertia + React dengan live polling, metrik Prometheus, dan dokumentasi OpenAPI",
      ],
    },
    stack: [
      "Rust",
      "Laravel for Rust",
      "PostgreSQL",
      "GitHub App",
      "Prometheus",
      "React",
      "Inertia",
      "TypeScript",
    ],
    links: links(
      "https://pr-agent.asepharyana.my.id/",
      "https://github.com/MythEclipse/pr-agent-server",
    ),
  },
  {
    name: "GitFerrum",
    tagline: {
      en: "Self-hosted Git forge — Git over HTTP and SSH on one Rust server",
      id: "Git forge self-hosted — Git lewat HTTP dan SSH di satu server Rust",
    },
    summary: {
      en: "A Git hosting platform built as one Laravel for Rust application: a React web UI, JSON API, Git Smart HTTP and an SSH transport served from the same process, with gitoxide as the Git engine. It covers repositories, issues, pull requests, reviews, CI workflows and package registries.",
      id: "Platform hosting Git yang dibangun sebagai satu aplikasi Laravel for Rust: UI web React, API JSON, Git Smart HTTP, dan transport SSH dilayani dari proses yang sama, dengan gitoxide sebagai mesin Git-nya. Mencakup repository, issue, pull request, review, workflow CI, dan registry paket.",
    },
    highlights: {
      en: [
        "Git Smart HTTP (protocol v0/v1/v2) and an SSH transport on russh, both enforced by the same access checks",
        "Three-way diffs and mergeability verdicts; merges run under a per-repository lock with compare-and-swap ref updates",
        "CI workflows read from .gitferrum/workflows with a bundled bubblewrap-sandboxed runner",
        "Git LFS, Cargo/npm/Composer registries, signed webhooks with retry, and Prometheus metrics",
      ],
      id: [
        "Git Smart HTTP (protokol v0/v1/v2) dan transport SSH di atas russh, keduanya dijaga pemeriksaan akses yang sama",
        "Diff tiga-arah dan verdict mergeability; merge berjalan di bawah lock per-repository dengan update ref compare-and-swap",
        "Workflow CI dibaca dari .gitferrum/workflows dengan runner bawaan ber-sandbox bubblewrap",
        "Git LFS, registry Cargo/npm/Composer, webhook bertanda tangan dengan retry, dan metrik Prometheus",
      ],
    },
    stack: [
      "Rust",
      "Laravel for Rust",
      "Axum",
      "Tokio",
      "gix",
      "russh",
      "PostgreSQL",
      "React",
      "Inertia",
    ],
    links: links("https://git.imrnes.team/", "https://github.com/MythEclipse/GitFerrum"),
  },
];
