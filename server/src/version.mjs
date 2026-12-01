/**
 * Sürüm karşılaştırma yardımcıları.
 *
 * Tauri updater'ı semver bekler; release etiketleri ise `v1.2.3` biçiminde
 * olabilir. Bu modül iki biçimi de kabul eder ve ön sürümleri (pre-release)
 * kararlı sürümlerden daha eski sayar.
 */

const SEMVER =
  /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

export function parseVersion(input) {
  const raw = String(input ?? "")
    .trim()
    .replace(/^[vV]/, "");
  const match = raw.match(SEMVER);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split(".") : [],
    raw,
  };
}

function comparePrerelease(left, right) {
  // Ön sürüm yoksa kararlı sürüm daha yenidir.
  if (left.length === 0 && right.length === 0) return 0;
  if (left.length === 0) return 1;
  if (right.length === 0) return -1;

  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    const a = left[index];
    const b = right[index];
    if (a === undefined) return -1;
    if (b === undefined) return 1;
    if (a === b) continue;

    const aNumeric = /^\d+$/.test(a);
    const bNumeric = /^\d+$/.test(b);
    if (aNumeric && bNumeric) return Number(a) > Number(b) ? 1 : -1;
    if (aNumeric) return -1;
    if (bNumeric) return 1;
    return a > b ? 1 : -1;
  }
  return 0;
}

/** `a` sürümü `b` sürümünden yeni ise pozitif, eşitse 0, eskiyse negatif. */
export function compareVersions(a, b) {
  const left = typeof a === "string" ? parseVersion(a) : a;
  const right = typeof b === "string" ? parseVersion(b) : b;
  if (!left || !right) return null;

  for (const key of ["major", "minor", "patch"]) {
    if (left[key] !== right[key]) return left[key] > right[key] ? 1 : -1;
  }
  return comparePrerelease(left.prerelease, right.prerelease);
}

export function isNewer(candidate, current) {
  return compareVersions(candidate, current) > 0;
}

export function normalizeVersion(input) {
  const parsed = parseVersion(input);
  return parsed ? parsed.raw : "";
}
