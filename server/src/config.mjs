/**
 * Update API yapılandırması.
 *
 * Tüm gizli bilgiler yalnızca sunucu ortam değişkenlerinde tutulur ve
 * istemciye asla gönderilmez.
 */

const DEFAULTS = {
  port: 8787,
  apiBase: "https://api.github.com",
  checksumsAsset: "SHA256SUMS.txt",
  releaseCacheTtlMs: 60_000,
  downloadTtlSec: 600,
  trustProxy: false,
  allowPrerelease: false,
};

function positiveInt(value, fallback) {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function loadConfig(env = process.env) {
  return {
    port: positiveInt(env.PORT, DEFAULTS.port),
    githubToken: String(env.GITHUB_TOKEN ?? "").trim(),
    githubRepo: String(env.GITHUB_REPO ?? "").trim(),
    downloadSecret: String(env.DOWNLOAD_SECRET ?? "").trim(),
    publicBaseUrl: String(env.PUBLIC_BASE_URL ?? "")
      .trim()
      .replace(/\/+$/, ""),
    apiBase: String(env.GITHUB_API_BASE ?? DEFAULTS.apiBase)
      .trim()
      .replace(/\/+$/, ""),
    checksumsAsset: String(env.CHECKSUMS_ASSET ?? DEFAULTS.checksumsAsset).trim(),
    releaseCacheTtlMs: positiveInt(
      env.RELEASE_CACHE_TTL_SECONDS && Number(env.RELEASE_CACHE_TTL_SECONDS) * 1000,
      DEFAULTS.releaseCacheTtlMs,
    ),
    downloadTtlSec: positiveInt(env.DOWNLOAD_URL_TTL_SECONDS, DEFAULTS.downloadTtlSec),
    trustProxy: String(env.TRUST_PROXY ?? "") === "1",
    allowPrerelease: String(env.ALLOW_PRERELEASE ?? "") === "1",
  };
}

/** Loopback adresleri yerel geliştirme için HTTP'ye izin verir. */
function isLoopbackHttp(url) {
  return /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(url);
}

/** Sunucunun çalışması için zorunlu alanları doğrular. */
export function validateConfig(config) {
  const problems = [];
  if (!config.githubToken) problems.push("GITHUB_TOKEN eksik");
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(config.githubRepo)) {
    problems.push("GITHUB_REPO owner/repo biçiminde olmalı");
  }
  if (!config.downloadSecret) {
    problems.push("DOWNLOAD_SECRET eksik");
  } else if (config.downloadSecret.length < 32) {
    problems.push("DOWNLOAD_SECRET en az 32 karakter olmalı");
  }
  if (config.publicBaseUrl) {
    if (!/^https?:\/\//i.test(config.publicBaseUrl)) {
      problems.push("PUBLIC_BASE_URL http(s):// ile başlamalı");
    } else if (
      !config.publicBaseUrl.toLowerCase().startsWith("https://") &&
      !isLoopbackHttp(config.publicBaseUrl)
    ) {
      problems.push(
        "PUBLIC_BASE_URL https:// olmalı (yalnızca localhost için HTTP kabul edilir)",
      );
    }
  }
  // GitHub token'ı bu adrese gönderildiği için API tabanı da HTTPS olmalı.
  if (config.apiBase) {
    if (!/^https?:\/\//i.test(config.apiBase)) {
      problems.push("GITHUB_API_BASE http(s):// ile başlamalı");
    } else if (
      !config.apiBase.toLowerCase().startsWith("https://") &&
      !isLoopbackHttp(config.apiBase)
    ) {
      problems.push(
        "GITHUB_API_BASE https:// olmalı (yalnızca localhost için HTTP kabul edilir)",
      );
    }
  }
  return problems;
}
