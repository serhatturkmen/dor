import assert from "node:assert/strict";
import crypto from "node:crypto";
import { Readable } from "node:stream";
import { after, before, test } from "node:test";

import { compareVersions, isNewer, parseVersion } from "../src/version.mjs";
import { GitHubError } from "../src/github.mjs";
import { parseChecksums, resolveBundle, selectAsset, supportedTarget } from "../src/releases.mjs";
import { signDownload, verifyDownload } from "../src/signing.mjs";
import { createServer } from "../src/server.mjs";

const APPIMAGE = { id: 11, name: "Dot Orkestraci Robot_1.2.0_amd64.AppImage", size: 5 };
const SIGNATURE = { id: 12, name: `${APPIMAGE.name}.sig`, size: 80 };
const CHECKSUMS = { id: 13, name: "SHA256SUMS.txt", size: 90 };
const SETUP = { id: 21, name: "Dot Orkestraci Robot_1.2.0_x64-setup.exe", size: 7 };
const SETUP_SIG = { id: 22, name: `${SETUP.name}.sig`, size: 80 };
const MSI = { id: 23, name: "Dot Orkestraci Robot_1.2.0_x64_en-US.msi", size: 8 };
const MSI_SIG = { id: 24, name: `${MSI.name}.sig`, size: 80 };
const UNISIGNED = { id: 31, name: "Dot Orkestraci Robot_1.2.0_amd64.deb", size: 9 };
const SIGNED_DEB = { id: 41, name: "Dot Orkestraci Robot_1.2.0_amd64.deb", size: 9 };
const SIGNED_DEB_SIG = { id: 42, name: `${SIGNED_DEB.name}.sig`, size: 80 };
const BODY = Buffer.from("hello");
const SHA = crypto.createHash("sha256").update(BODY).digest("hex");

const release = {
  id: 1,
  tag: "v1.2.0",
  version: "1.2.0",
  notes: "Sürüm notları",
  publishedAt: "2026-11-01T00:00:00Z",
  assets: [APPIMAGE, SIGNATURE, CHECKSUMS, SETUP, SETUP_SIG, MSI, MSI_SIG, UNISIGNED],
};

const config = {
  githubRepo: "owner/repo",
  downloadSecret: "x".repeat(48),
  publicBaseUrl: "",
  trustProxy: false,
  downloadTtlSec: 600,
  checksumsAsset: "SHA256SUMS.txt",
  releaseCacheTtlMs: 60_000,
  allowPrerelease: false,
};

function fakeService(overrides = {}) {
  return {
    latestStable: async () => release,
    signatureFor: async (_release, asset) => `signature-of-${asset.name}`,
    checksumsFor: async () =>
      new Map([
        [APPIMAGE.name, SHA],
        [SETUP.name, SHA],
        [MSI.name, SHA],
        [UNISIGNED.name, SHA],
      ]),
    assetById: async (id) => {
      const asset = [APPIMAGE, SETUP, MSI, UNISIGNED].find((item) => item.id === Number(id));
      return asset ? { release, asset } : null;
    },
    openAsset: async () => ({ stream: Readable.from(BODY), contentLength: String(BODY.length) }),
    ...overrides,
  };
}

const silentLogger = { info() {}, warn() {}, error() {} };

const u = (target, arch, bundle, version) =>
  `/v1/update/${target}/${arch}/${bundle}/${version}`;

test("semver karşılaştırması", () => {
  assert.equal(compareVersions("1.10.0", "1.9.9"), 1);
  assert.equal(compareVersions("v2.0.0", "1.99.99"), 1);
  assert.equal(compareVersions("1.0.0", "1.0.0"), 0);
  assert.equal(compareVersions("1.0.0-beta.1", "1.0.0"), -1);
  assert.equal(compareVersions("1.0.0-beta.2", "1.0.0-beta.1"), 1);
  assert.equal(isNewer("1.0.1", "1.0.0"), true);
  assert.equal(parseVersion("bozuk"), null);
});

test("platform ve mimari doğrulaması", () => {
  assert.equal(supportedTarget("windows", "x86_64"), true);
  assert.equal(supportedTarget("linux", "x86_64"), true);
  assert.equal(supportedTarget("darwin", "x86_64"), false);
  assert.equal(supportedTarget("linux", "mips"), false);
});

test("bundle türü çözümlemesi", () => {
  assert.equal(resolveBundle("linux", ""), "appimage");
  assert.equal(resolveBundle("linux", "deb"), "deb");
  assert.equal(resolveBundle("windows", ""), "nsis");
  assert.equal(resolveBundle("windows", "msi"), "msi");
  // Bilinmeyen bundle varsayılana düşer.
  assert.equal(resolveBundle("linux", "saçma"), "appimage");
});

test("doğru platform paketi seçilir", () => {
  assert.equal(selectAsset(release.assets, "linux", "x86_64")?.name, APPIMAGE.name);
  assert.equal(selectAsset(release.assets, "windows", "x86_64")?.name, SETUP.name);
  assert.equal(selectAsset(release.assets, "windows", "x86_64", "msi")?.name, MSI.name);
  assert.equal(selectAsset(release.assets, "linux", "aarch64"), null);
  // İmzasız paket asla seçilmez: .deb var ama .deb.sig yok.
  assert.equal(selectAsset(release.assets, "linux", "x86_64", "deb"), null);
  // İmzasız dosya listede tek başına olsa da seçilmez.
  assert.equal(selectAsset([UNISIGNED], "linux", "x86_64", "deb"), null);
});

test("SHA256SUMS ayrıştırması", () => {
  const map = parseChecksums(`${SHA}  ${APPIMAGE.name}\n${"a".repeat(64)} *x.exe\nbozuk satır`);
  assert.equal(map.get(APPIMAGE.name), SHA);
  assert.equal(map.get("x.exe"), "a".repeat(64));
  assert.equal(map.size, 2);
});

test("indirme imzası ve süresi", () => {
  const expiresAt = 1_000;
  const signature = signDownload({ assetId: 11, expiresAt }, config.downloadSecret);
  assert.equal(
    verifyDownload({ assetId: 11, expiresAt, signature }, config.downloadSecret, 999).ok,
    true,
  );
  assert.equal(
    verifyDownload({ assetId: 12, expiresAt, signature }, config.downloadSecret, 999).ok,
    false,
  );
  assert.equal(
    verifyDownload({ assetId: 11, expiresAt, signature }, config.downloadSecret, 2_000).reason,
    "expired",
  );
});

let server;
let base;

before(async () => {
  server = createServer({ config, service: fakeService(), logger: silentLogger, rateLimit: false });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test("güncelleme yoksa 204 döner", async () => {
  const response = await fetch(`${base}${u("linux", "x86_64", "appimage", "1.2.0")}`);
  assert.equal(response.status, 204);
});

test("yeni sürüm için imzalı Tauri yanıtı üretir", async () => {
  const response = await fetch(`${base}${u("linux", "x86_64", "appimage", "1.1.0")}`);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.version, "1.2.0");
  assert.equal(payload.target, "linux-x86_64");
  assert.equal(payload.bundle, "appimage");
  assert.equal(payload.sha256, SHA);
  assert.equal(payload.signature, `signature-of-${APPIMAGE.name}`);
  assert.match(payload.url, /\/v1\/download\?asset=11&exp=\d+&sig=/);
});

test("Windows için NSIS paketi seçilir", async () => {
  const response = await fetch(`${base}${u("windows", "x86_64", "nsis", "1.0.0")}`);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.assetName, SETUP.name);
  assert.equal(payload.bundle, "nsis");
});

test("imzasız deb paketi sunulmaz", async () => {
  const response = await fetch(`${base}${u("linux", "x86_64", "deb", "1.0.0")}`);
  assert.equal(response.status, 502);
  assert.equal((await response.json()).error, "NO_PLATFORM_ASSET");
});

test("imzalı deb paketi deb kurulumlarına sunulur", async () => {
  const debRelease = {
    ...release,
    assets: [SIGNED_DEB, SIGNED_DEB_SIG, CHECKSUMS],
  };
  const service = fakeService({
    latestStable: async () => debRelease,
    checksumsFor: async () => new Map([[SIGNED_DEB.name, SHA]]),
    signatureFor: async (_release, asset) => `signature-of-${asset.name}`,
    assetById: async (id) =>
      Number(id) === SIGNED_DEB.id ? { release: debRelease, asset: SIGNED_DEB } : null,
  });
  const isolated = createServer({ config, service, logger: silentLogger, rateLimit: false });
  await new Promise((resolve) => isolated.listen(0, "127.0.0.1", resolve));
  const port = isolated.address().port;
  const response = await fetch(`http://127.0.0.1:${port}${u("linux", "x86_64", "deb", "1.0.0")}`);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.bundle, "deb");
  assert.equal(payload.assetName, SIGNED_DEB.name);
  assert.match(payload.url, /asset=41&/);
  await new Promise((resolve) => isolated.close(resolve));
});

test("desteklenmeyen platform reddedilir", async () => {
  const response = await fetch(`${base}${u("darwin", "x86_64", "nsis", "1.0.0")}`);
  assert.equal(response.status, 400);
});

test("geçersiz sürüm reddedilir", async () => {
  const response = await fetch(`${base}${u("linux", "x86_64", "appimage", "abc")}`);
  assert.equal(response.status, 400);
});

test("bozuk URL kodlaması 400 döner", async () => {
  const response = await fetch(`${base}/v1/update/linux/x86_64/appimage/%E0%A4%A`);
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "INVALID_PATH");
});

test("indirme Content-Length değeri gerçek yanıttan alınır", async () => {
  const oversized = { ...APPIMAGE, size: 999 };
  const service = fakeService({
    assetById: async () => ({ release, asset: oversized }),
    openAsset: async () => ({
      stream: Readable.from(BODY),
      contentLength: String(BODY.length),
    }),
  });
  const isolated = createServer({ config, service, logger: silentLogger, rateLimit: false });
  await new Promise((resolve) => isolated.listen(0, "127.0.0.1", resolve));
  const port = isolated.address().port;
  const meta = await (
    await fetch(`http://127.0.0.1:${port}${u("linux", "x86_64", "appimage", "1.0.0")}`)
  ).json();
  const response = await fetch(meta.url);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-length"), String(BODY.length));
  await new Promise((resolve) => isolated.close(resolve));
});

test("imzalı adresten indirme ve SHA-256 başlığı", async () => {
  const meta = await (
    await fetch(`${base}${u("linux", "x86_64", "appimage", "1.0.0")}`)
  ).json();
  const response = await fetch(meta.url);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-checksum-sha256"), SHA);
  assert.equal(Buffer.from(await response.arrayBuffer()).toString(), "hello");
});

test("geçersiz imza ile indirme reddedilir", async () => {
  const meta = await (
    await fetch(`${base}${u("linux", "x86_64", "appimage", "1.0.0")}`)
  ).json();
  const tampered = new URL(meta.url);
  tampered.searchParams.set("sig", "bozuk");
  const response = await fetch(tampered);
  assert.equal(response.status, 403);
});

test("süresi dolmuş bağlantı reddedilir", async () => {
  const meta = await (
    await fetch(`${base}${u("linux", "x86_64", "appimage", "1.0.0")}`)
  ).json();
  const expired = new URL(meta.url);
  expired.searchParams.set("exp", "1");
  const response = await fetch(expired);
  assert.equal(response.status, 403);
});

test("SHA-256 kaydı yoksa güncelleme sunulmaz", async () => {
  const service = fakeService({ checksumsFor: async () => new Map() });
  const isolated = createServer({ config, service, logger: silentLogger, rateLimit: false });
  await new Promise((resolve) => isolated.listen(0, "127.0.0.1", resolve));
  const port = isolated.address().port;
  const response = await fetch(
    `http://127.0.0.1:${port}${u("linux", "x86_64", "appimage", "1.0.0")}`,
  );
  assert.equal(response.status, 503);
  await new Promise((resolve) => isolated.close(resolve));
});

test("GitHub kaynaklı eksik metadata 503 döner", async () => {
  const service = fakeService({
    checksumsFor: async () => {
      throw new GitHubError("SHA256SUMS.txt release içinde yok", 503);
    },
  });
  const isolated = createServer({ config, service, logger: silentLogger, rateLimit: false });
  await new Promise((resolve) => isolated.listen(0, "127.0.0.1", resolve));
  const port = isolated.address().port;
  const response = await fetch(
    `http://127.0.0.1:${port}${u("linux", "x86_64", "appimage", "1.0.0")}`,
  );
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, "METADATA_UNAVAILABLE");
  await new Promise((resolve) => isolated.close(resolve));
});

test("sağlık ucu", async () => {
  const response = await fetch(`${base}/healthz`);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ok, true);
});
