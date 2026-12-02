/**
 * GitHub API istemcisi.
 *
 * Token yalnızca burada kullanılır ve hiçbir yanıta/loga yazılmaz.
 */
import { Readable } from "node:stream";

export class GitHubError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = "GitHubError";
    this.status = status;
  }
}

export class GitHubClient {
  constructor({
    token,
    repo,
    apiBase = "https://api.github.com",
    fetchImpl = fetch,
    requestTimeoutMs = 20_000,
    downloadTimeoutMs = 15 * 60_000,
  }) {
    this.token = token;
    this.repo = repo;
    this.apiBase = apiBase.replace(/\/+$/, "");
    this.fetchImpl = fetchImpl;
    this.requestTimeoutMs = requestTimeoutMs;
    this.downloadTimeoutMs = downloadTimeoutMs;
  }

  headers(extra = {}) {
    return {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "dot-orkestraci-update-server",
      Authorization: `Bearer ${this.token}`,
      ...extra,
    };
  }

  async request(path, init = {}) {
    const timeoutMs = init.timeoutMs ?? this.requestTimeoutMs;
    const { timeoutMs: _ignored, ...rest } = init;
    const response = await this.fetchImpl(`${this.apiBase}${path}`, {
      ...rest,
      headers: this.headers(rest.headers),
      // Yavaş/asılı GitHub istekleri sunucuyu kilitlemesin.
      signal: rest.signal ?? AbortSignal.timeout(timeoutMs),
    });
    return response;
  }

  async json(path) {
    const response = await this.request(path);
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new GitHubError(
        `GitHub isteği başarısız (${response.status}): ${body.slice(0, 300)}`,
        response.status,
      );
    }
    return response.json();
  }

  /** Küçük metin varlıkları (imza, sha256 listesi) için. */
  async textAsset(assetId) {
    const response = await this.request(`/repos/${this.repo}/releases/assets/${assetId}`, {
      headers: { Accept: "application/octet-stream" },
      redirect: "follow",
    });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new GitHubError(
        `Varlık okunamadı (${response.status}): ${body.slice(0, 200)}`,
        response.status,
      );
    }
    return response.text();
  }

  /** Büyük ikili varlıkları akış olarak açar. */
  async streamAsset(assetId) {
    const response = await this.request(`/repos/${this.repo}/releases/assets/${assetId}`, {
      headers: { Accept: "application/octet-stream" },
      redirect: "follow",
      // İndirme akışı metadata isteğinden uzun sürebilir.
      timeoutMs: this.downloadTimeoutMs,
    });
    if (!response.ok || !response.body) {
      const body = await response.text().catch(() => "");
      throw new GitHubError(
        `Varlık indirilemedi (${response.status}): ${body.slice(0, 200)}`,
        response.status,
      );
    }
    return {
      stream: Readable.fromWeb(response.body),
      contentLength: response.headers.get("content-length"),
      contentType: response.headers.get("content-type") ?? "application/octet-stream",
    };
  }
}
