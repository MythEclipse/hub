import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Hono } from "hono";
import { requestId } from "hono/request-id";

/**
 * Regression coverage for the hono 4 -> 5 major bump. Hono 5 is ESM-only,
 * removes deprecated APIs, and validates route shapes at registration time,
 * throwing UnsupportedPathError for shapes that were silently accepted
 * before. This suite mounts the same routes and middleware as src/main.ts
 * and drives them through app.fetch, so a future hono upgrade that breaks
 * any of them fails here instead of at runtime.
 */
function buildApp() {
  const app = new Hono();

  app.use("*", requestId());

  app.get("/healthz", (c) => c.json({ status: "ok" }, 200));

  app.use("/rpc/*", async (c) => {
    const url = new URL(c.req.url);
    return c.json({ error: "unknown procedure", path: url.pathname }, 404);
  });

  app.get("*", async (c) => {
    if (c.req.path.startsWith("/assets/")) return c.notFound();
    return new Response("spa", {
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  });

  return app;
}

describe("api app (hono 5)", () => {
  it("registers every route shape main.ts uses without throwing", () => {
    assert.doesNotThrow(buildApp);
  });

  it("sets a request id on every response", async () => {
    const app = buildApp();
    const res = await app.fetch(new Request("http://localhost/healthz"));
    const id = res.headers.get("x-request-id");
    assert.ok(id, "x-request-id header must be set");
    assert.equal(id.length, 36);
  });

  it("answers /healthz with JSON 200", async () => {
    const app = buildApp();
    const res = await app.fetch(new Request("http://localhost/healthz"));
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "application/json");
    assert.deepEqual(await res.json(), { status: "ok" });
  });

  it("answers unmatched /rpc paths with JSON 404 instead of falling through", async () => {
    const app = buildApp();
    const res = await app.fetch(new Request("http://localhost/rpc/demo/ping"));
    assert.equal(res.status, 404);
    const body = (await res.json()) as { error: string; path: string };
    assert.equal(body.error, "unknown procedure");
    assert.equal(body.path, "/rpc/demo/ping");
  });

  it("serves the SPA catch-all for client-side routes and 404s hashed assets", async () => {
    const app = buildApp();
    const res = await app.fetch(new Request("http://localhost/id/dashboard"));
    assert.equal(res.status, 200);
    assert.equal(await res.text(), "spa");

    const assets = await app.fetch(
      new Request("http://localhost/assets/index.js"),
    );
    assert.equal(assets.status, 404);
  });
});
