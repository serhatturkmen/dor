import assert from "node:assert/strict";
import { test } from "node:test";

import { createReleaseService } from "../src/releases.mjs";

const NOW = 1_000_000;

/** Gerçek GitHub `/releases` yanıtının kullandığımız alanlarını taklit eder. */
const RELEASES = [
  {
    id: 10,
    tag_name: "v1.0.0",
    body: "eski",
    draft: false,
    prerelease: false,
    published_at: "2026-01-01T00:00:00Z",
    assets: [],
  },
  {
    id: 20,
    tag_name: "v1.3.0",
    body: "yeni sürüm",
    draft: false,
    prerelease: false,
    published_at: "2026-03-01T00:00:00Z",
    assets: [
      { id: 201, name: "app_1.3.0_amd64.AppImage", size: 100, content_type: "application/octet-stream" },
      { id: 202, name: "app_1.3.0_amd64.AppImage.sig", size: 90 },
      { id: 203, name: "SHA256SUMS.txt", size: 80 },
    ],
  },
  {
    id: 30,
    tag_name: "v9.9.9",
    body: "taslak",
    draft: true,
    prerelease: false,
    assets: [],
  },
  {
    id: 40,
    tag_name: "v8.0.0",
    body: "beta",
    draft: false,
    prerelease: true,
    assets: [],
  },
];

function fakeGithub() {
  const texts = new Map([
    [202, "SIGNATURE-CONTENT\n"],
    [203, "a".repeat(64) + "  app_1.3.0_amd64.AppImage\n"],
  ]);
  let listCalls = 0;
  return {
    get listCalls() {
      return listCalls;
    },
    async json(path) {
      assert.match(path, /^\/repos\/owner\/repo\/releases\?per_page=30$/);
      listCalls += 1;
      return RELEASES;
    },
    async textAsset(id) {
      if (!texts.has(Number(id))) throw new Error(`beklenmeyen varlık: ${id}`);
      return texts.get(Number(id));
    },
  };
}

const config = {
  githubRepo: "owner/repo",
  checksumsAsset: "SHA256SUMS.txt",
  releaseCacheTtlMs: 60_000,
  allowPrerelease: false,
};

test("en yüksek kararlı sürüm seçilir; taslak ve beta atlanır", async () => {
  const github = fakeGithub();
  const service = createReleaseService({ github, config, now: () => NOW });
  const latest = await service.latestStable();
  assert.equal(latest.tag, "v1.3.0");
  assert.equal(latest.version, "1.3.0");
  assert.equal(latest.notes, "yeni sürüm");
  assert.equal(latest.assets.length, 3);
});

test("release listesi TTL içinde önbellekten okunur", async () => {
  const github = fakeGithub();
  let clock = NOW;
  const service = createReleaseService({ github, config, now: () => clock });
  await service.listReleases();
  await service.listReleases();
  assert.equal(github.listCalls, 1);
  clock += 61_000;
  await service.listReleases();
  assert.equal(github.listCalls, 2);
});

test("imza ve SHA-256 release varlıklarından çözülür", async () => {
  const github = fakeGithub();
  const service = createReleaseService({ github, config, now: () => NOW });
  const latest = await service.latestStable();
  const asset = latest.assets.find((item) => item.id === 201);
  const signature = await service.signatureFor(latest, asset);
  assert.equal(signature, "SIGNATURE-CONTENT");
  const checksums = await service.checksumsFor(latest);
  assert.equal(checksums.get("app_1.3.0_amd64.AppImage"), "a".repeat(64));
});

test("SHA256SUMS yoksa anlaşılır hata verir", async () => {
  const github = fakeGithub();
  const service = createReleaseService({ github, config, now: () => NOW });
  const latest = await service.latestStable();
  const withoutChecksums = {
    ...latest,
    assets: latest.assets.filter((item) => item.id !== 203),
  };
  await assert.rejects(() => service.checksumsFor(withoutChecksums), /SHA256SUMS\.txt/);
});

test("imza varlığı yoksa güncelleme sunulmaz", async () => {
  const github = fakeGithub();
  const service = createReleaseService({ github, config, now: () => NOW });
  const latest = await service.latestStable();
  const asset = latest.assets.find((item) => item.id === 201);
  const withoutSignature = {
    ...latest,
    assets: latest.assets.filter((item) => item.id !== 202),
  };
  await assert.rejects(() => service.signatureFor(withoutSignature, asset), /sig/);
});
