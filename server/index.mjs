#!/usr/bin/env node
/**
 * Update API sunucusunu başlatır.
 *
 * Gerekli ortam değişkenleri için `.env.example` ve `README.md` dosyalarına
 * bakın. GitHub token'ı yalnızca bu süreçte bulunur.
 */
import { loadConfig, validateConfig } from "./src/config.mjs";
import { GitHubClient } from "./src/github.mjs";
import { createReleaseService } from "./src/releases.mjs";
import { createServer } from "./src/server.mjs";

const config = loadConfig();
const problems = validateConfig(config);
if (problems.length > 0) {
  for (const problem of problems) console.error(`✗ ${problem}`);
  console.error("\nSunucu başlatılmadı. .env.example dosyasını örnek alın.");
  process.exit(1);
}

if (!config.publicBaseUrl) {
  console.warn(
    "! PUBLIC_BASE_URL tanımlı değil; indirme adresleri isteğin Host başlığından üretilecek.",
  );
} else if (!config.publicBaseUrl.startsWith("https://")) {
  console.warn(
    "! PUBLIC_BASE_URL HTTP; bu yalnızca yerel geliştirme içindir. Üretimde HTTPS kullanın.",
  );
}

const github = new GitHubClient({
  token: config.githubToken,
  repo: config.githubRepo,
  apiBase: config.apiBase,
});
const service = createReleaseService({ github, config });
const server = createServer({ config, service });

server.listen(config.port, "0.0.0.0", () => {
  console.log(`dot-update-api :${config.port} üzerinde çalışıyor (repo: ${config.githubRepo})`);
});

function shutdown(signal) {
  console.log(`\n${signal} alındı; sunucu kapatılıyor…`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
