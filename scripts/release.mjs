#!/usr/bin/env node
/**
 * Sürüm etiketini oluşturur ve GitHub'a gönderir.
 *
 * Varsayılan akış (önerilen):
 *   1. Sürümü artır:      npm run version:bump 1.0.7
 *   2. Değişiklikleri commit et.
 *   3. Release'i başlat:  npm run release
 *
 * `npm run release` şunları yapar:
 *   * beş dosyadaki sürüm numarasının aynı olduğunu doğrular
 *   * çalışma ağacının temiz olduğunu doğrular
 *   * `src/releases.ts` kaydından release notu üretir
 *   * `v<sürüm>` etiketini oluşturup dal ile birlikte push eder
 *
 * Etiket push edilince `.github/workflows/release.yml` devreye girer; imzalı
 * Windows/Linux güncelleme paketlerini, `.sig` imzalarını ve `SHA256SUMS.txt`
 * üretip gizli release deposuna (`RELEASES_REPO`) yükler. Böylece yerelde
 * derleme, private key veya GitHub token'ı gerekmez.
 *
 * Yerel alternatif (CI istemiyorsan):
 *   npm run release -- --local
 *   Yerelde derler, paketi yükler ve release'i token ile oluşturur.
 *   Not: yerel mod imza üretmez; son kullanıcı güncellemesi için CI kullanın.
 *   Token sırası: --token=… → GITHUB_TOKEN / GH_TOKEN → uygulama ayarları.
 *
 * Diğer bayraklar: --dry-run, --no-push, --force, --repo=owner/repo
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { homedir, platform } from "node:os";
import { join } from "node:path";

import { notesFor, root } from "./release-notes.mjs";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const noPush = args.includes("--no-push");
const local = args.includes("--local");
const force = args.includes("--force");
const argValue = (name) => {
  const hit = args.find((arg) => arg.startsWith(`${name}=`));
  return hit ? hit.slice(name.length + 1) : "";
};

const git = (...gitArgs) =>
  execFileSync("git", gitArgs, { cwd: root, encoding: "utf8" }).trim();
const run = (command, commandArgs) =>
  execFileSync(command, commandArgs, { cwd: root, stdio: "inherit" });

function fail(message) {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
}

function readVersion() {
  const read = (path) => readFileSync(join(root, path), "utf8");
  const found = {
    "package.json": JSON.parse(read("package.json")).version,
    "src/api.ts": read("src/api.ts").match(/APP_VERSION\s*=\s*"([^"]+)"/)?.[1],
    "src-tauri/Cargo.toml": read("src-tauri/Cargo.toml").match(
      /^\[package\][\s\S]*?^version\s*=\s*"([^"]+)"/m,
    )?.[1],
    "src-tauri/Cargo.lock": read("src-tauri/Cargo.lock").match(
      /name = "dot-orkestraci"\r?\nversion = "([^"]+)"/,
    )?.[1],
    "src-tauri/tauri.conf.json": JSON.parse(read("src-tauri/tauri.conf.json")).version,
  };

  const versions = new Set(Object.values(found));
  if (versions.size !== 1 || [...versions][0] === undefined) {
    console.error("Sürüm numaraları uyuşmuyor:");
    for (const [file, value] of Object.entries(found)) {
      console.error(`  ${file}: ${value ?? "(bulunamadı)"}`);
    }
    console.error("\nDüzeltmek için: npm run version:bump <sürüm>");
    process.exit(1);
  }
  return [...versions][0];
}

function repoSlug() {
  const explicit = argValue("--repo");
  if (explicit) return explicit;
  const url = git("remote", "get-url", "origin");
  const match = url.match(/github\.com[:/]([^/]+)\/(.+?)(?:\.git)?$/);
  return match ? `${match[1]}/${match[2]}` : "";
}

function findBundle(version) {
  const isWin = platform() === "win32";
  const base = join(root, "src-tauri/target/release/bundle");
  if (isWin) {
    const dir = join(base, "nsis");
    if (!existsSync(dir)) return "";
    const candidates = readdirSync(dir)
      .filter((name) => name.endsWith(".exe") && name.includes(`_${version}_`))
      .map((name) => join(dir, name))
      .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
    return candidates[0] || "";
  } else {
    const dir = join(base, "deb");
    if (!existsSync(dir)) return "";
    const candidates = readdirSync(dir)
      .filter((name) => name.endsWith(".deb") && name.includes(`_${version}_`))
      .map((name) => join(dir, name))
      .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
    return candidates[0] || "";
  }
}

function settingsToken() {
  const isWin = platform() === "win32";
  const base = isWin
    ? process.env.APPDATA || join(homedir(), "AppData", "Roaming")
    : process.env.XDG_CONFIG_HOME || join(homedir(), ".config");
  const path = join(base, "dot-orkestraci", "state.json");
  try {
    return JSON.parse(readFileSync(path, "utf8")).settings?.updateGitToken || "";
  } catch {
    return "";
  }
}

async function github(path, init, token) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "dot-orkestraci-release",
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub ${response.status}: ${body.slice(0, 500)}`);
  }
  return response.json();
}

async function createReleaseLocally(version, slug, token) {
  const tag = `v${version}`;
  const body = notesFor(version) || `Sürüm ${version}`;

  let release;
  try {
    release = await github(
      `/repos/${slug}/releases`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tag_name: tag,
          name: tag,
          body,
          draft: false,
          prerelease: false,
        }),
      },
      token,
    );
  } catch (error) {
    // Release zaten varsa (ör. CI oluşturduysa) mevcut kaydı kullan.
    if (!String(error.message).includes("422")) throw error;
    release = await github(`/repos/${slug}/releases/tags/${tag}`, {}, token);
  }

  const bundle = findBundle(version);
  if (!bundle) {
    console.warn("  ! Bu sürüm için platform paketi bulunamadı; release paketsiz oluşturuldu.");
    return;
  }

  const name = bundle.split(/[\\/]/).pop();
  const assets = await github(`/repos/${slug}/releases/${release.id}/assets`, {}, token);
  for (const asset of assets) {
    if (asset.name === name) {
      await github(
        `/repos/${slug}/releases/assets/${asset.id}`,
        { method: "DELETE" },
        token,
      );
    }
  }

  const data = readFileSync(bundle);
  const uploaded = await fetch(
    `https://uploads.github.com/repos/${slug}/releases/${release.id}/assets?name=${encodeURIComponent(name)}`,
    {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        "Content-Type": "application/octet-stream",
        "User-Agent": "dot-orkestraci-release",
        Authorization: `Bearer ${token}`,
      },
      body: data,
    },
  );
  if (!uploaded.ok) {
    throw new Error(`Paket yüklenemedi (${uploaded.status}): ${await uploaded.text()}`);
  }
  console.log(`  ✓ Paket yüklendi: ${name} (${(data.length / 1024 / 1024).toFixed(1)} MB)`);
}

async function main() {
  const version = readVersion();
  const tag = `v${version}`;
  const slug = repoSlug();
  const branch = git("rev-parse", "--abbrev-ref", "HEAD");

  console.log(`Sürüm: ${version}   Dal: ${branch}   Depo: ${slug || "(bulunamadı)"}`);

  if (!slug) fail("GitHub deposu çözümlenemedi; --repo=owner/repo ile belirt.");

  const dirty = git("status", "--porcelain");
  if (dirty && !force) {
    fail(
      `Çalışma ağacında kaydedilmemiş değişiklikler var:\n${dirty}\n\nÖnce commit et (veya --force kullan).`,
    );
  }

  const note = notesFor(version);
  if (!note) {
    console.warn(`  ! src/releases.ts içinde "${version}" kaydı yok; release notu boş olacak.`);
  }

  const existingTag = execFileSync("git", ["tag", "--list", tag], {
    cwd: root,
    encoding: "utf8",
  }).trim();
  if (existingTag && !force) fail(`${tag} etiketi zaten var. Sürümü artır veya --force kullan.`);
  if (existingTag && force && !local) fail(`${tag} etiketi var; --force yalnızca --local ile kullanılabilir.`);

  if (local) {
    const token = argValue("--token") || process.env.GITHUB_TOKEN || process.env.GH_TOKEN || settingsToken();
    if (!token) {
      fail(
        "Yerel release için GitHub token gerekli.\n" +
          "  GITHUB_TOKEN=ghp_… npm run release -- --local\n" +
          "  veya uygulamada Ayarlar → Güncelleme → GitHub token alanını doldur.",
      );
    }
    console.log("→ Yerel derleme başlıyor (npm run app:build)…");
    if (!dryRun) run("npm", ["run", "app:build"]);
    const bundle = findBundle(version);
    if (!bundle) fail(`Derleme bitti ama "_${version}_" içeren platform paketi bulunamadı.`);
    console.log(`→ Paket: ${bundle.split(/[\\/]/).pop()}`);

    if (!dryRun) {
      if (!existingTag) {
        git("tag", "-a", tag, "-m", `Sürüm ${version}`);
      }
      if (!noPush) {
        git("push", "origin", branch);
        git("push", "origin", tag);
      }
      await createReleaseLocally(version, slug, token);
    }
    console.log(`\n✓ ${tag} yayınlandı (yerel mod).\n`);
    return;
  }

  if (dryRun) {
    console.log("\n--dry-run: yapılacaklar");
    console.log(`  git tag -a ${tag} -m "Sürüm ${version}"`);
    console.log(`  git push origin ${branch}`);
    console.log(`  git push origin ${tag}`);
    console.log("  → GitHub Actions güncelleme paketlerini derleyip release deposuna ekleyecek.");
    return;
  }

  if (!existingTag) {
    git("tag", "-a", tag, "-m", `Sürüm ${version}`);
    console.log(`  ✓ Etiket oluşturuldu: ${tag}`);
  }

  if (!noPush) {
    git("push", "origin", branch);
    git("push", "origin", tag);
    console.log("  ✓ Dal ve etiket push edildi.");
    console.log(
      `\n→ GitHub Actions derlemeyi başlattı. İzle: https://github.com/${slug}/actions`,
    );
    console.log(`→ Release: https://github.com/${slug}/releases/tag/${tag}\n`);
  } else {
    console.log(`\n--no-push: ${tag} yerelde oluşturuldu, push edilmedi.\n`);
  }
}

main().catch((error) => {
  fail(error?.stack || String(error));
});
