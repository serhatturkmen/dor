# Güvenli otomatik güncelleme sistemi

Bu projede güncellemeler Tauri v2'nin resmî updater eklentisiyle yapılır. İstemci
GitHub'a doğrudan bağlanmaz; gizli release deposuna erişen tek bileşen **Update
API** sunucusudur.

```
Tauri masaüstü uygulaması
        │  HTTPS  (platform + mimari + sürüm)
        ▼
Update API sunucusu              ← GitHub token yalnızca burada
        │  GitHub REST API
        ▼
Gizli GitHub Release deposu
```

## Bileşenler

| Dosya | Görev |
|---|---|
| `src-tauri/src/updater.rs` | Tauri updater'ı çağırır, platform doğrular, SHA-256'yı karşılaştırır, ilerleme olayı yayınlar. |
| `src-tauri/src/commands.rs` | `update_check` / `update_apply` komutlarını güvenli akışa yönlendirir. |
| `src-tauri/tauri.conf.json` | Updater uç noktası ve **public** imza anahtarı. |
| `src-tauri/tauri.updater.conf.json` | Yalnızca release derlemesinde açılan `createUpdaterArtifacts`. |
| `server/` | Update API (Node.js, bağımlılıksız). |
| `.github/workflows/release.yml` | İmzalı Windows/Linux paketlerini derler ve gizli release deposuna yükler. |
| `scripts/checksums.mjs` | `SHA256SUMS.txt` üretir. |
| `src/App.tsx` | Açılışta/elle kontrol, indirme yüzdesi, kurulum ve yeniden başlatma. |

## Güvenlik zinciri

1. İstemci yalnızca **HTTPS** Update API adresine bağlanır.
2. Sunucu, gizli release deposundaki en yüksek kararlı sürümü seçer.
3. Sunucu platforma (`windows` / `linux`), mimariye (`x86_64` / `aarch64`) ve
   uygulamanın kurulduğu paket türüne (`nsis` / `msi` / `appimage` / `deb` /
   `rpm`) uyan dosyayı ve `<paket>.sig` imzasını bulur. İmzasız paket sunulmaz.
4. Sunucu, `SHA256SUMS.txt` içinden paketin SHA-256 özetini okur.
5. İndirme adresi kısa ömürlü HMAC imzasıyla üretilir; GitHub token'ı istemciye
   hiçbir zaman gönderilmez.
6. İstemci, dönen `target` alanının kendi platformuyla eşleştiğini, indirme
   adresinin aynı sunucuya ait olduğunu ve SHA-256'nın 64 hex karakter olduğunu
   doğrular.
7. Tauri paketi indirirken **dijital imzayı** doğrular. İmza doğrulanmadan
   baytlar Rust'a teslim edilmez.
8. Rust ayrıca indirilen baytların SHA-256'sını sunucunun bildirdiği değerle
   karşılaştırır. Uyuşmazsa kurulum yapılmaz.
9. `Update::install` imzayı bir kez daha doğrular ve kurulumu başlatır.
10. Windows'ta NSIS/MSI kurulumu uygulamayı kapatıp yeniden açar; Linux'ta kurulum
    sonrası uygulama yeniden başlatılır.

SHA-256 tek başına güven kaynağı değildir; dijital imzanın yerine geçmez.
İkisi birlikte kullanılır. `dangerousInsecureTransportProtocol`,
`dangerousAcceptInvalidCerts` gibi güvenlik açan ayarlar kullanılmaz.

## 1. İmzalama anahtarları

Bir kez üretin ve **private** anahtarı asla depoya/uygulamaya koymayın:

```bash
npm run tauri signer generate -- -w ~/.tauri/dot-orkestraci.key
```

Komut bir parola sorar ve iki dosya oluşturur:

- `~/.tauri/dot-orkestraci.key` — private key (yalnızca sizin ve Actions secret'larının erişimi olmalı)
- `~/.tauri/dot-orkestraci.key.pub` — public key

`~/.tauri/dot-orkestraci.key.pub` içeriğini `src-tauri/tauri.conf.json`
dosyasındaki `plugins.updater.pubkey` alanına yapıştırın. Depodaki değer
**yer tutucudur**; kendi public key'inizle değiştirilmeden imza doğrulaması
başarılı olmaz.

> Private key kaybolursa mevcut kullanıcılara yeni güncelleme yayınlayamazsınız.
> Anahtarı ve parolayı güvenli bir yerde yedekleyin.

## 2. GitHub Actions Secrets ve Variables

Depo → **Settings → Secrets and variables → Actions**:

### Secrets

| Ad | İçerik |
|---|---|
| `TAURI_SIGNING_PRIVATE_KEY` | Private key dosyasının **içeriği** (veya dosya yolu; CI için içerik önerilir). |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Anahtar üretirken verdiğiniz parola. Parolasız anahtarda boş bırakılabilir. |
| `RELEASES_REPO_TOKEN` | Release deposu farklı bir **private** depoysa: o depoya `Contents: write` yetkili fine-grained PAT. Aynı depoysa gerekmez. |

### Variables

| Ad | İçerik |
|---|---|
| `UPDATE_SERVER_URL` | Update API'nin dış HTTPS adresi, örn. `https://updates.ornek.com`. Derleme sırasında uygulamaya gömülür; Ayarlar'daki alan boşsa bu kullanılır. |
| `RELEASES_REPO` | Release deposu `owner/repo`. Boşsa kaynak depo kullanılır. Ayrı ve **private** bir depo kullanacaksanız depoda en az bir commit (ör. boş bir `README.md`) bulunmalıdır; aksi hâlde GitHub etiket oluşturamaz. |

`UPDATE_SERVER_URL` verilmezse uygulama çalışma zamanında Ayarlar → Güncelleme →
Sunucu adresi alanından okur. Bu alan da boşsa kontrol anlaşılır bir hata verir.

## 3. Update API'yi yayınlama

Sunucu yalnızca Node.js 20+ ve standart kütüphaneleri kullanır; `npm install`
gerekmez.

### Ortam değişkenleri

```bash
GITHUB_TOKEN=<release deposuna Contents:read yetkili token>
GITHUB_REPO=owner/private-releases
DOWNLOAD_SECRET=<en az 32 karakter rastgele değer>
PUBLIC_BASE_URL=https://updates.ornek.com
PORT=8787
TRUST_PROXY=1
DOWNLOAD_URL_TTL_SECONDS=600
RELEASE_CACHE_TTL_SECONDS=60
CHECKSUMS_ASSET=SHA256SUMS.txt
```

`DOWNLOAD_SECRET` üretmek için:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### Docker ile

```bash
cd server
docker build -t dot-update-api .
docker run -d --name dot-update-api --restart unless-stopped \
  -p 8787:8787 \
  -e GITHUB_TOKEN=... \
  -e GITHUB_REPO=owner/private-releases \
  -e DOWNLOAD_SECRET=... \
  -e PUBLIC_BASE_URL=https://updates.ornek.com \
  -e TRUST_PROXY=1 \
  dot-update-api
```

Önüne TLS sonlandıran bir ters proxy (Caddy, Nginx, Cloudflare Tunnel) koyun.
`/healthz` sağlık kontrolüdür. Render/Fly.io/Railway gibi platformlarda aynı
ortam değişkenlerini tanımlayıp Dockerfile'ı göstermeniz yeterlidir.

### Doğrulama

```bash
curl -i https://updates.ornek.com/healthz
curl -i "https://updates.ornek.com/v1/update/linux/x86_64/appimage/1.0.0"
curl -i "https://updates.ornek.com/v1/update/windows/x86_64/nsis/1.0.0"
```

Güncelleme varsa `200` ve içinde `version`, `url`, `signature`, `sha256` olan
JSON döner. Sürüm güncelse `204` döner. Yanlış platform `400`, imza/süre hatası
indirme sırasında `403`, eksik SHA-256 `503` olur.

## 4. Release hazırlama

1. Sürümü artırın:
   ```bash
   npm run version:bump 1.0.21
   ```
2. `src/releases.ts` içine sürüm notunu ekleyin.
3. Değişiklikleri commit edin.
4. Etiketi oluşturup push edin:
   ```bash
   npm run release
   ```
   Bu komut yalnızca `v1.0.21` etiketini push eder; CI paketleri üretir.

CI şunları yapar:

- Ubuntu'da `AppImage` + `deb`, Windows'ta `NSIS` + `MSI` derler.
- `TAURI_SIGNING_PRIVATE_KEY` ile her paket için `.sig` imzası üretir.
  Uygulama ikilisi her paket türü için ayrıca "bundle type" bilgisiyle
  damgalanır; istemci doğru paket türünü ister.
- İki platformun artefaktlarını toplar.
- `SHA256SUMS.txt` üretir.
- Hepsini `RELEASES_REPO` (veya kaynak depo) altında tek GitHub Release'e yükler.

Sunucu ilk istekte release listesini 60 saniye önbelleğe alır; yeni release
sonrası en geç bir dakika içinde görünür.

> **İlk geçiş notu:** Güncelleme eklentisi bu sürümle geldiği için, mevcut
> kurulumlar (1.0.20 ve öncesi) yeni sürümü otomatik indiremez. Kullanıcılar
> updater içeren ilk sürümü bir kez elle kurmalıdır; sonraki sürümler otomatik
> gelir. Kullanıcının kurulu paket türü (AppImage / deb / NSIS) güncelleme
> boyunca korunur.

> **Önemli:** Yerel `npm run app:build` komutu imzalama anahtarı istemez.
> İmzalı güncelleme artefaktı üretmek için:
> ```bash
> TAURI_SIGNING_PRIVATE_KEY="$(cat ~/.tauri/dot-orkestraci.key)" \
> TAURI_SIGNING_PRIVATE_KEY_PASSWORD="..." \
> npm run tauri build -- --bundles appimage,deb \
>   --config src-tauri/tauri.updater.conf.json
> ```
>
> `npm run release -- --local` da imzalı derleme yapar; paketlerle birlikte
> `.sig` imzalarını ve `SHA256SUMS.txt` dosyasını yükler. `TAURI_SIGNING_PRIVATE_KEY`
> tanımlı değilse veya `.sig` üretilmezse release oluşturulmaz. Yerel mod yalnızca
> üzerinde çalıştığınız platformun paketlerini ürettiği için release'i varsayılan
> olarak **ön sürüm (prerelease)** işaretler; kararlı kanal bunu görmez. Kararlı
> yayın için `--stable` ekleyin, ancak eksik platform paketleri oluşacağından
> üretimde CI kullanın. Etiket push edildiğinde CI de tetiklenir; yalnızca yerel
> yayın istiyorsanız `--no-push` ekleyin. Release deposu kaynak depodan farklıysa
> `--repo=owner/private-releases` vermeyi unutmayın (sunucudaki `GITHUB_REPO` ile
> aynı olmalı).

## 5. Uygulama tarafı

- Açılışta `updateAutoCheck` açıksa sessizce kontrol edilir.
- Sağ üstteki ↻ düğmesi elle kontrolü başlatır.
- Yeni sürüm varsa düğme yeşil indirme okuna döner.
- Tıklanınca paket indirilir; düğmede yüzde görünür.
- İmza + SHA-256 doğrulanır, kurulum yapılır ve uygulama yeniden başlar.
- Hatalar kısa bildirim olarak gösterilir; hiçbir doğrulama atlanmaz.
- Ayarlar → Güncelleme bölümünde sunucu adresi ve açılışta kontrol seçeneği
  bulunur. Git modu yalnızca geliştirici içindir.

## 6. Test

### Sunucu birim testleri

```bash
node --test server/test/*.test.mjs
```

Bu testler sürüm karşılaştırma, platform/mimari seçimi, imza/süre doğrulaması,
`SHA256SUMS` ayrıştırma ve gerçek HTTP akışını (200/204/400/403/503) kapsar.
GitHub'a ağ erişimi gerektirmez.

### Gerçek release ile uçtan uca test

1. Bir test sürümü yayınlayın (`1.0.21` gibi) ve CI'nin yeşil olduğunu doğrulayın.
2. Release içinde şu dosyalar olmalı:
   - `..._amd64.AppImage`, `..._amd64.AppImage.sig`
   - `..._amd64.deb`, `..._amd64.deb.sig`
   - `..._x64-setup.exe`, `..._x64-setup.exe.sig`
   - `SHA256SUMS.txt`
3. Sunucuyu çalıştırıp `curl` ile metadata'yı kontrol edin.
4. Kurulu uygulamada Ayarlar → Güncelleme → Sunucu adresi'ni girin.
5. Sağ üstteki ↻ düğmesine basın; yeni sürüm görünmeli.
6. İndirme okuna basın; yüzde ilerlemeli, kurulum sonrası uygulama açılmalı.
7. Negatif testler:
   - `SHA256SUMS.txt` içinden bir satırı silip sunucuyu yeniden başlatın →
     metadata `503` dönmeli, güncelleme sunulmamalı.
   - İmza varlığını silin → `503`.
   - İndirme adresindeki `sig` parametresini bozun → `403`.
   - `current_version` değerini güncel sürüme eşitleyin → `204`.

### Yerel sunucu

```bash
cd server
cp .env.example .env
# .env dosyasını doldurun
node --env-file=.env index.mjs
```

## 7. Gelecekte lisans / cihaz doğrulaması

Sunucu tarafındaki tüm uç noktalar tek bir `createServer` katmanından geçer.
Lisans/cihaz doğrulaması eklemek için istek işleyicisine bir `authorize(req)`
adımı eklemek yeterlidir; istemci tarafında `UpdaterBuilder::header` ile bir
cihaz belirteci gönderilebilir. Bu belirteç sabit olarak uygulamaya gömülmemeli,
kullanıcı girişi/lisans akışından alınmalıdır. Mevcut mimaride API herkese
açıktır; indirme dosyaları yalnızca kısa ömürlü HMAC adresleriyle erişilebilir.

## 8. Sizden gereken bilgiler

Bu depoda bilinçli olarak **uydurulmamış** değerler:

- Update API'nin gerçek HTTPS adresi (`UPDATE_SERVER_URL`)
- Release deposunun `owner/repo` değeri (`RELEASES_REPO` ve sunucuda `GITHUB_REPO`)
- GitHub token'ı (sunucuda `GITHUB_TOKEN`; repoya commit edilmez)
- `DOWNLOAD_SECRET`
- Üretilmiş public/private imza anahtarları ve parolası
