/**
 * Gizli GitHub Release'lerinden platforma uygun güncelleme paketini seçer.
 *
 * Seçim kuralları:
 *   * yalnızca taslak/ön sürüm olmayan, en yüksek semver'e sahip release
 *   * paket türü, uygulamanın kurulduğu Tauri bundle'ına göre seçilir:
 *       Windows → nsis (`*-setup.exe`) veya msi (`.msi`)
 *       Linux   → appimage (`.AppImage`), deb (`.deb`) veya rpm (`.rpm`)
 *   * mimariye uyan varlık (x86_64 / aarch64)
 *   * mutlaka `<paket>.sig` imza varlığı
 *   * SHA-256, release'e eklenen `SHA256SUMS.txt` dosyasından okunur
 */
import { GitHubError } from "./github.mjs";
import { compareVersions, normalizeVersion } from "./version.mjs";

const ARCH_TOKENS = {
  x86_64: ["x64", "x86_64", "amd64"],
  aarch64: ["aarch64", "arm64"],
  i686: ["i686", "i386", "x86", "ia32"],
};

const PLATFORM_RULES = {
  windows: {
    defaultBundle: "nsis",
    bundles: {
      nsis: ["-setup.exe"],
      msi: [".msi"],
    },
  },
  linux: {
    defaultBundle: "appimage",
    bundles: {
      appimage: [".appimage"],
      deb: [".deb"],
      rpm: [".rpm"],
    },
  },
};

export function supportedTarget(target, arch) {
  const rule = PLATFORM_RULES[String(target).toLowerCase()];
  if (!rule) return false;
  return Object.prototype.hasOwnProperty.call(ARCH_TOKENS, String(arch).toLowerCase());
}

export function resolveBundle(target, bundle) {
  const rule = PLATFORM_RULES[String(target).toLowerCase()];
  if (!rule) return "";
  const wanted = String(bundle ?? "").toLowerCase();
  if (wanted && Object.prototype.hasOwnProperty.call(rule.bundles, wanted)) {
    return wanted;
  }
  return rule.defaultBundle;
}

function assetArch(name) {
  const lower = name.toLowerCase();
  for (const [arch, tokens] of Object.entries(ARCH_TOKENS)) {
    if (tokens.some((token) => lower.includes(token))) return arch;
  }
  return "";
}

/** Aynı release içinden platform + mimari + bundle türüne uyan imzalı paketi seçer. */
export function selectAsset(assets, target, arch, bundle) {
  const os = String(target).toLowerCase();
  const wantedArch = String(arch).toLowerCase();
  const rule = PLATFORM_RULES[os];
  if (!rule) return null;

  const bundleType = resolveBundle(os, bundle);
  const suffixes = rule.bundles[bundleType];
  if (!suffixes) return null;

  const names = new Set(assets.map((asset) => asset.name));
  const candidates = assets.filter((asset) => {
    const lower = asset.name.toLowerCase();
    if (lower.endsWith(".sig")) return false;
    if (!suffixes.some((suffix) => lower.endsWith(suffix))) return false;
    return names.has(`${asset.name}.sig`);
  });

  const exact = candidates.filter((asset) => assetArch(asset.name) === wantedArch);
  const pool = exact.length > 0 ? exact : candidates.filter((asset) => !assetArch(asset.name));
  if (pool.length === 0) return null;

  return pool.reduce((best, asset) => (asset.size > best.size ? asset : best));
}

export function parseChecksums(text) {
  const map = new Map();
  for (const rawLine of String(text ?? "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^([a-f0-9]{64})[ \t]+\*?(.+)$/i);
    if (!match) continue;
    map.set(match[2].trim(), match[1].toLowerCase());
  }
  return map;
}

function releaseVersion(release) {
  return normalizeVersion(release.tag_name || release.name || "");
}

/**
 * Release listesini önbelleğe alır, en yüksek kararlı sürümü döndürür.
 */
export function createReleaseService({ github, config, now = () => Date.now() }) {
  let cache = { at: 0, releases: null, checksums: new Map() };

  async function listReleases(force = false) {
    if (!force && cache.releases && now() - cache.at < config.releaseCacheTtlMs) {
      return cache.releases;
    }

    const raw = await github.json(
      `/repos/${config.githubRepo}/releases?per_page=30`,
    );
    if (!Array.isArray(raw)) {
      throw new GitHubError("GitHub release listesi beklenen biçimde değil");
    }

    const releases = raw
      .filter((release) => !release.draft)
      .filter((release) => config.allowPrerelease || !release.prerelease)
      .map((release) => ({
        id: release.id,
        tag: String(release.tag_name ?? ""),
        version: releaseVersion(release),
        notes: String(release.body ?? ""),
        publishedAt: release.published_at ?? release.created_at ?? "",
        assets: Array.isArray(release.assets)
          ? release.assets.map((asset) => ({
              id: asset.id,
              name: String(asset.name ?? ""),
              size: Number(asset.size ?? 0),
              contentType: asset.content_type ?? "",
              updatedAt: asset.updated_at ?? "",
            }))
          : [],
      }))
      .filter((release) => release.version);

    cache = { at: now(), releases, checksums: new Map() };
    return releases;
  }

  async function latestStable() {
    const releases = await listReleases();
    if (releases.length === 0) return null;
    return releases.reduce((best, release) =>
      compareVersions(release.version, best.version) > 0 ? release : best,
    );
  }

  async function assetText(release, assetId) {
    const asset = release.assets.find((item) => item.id === Number(assetId));
    if (!asset) throw new GitHubError("Varlık bu sürümde bulunamadı", 404);
    return github.textAsset(asset.id);
  }

  async function checksumsFor(release) {
    if (cache.checksums.has(release.id)) return cache.checksums.get(release.id);

    const checksumAsset = release.assets.find(
      (asset) => asset.name.toLowerCase() === config.checksumsAsset.toLowerCase(),
    );
    if (!checksumAsset) {
      throw new GitHubError(
        `${config.checksumsAsset} release içinde yok; SHA-256 doğrulaması yapılamaz`,
        503,
      );
    }

    const text = await github.textAsset(checksumAsset.id);
    const map = parseChecksums(text);
    cache.checksums.set(release.id, map);
    return map;
  }

  async function signatureFor(release, asset) {
    const sigAsset = release.assets.find((item) => item.name === `${asset.name}.sig`);
    if (!sigAsset) {
      throw new GitHubError(`İmza dosyası yok: ${asset.name}.sig`, 503);
    }
    const signature = (await github.textAsset(sigAsset.id)).trim();
    if (!signature) {
      throw new GitHubError(`İmza dosyası boş: ${asset.name}.sig`, 503);
    }
    return signature;
  }

  async function assetById(assetId) {
    const releases = await listReleases();
    for (const release of releases) {
      const asset = release.assets.find((item) => item.id === Number(assetId));
      if (asset) return { release, asset };
    }
    // Önbellek eskiyse bir kez tazele.
    const refreshed = await listReleases(true);
    for (const release of refreshed) {
      const asset = release.assets.find((item) => item.id === Number(assetId));
      if (asset) return { release, asset };
    }
    return null;
  }

  async function openAsset(assetId) {
    const found = await assetById(assetId);
    if (!found) throw new GitHubError("Varlık bulunamadı", 404);
    return github.streamAsset(found.asset.id);
  }

  return {
    listReleases,
    latestStable,
    assetText,
    checksumsFor,
    signatureFor,
    assetById,
    openAsset,
  };
}
