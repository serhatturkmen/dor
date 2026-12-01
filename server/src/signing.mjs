/**
 * İmzalı, süreli indirme adresleri.
 *
 * Release deposu gizli olduğu için dosyalar doğrudan GitHub'dan verilemez.
 * Sunucu, kısa ömürlü HMAC imzalı bir adres üretir; imza yalnızca varlık
 * kimliği ve son kullanma zamanını kapsar. Böylece istemciye GitHub token'ı
 * verilmeden indirme yapılabilir.
 */
import crypto from "node:crypto";

function hmac(secret, payload) {
  return crypto.createHmac("sha256", secret).update(payload).digest("base64url");
}

export function signDownload({ assetId, expiresAt }, secret) {
  return hmac(secret, `${assetId}.${expiresAt}`);
}

export function verifyDownload({ assetId, expiresAt, signature }, secret, nowSec = Math.floor(Date.now() / 1000)) {
  const exp = Number(expiresAt);
  if (!Number.isInteger(exp) || exp <= 0) return { ok: false, reason: "expired" };
  // Saat kayması için 60 saniye tolerans.
  if (exp + 60 < nowSec) return { ok: false, reason: "expired" };

  const expected = Buffer.from(signDownload({ assetId, expiresAt: exp }, secret));
  const actual = Buffer.from(String(signature ?? ""));
  if (expected.length !== actual.length) return { ok: false, reason: "signature" };
  return crypto.timingSafeEqual(expected, actual)
    ? { ok: true, expiresAt: exp }
    : { ok: false, reason: "signature" };
}
