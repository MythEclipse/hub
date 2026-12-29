import { Head, Link } from "@inertiajs/react";

export default function Error({ status }: { status?: number }) {
  return (
    <>
      <Head title={`${status ?? 404} — Signal Room`} />
      <main className="flex min-h-screen flex-1 flex-col items-center justify-center gap-5 bg-paper px-6 py-24 text-center text-ink">
        <img
          src="/brand/not-found-crt.png"
          width={288}
          height={216}
          alt="404 — No Signal CRT monitor"
          className="pixel-art select-none"
        />
        <p className="field-label text-fail">no signal {"//"} not found</p>
        <Link
          href="/"
          className="inline-flex items-center rounded-full border border-rule px-5 py-2 font-mono text-[10px] font-bold tracking-[0.14em] text-ink uppercase transition-colors hover:border-ink hover:bg-paper-raised"
        >
          return to signal room
        </Link>
      </main>
    </>
  );
}
