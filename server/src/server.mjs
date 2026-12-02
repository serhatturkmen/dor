/**
 * Update API HTTP sunucusu.
 *
 * Uç noktalar:
 *   GET /healthz
 *   GET /v1/update/:target/:arch/:currentVersion   (Tauri dinamik updater protokolü)
 *   GET /v1/download?asset=&exp=&sig=              (HMAC imzalı, süreli proxy)
 *
 * Sunucu GitHub token'ını yalnızca kendi içinde kullanır; istemciye ne token
 * ne de doğrudan GitHub adresi verilir.
 */
import http from "node:http";
import { pipeline } from "node:stream/promises";

import { GitHubError } from "./github.mjs";
import { resolveBundle, selectAsset, supportedTarget } from "./releases.mjs";
import { signDownload, verifyDownload } from "./signing.mjs";
import { compareVersions, parseVersion } from "./version.mjs";

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  res.end(body);
}

function noContent(res) {
  res.writeHead(204, {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end();
}

function clientIp(req, config) {
  if (config.trustProxy) {
    const forwarded = String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim();
    if (forwarded) return forwarded;
  }
  return req.socket.remoteAddress ?? "unknown";
}

export function createRateLimiter({ windowMs = 60_000, limit = 120 } = {}) {
  const buckets = new Map();
  // Anahtarlar hiç silinmezse farklı IP'ler biriktikçe bellek sızar. Penceresi
  // geçmiş kayıtlar en fazla bir pencere gecikmeyle temizlenir.
  let lastPurge = 0;

  function purge(now) {
    for (const [key, bucket] of buckets) {
      if (bucket.reset <= now) buckets.delete(key);
    }
    lastPurge = now;
  }

  function allow(key, now = Date.now()) {
    if (now - lastPurge > windowMs) purge(now);

    const bucket = buckets.get(key);
    if (!bucket || bucket.reset <= now) {
      buckets.set(key, { count: 1, reset: now + windowMs });
      return true;
    }
    bucket.count += 1;
    return bucket.count <= limit;
  }

  // Testler için gözlemlenebilirlik; davranışı etkilemez.
  allow.size = () => buckets.size;
  return allow;
}

function baseUrl(req, config) {
  if (config.publicBaseUrl) return config.publicBaseUrl;
  const proto = config.trustProxy
    ? String(req.headers["x-forwarded-proto"] ?? "http").split(",")[0].trim()
    : "http";
  const host = config.trustProxy
    ? String(req.headers["x-forwarded-host"] ?? req.headers.host ?? "")
    : String(req.headers.host ?? "");
  return `${proto || "http"}://${host}`;
}

function isUpdaterAssetName(name) {
  const lower = String(name).toLowerCase();
  return (
    lower.endsWith("-setup.exe") ||
    lower.endsWith(".appimage") ||
    lower.endsWith(".deb") ||
    lower.endsWith(".rpm") ||
    lower.endsWith(".msi")
  );
}

/** Bozuk yüzde kodlamasını 502 yerine 400 olarak raporlar. */
function decodePathSegment(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    throw new HttpError(400, "INVALID_PATH", "Geçersiz URL kodlaması");
  }
}

/** Tauri dinamik updater yanıtını üretir (yeni sürüm yoksa null). */
export async function buildUpdateMetadata({ service, config, target, arch, bundle, currentVersion, requestBaseUrl, now = Math.floor(Date.now() / 1000) }) {
  if (!supportedTarget(target, arch)) {
    throw new HttpError(400, "UNSUPPORTED_PLATFORM", "Bu platform veya mimari desteklenmiyor");
  }
  if (!parseVersion(currentVersion)) {
    throw new HttpError(400, "INVALID_VERSION", "Geçersiz current_version");
  }

  const latest = await service.latestStable();
  if (!latest) return null;

  const comparison = compareVersions(latest.version, currentVersion);
  if (comparison === null) {
    throw new HttpError(500, "INVALID_RELEASE_VERSION", "Release sürümü semver değil");
  }
  if (comparison <= 0) return null;

  const bundleType = resolveBundle(target, bundle);
  const asset = selectAsset(latest.assets, target, arch, bundleType);
  if (!asset) {
    throw new HttpError(
      502,
      "NO_PLATFORM_ASSET",
      `${target}/${arch}/${bundleType} için imzalı güncelleme paketi bulunamadı (${latest.tag})`,
    );
  }
  if (!isUpdaterAssetName(asset.name)) {
    throw new HttpError(502, "INVALID_ASSET", "Seçilen paket updater tarafından desteklenmiyor");
  }

  const [signature, checksums] = await Promise.all([
    service.signatureFor(latest, asset),
    service.checksumsFor(latest),
  ]).catch((error) => {
    // İmza veya SHA-256 listesi eksikse bu bir yapılandırma/release sorunudur;
    // istemciye 502 yerine anlaşılır bir 503 döndür.
    if (error instanceof GitHubError) {
      throw new HttpError(503, "METADATA_UNAVAILABLE", error.message);
    }
    throw error;
  });
  const sha256 = checksums.get(asset.name);
  if (!sha256) {
    throw new HttpError(
      503,
      "CHECKSUM_MISSING",
      `SHA-256 kaydı yok: ${asset.name}`,
    );
  }

  const expiresAt = now + config.downloadTtlSec;
  const signed = signDownload({ assetId: asset.id, expiresAt }, config.downloadSecret);
  const url = `${requestBaseUrl}/v1/download?asset=${encodeURIComponent(asset.id)}&exp=${expiresAt}&sig=${encodeURIComponent(signed)}`;

  return {
    version: latest.version,
    notes: latest.notes,
    pub_date: latest.publishedAt,
    url,
    signature,
    // Tauri'nin kullanmadığı ek alanlar; istemci platform ve bütünlük
    // doğrulaması için bunları okur.
    sha256,
    size: asset.size,
    target: `${String(target).toLowerCase()}-${String(arch).toLowerCase()}`,
    bundle: bundleType,
    assetName: asset.name,
  };
}

export function createServer({ config, service, logger = console, rateLimit = true }) {
  const allowRequest = createRateLimiter({ limit: 120 });
  const allowDownload = createRateLimiter({ limit: 40 });

  const server = http.createServer(async (req, res) => {
    const started = Date.now();
    const method = req.method ?? "GET";
    const url = new URL(req.url ?? "/", "http://localhost");
    const ip = clientIp(req, config);

    res.on("finish", () => {
      logger.info?.(`${method} ${url.pathname} ${res.statusCode} ${Date.now() - started}ms`);
    });

    try {
      if (method === "GET" && url.pathname === "/healthz") {
        sendJson(res, 200, { ok: true, service: "dot-update-api" });
        return;
      }

      if (method === "GET" && (url.pathname === "/" || url.pathname === "")) {
        sendJson(res, 200, {
          service: "dot-update-api",
          endpoints: [
            "/healthz",
            "/v1/update/:target/:arch/:bundle/:currentVersion",
            "/v1/download",
          ],
        });
        return;
      }

      const updateMatch = url.pathname.match(/^\/v1\/update\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/);
      if (method === "GET" && updateMatch) {
        if (rateLimit && !allowRequest(`u:${ip}`)) {
          throw new HttpError(429, "RATE_LIMITED", "Çok fazla istek");
        }
        const target = decodePathSegment(updateMatch[1]);
        const arch = decodePathSegment(updateMatch[2]);
        const bundle = decodePathSegment(updateMatch[3]);
        const currentVersion = decodePathSegment(updateMatch[4]);
        const payload = await buildUpdateMetadata({
          service,
          config,
          target,
          arch,
          bundle,
          currentVersion,
          requestBaseUrl: baseUrl(req, config),
        });
        if (!payload) {
          noContent(res);
          return;
        }
        sendJson(res, 200, payload);
        return;
      }

      if (method === "GET" && url.pathname === "/v1/download") {
        if (rateLimit && !allowDownload(`d:${ip}`)) {
          throw new HttpError(429, "RATE_LIMITED", "Çok fazla indirme isteği");
        }

        const assetId = Number(url.searchParams.get("asset"));
        const expiresAt = Number(url.searchParams.get("exp"));
        const signature = url.searchParams.get("sig") ?? "";

        if (!Number.isInteger(assetId) || assetId <= 0) {
          throw new HttpError(400, "INVALID_ASSET", "Geçersiz varlık kimliği");
        }

        const verified = verifyDownload(
          { assetId, expiresAt, signature },
          config.downloadSecret,
        );
        if (!verified.ok) {
          throw new HttpError(
            403,
            verified.reason === "expired" ? "LINK_EXPIRED" : "INVALID_SIGNATURE",
            verified.reason === "expired"
              ? "İndirme bağlantısının süresi doldu"
              : "İndirme imzası geçersiz",
          );
        }

        const found = await service.assetById(assetId);
        if (!found) {
          throw new HttpError(404, "ASSET_NOT_FOUND", "Varlık bulunamadı");
        }
        if (!isUpdaterAssetName(found.asset.name)) {
          throw new HttpError(403, "ASSET_NOT_ALLOWED", "Bu varlık indirilemez");
        }

        const headers = {
          "Content-Type": "application/octet-stream",
          "Cache-Control": "private, max-age=0, no-store",
          "X-Content-Type-Options": "nosniff",
          "Content-Disposition": `attachment; filename="${found.asset.name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "")}"; filename*=UTF-8''${encodeURIComponent(found.asset.name)}`,
        };

        try {
          const checksums = await service.checksumsFor(found.release);
          const sha256 = checksums.get(found.asset.name);
          if (sha256) headers["X-Checksum-Sha256"] = sha256;
        } catch (error) {
          // SHA-256 başlığı yardımcı bilgidir; asıl doğrulama istemcide
          // metadata üzerinden yapılır. Eksikse indirmeyi engellemeyiz.
          logger.warn?.(`checksum header atlandı: ${error.message}`);
        }

        const { stream, contentLength } = await service.openAsset(found);
        // Content-Length, GitHub'ın varlık meta verisinden değil gerçek
        // yanıttan alınır; ikisi farklıysa istemci eksik/fazla bayt okumasın.
        const length = Number(contentLength ?? found.asset.size);
        if (Number.isInteger(length) && length > 0) {
          headers["Content-Length"] = String(length);
        }

        res.writeHead(200, headers);
        try {
          await pipeline(stream, res);
        } catch (error) {
          if (!res.destroyed) res.destroy(error);
        }
        return;
      }

      throw new HttpError(404, "NOT_FOUND", "Uç nokta bulunamadı");
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 502;
      const code = error instanceof HttpError ? error.code : "UPSTREAM_ERROR";
      logger.error?.(`${method} ${url.pathname} -> ${status} ${code}: ${error.message}`);
      if (!res.headersSent) {
        sendJson(res, status, { error: code, message: error.message });
      } else if (!res.destroyed) {
        res.destroy(error);
      }
    }
  });

  return server;
}
