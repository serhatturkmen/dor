# dot-update-api

Gizli GitHub Release'lerini Tauri updater'ına açan küçük HTTPS servisi.
GitHub token'ı yalnızca bu süreçte bulunur; istemciye ne token ne de doğrudan
GitHub adresi verilir.

## Uç noktalar

| Yol | Açıklama |
|---|---|
| `GET /healthz` | Sağlık kontrolü |
| `GET /v1/update/:target/:arch/:bundle/:currentVersion` | Tauri dinamik updater protokolü. Güncelleme yoksa `204`. |
| `GET /v1/download?asset=&exp=&sig=` | HMAC imzalı, süreli paket indirme proxy'si |

## Gereksinimler

- Node.js 20+
- Gizli release deposuna `Contents: read` yetkili GitHub token'ı
- HTTPS sonlandıran ters proxy (Caddy/Nginx/Cloudflare) veya platform TLS'i

Bağımlılık yoktur; `npm install` gerekmez.

## Yerel çalıştırma

```bash
cp .env.example .env
# .env içindeki değerleri doldurun
node --env-file=.env index.mjs
```

`.env` dosyası `.gitignore` kapsamındadır.

## Docker

```bash
docker build -t dot-update-api .
docker run -d --restart unless-stopped -p 8787:8787 --env-file .env dot-update-api
```

## Ters proxy örneği (Caddy)

```caddyfile
updates.example.com {
    reverse_proxy 127.0.0.1:8787
}
```

`TRUST_PROXY=1` ve `PUBLIC_BASE_URL=https://updates.example.com` ayarlayın.

## Test

```bash
node --test test/*.test.mjs
```

## Token yetkileri

Fine-grained PAT:

- Repository access: yalnızca release deposu
- Permissions → Contents: **Read-only**

Token'ı depoya, workflow dosyasına veya istemciye koymayın. Rotasyon gerekiyorsa
sunucuyu yeni token'la yeniden başlatın.
