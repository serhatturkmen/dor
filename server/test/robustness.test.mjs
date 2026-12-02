import assert from "node:assert/strict";
import { test } from "node:test";

import { loadConfig, validateConfig } from "../src/config.mjs";
import { GitHubClient } from "../src/github.mjs";
import { createRateLimiter } from "../src/server.mjs";

test("GitHub istekleri zaman aşımı sinyali taşır", async () => {
  const seen = [];
  const fetchImpl = async (_url, init) => {
    seen.push(init);
    return new Response(JSON.stringify([]), { status: 200 });
  };
  const client = new GitHubClient({
    token: "t",
    repo: "owner/repo",
    fetchImpl,
    requestTimeoutMs: 5_000,
  });
  await client.json("/repos/owner/repo/releases");
  assert.equal(seen.length, 1);
  assert.ok(seen[0].signal instanceof AbortSignal);
});

test("akış indirmesi ayrı (daha uzun) zaman aşımı kullanır", async () => {
  const seen = [];
  const body = new ReadableStream({ start(controller) { controller.close(); } });
  const fetchImpl = async (_url, init) => {
    seen.push(init);
    return new Response(body, { status: 200 });
  };
  const client = new GitHubClient({
    token: "t",
    repo: "owner/repo",
    fetchImpl,
    requestTimeoutMs: 1_000,
    downloadTimeoutMs: 900_000,
  });
  const { stream } = await client.streamAsset(1);
  stream.resume();
  assert.ok(seen[0].signal instanceof AbortSignal);
  // Zaman aşımı alanı fetch'e sızmamalı (geçersiz fetch seçeneği olurdu).
  assert.equal(seen[0].timeoutMs, undefined);
});

test("rate limiter süresi geçen kayıtları temizler", () => {
  const allow = createRateLimiter({ windowMs: 60_000, limit: 2 });
  allow("a", 0);
  allow("b", 0);
  assert.equal(allow.size(), 2);
  // Bir pencere geçtikten sonra ilk istek eski kayıtları süpürür.
  allow("c", 61_000);
  assert.equal(allow.size(), 1);
});

test("rate limiter pencere içinde sınırı uygular", () => {
  const allow = createRateLimiter({ windowMs: 60_000, limit: 2 });
  assert.equal(allow("a", 0), true);
  assert.equal(allow("a", 1), true);
  assert.equal(allow("a", 2), false);
  // Yeni pencerede tekrar izin verilir.
  assert.equal(allow("a", 61_000), true);
});

test("PUBLIC_BASE_URL üretimde HTTPS olmalı", () => {
  const base = {
    githubToken: "t",
    githubRepo: "owner/repo",
    downloadSecret: "x".repeat(32),
  };
  assert.deepEqual(validateConfig({ ...base, publicBaseUrl: "https://updates.example.com" }), []);
  assert.deepEqual(
    validateConfig({ ...base, publicBaseUrl: "http://localhost:8787" }),
    [],
  );
  assert.match(
    validateConfig({ ...base, publicBaseUrl: "http://updates.example.com" }).join(" "),
    /https/i,
  );
  assert.match(
    validateConfig({ ...base, publicBaseUrl: "ftp://updates.example.com" }).join(" "),
    /http\(s\)/i,
  );
});

test("GITHUB_API_BASE de HTTPS olmalı", () => {
  const base = {
    githubToken: "t",
    githubRepo: "owner/repo",
    downloadSecret: "x".repeat(32),
  };
  assert.deepEqual(validateConfig({ ...base, apiBase: "https://api.github.com" }), []);
  assert.deepEqual(validateConfig({ ...base, apiBase: "http://127.0.0.1:9000" }), []);
  assert.match(
    validateConfig({ ...base, apiBase: "http://api.github.com" }).join(" "),
    /GITHUB_API_BASE.*https/i,
  );
  assert.match(
    validateConfig({ ...base, githubRepo: "owner/repo?x=1" }).join(" "),
    /GITHUB_REPO/i,
  );
});

test("ortam değişkenleri varsayılanlarla birleşir", () => {
  const config = loadConfig({});
  assert.equal(config.port, 8787);
  assert.equal(config.apiBase, "https://api.github.com");
  assert.equal(config.downloadTtlSec, 600);
  assert.equal(config.trustProxy, false);
  assert.equal(config.allowPrerelease, false);
});
