# Dot Orkestraci Robot

Claude Code oturumlarını taşınabilir/boyutlandırılabilir kartlar hâlinde yöneten Linux masaüstü uygulaması.

![Teknoloji](https://img.shields.io/badge/Tauri-2-24C8DB) ![React](https://img.shields.io/badge/React-19-61DAFB) ![Rust](https://img.shields.io/badge/Rust-stable-000000)

## Neler yapıyor?

- **Kart panosu** — her Claude Code oturumu bir kart. Kartlar sürüklenir, köşesinden boyutlandırılır, konum ve boyut kalıcı saklanır. Kartlar tuval sınırları içinde kalır; kenarlarda ~1 cm dış boşluk korunur. Pano yalnızca kartlar ekrana sığmadığında kaydırılır.
- **Sayfalar** — üstteki sekme çubuğundan sınırsız sayfa; her sayfa kendi kartlarıyla ayrı bir anasayfa, sekmelerde kart sayısı görünür.
- **Hızlı başlatma** — ana sayfanın altındaki kutuya yazıp Enter'a basınca yeni bir oturum kartı açılır ve mesaj ona gönderilir; model seçici kutunun yanındadır.
- **Sohbet penceresi** — karta çift tıklayınca geçmiş mesajlar (araç çağrıları dâhil) yüklenir, yeni mesaj yazıp gönderebilirsin. Mesaj kutusunun yanındaki seçiciden oturumun modelini değiştirebilirsin (varsayılan, sağlayıcı modelleri, Claude takma adları veya özel model adı).
- **Gerçek `claude` süreci** — mesajlar `claude -p … --output-format stream-json` ile çalışır, yanıt canlı olarak akar.
- **Üst şerit** — uygulama simgesi, saat/tarih, kalan kullanım oranı, toplam çıktı sayısı ve ayarlar.
- **İçe aktarma** — `~/.claude/projects` altındaki mevcut oturumlar taranıp panoya eklenebilir.
- **Silme** — kart menüsünden ya da sohbet penceresindeki çöp kutusundan: *Sadece panodan kaldır* (geçmiş korunur) veya *Geçmişiyle birlikte sil* (transkript dosyası da silinir, onay ister). Kartın sağ üstündeki çöp kutusu da onay penceresini açar.
- **Güncelleme** — sağ üstteki ↻ butonu sürümü kontrol eder; manifest modunda yeni `.deb` indirilip `pkexec` ile kurulur, git modunda depo `git pull --ff-only` ile güncellenir.
- **Türkçe arayüz**, koyu/açık tema.

## Kurulum

### Hazır paket (.deb)

Depoyu derledikten sonra oluşan paketle kurulum yapabilirsin:

```bash
sudo apt install "./src-tauri/target/release/bundle/deb/Dot Orkestraci Robot_1.0.0_amd64.deb"
```

`apt` yerine `dpkg` kullanacaksan eksik bağımlılıkları da tamamla:

```bash
sudo dpkg -i "src-tauri/target/release/bundle/deb/Dot Orkestraci Robot_1.0.0_amd64.deb"
sudo apt -f install
```

Paket şunları kurar:

| Ne | Yer |
|---|---|
| Çalıştırılabilir dosya | `/usr/bin/dot-orkestraci` |
| Uygulama menüsü kısayolu | `Dot Orkestraci Robot` |
| Simgeler | `/usr/share/icons/hicolor/…/apps/dot-orkestraci.png` |

Bağımlılıklar pakette tanımlıdır: `libwebkit2gtk-4.1-0`, `libgtk-3-0`.

Başlatmak için uygulama menüsünden **Dot Orkestraci Robot**'u seç veya terminalde:

```bash
dot-orkestraci
```

Kaldırmak için:

```bash
sudo apt remove dot-orkestraci-robot
```

Kartlar ve ayarlar `~/.config/dot-orkestraci/` altında kalır; tamamen temizlemek için bu klasörü de sil.

### Kaynaktan çalıştırma

Aşağıdaki **Gereksinimler** bölümünü tamamladıktan sonra:

```bash
npm install
npm run app
```

### İlk çalıştırma

- `claude` CLI kurulu ve giriş yapılmış olmalı (`claude` → `/login`) **veya** Ayarlar → **Sağlayıcı** sekmesinden bir API adresi/belirteç girilmeli.
- `~/.claude/projects` altında oturum varsa ilk açılışta otomatik içe aktarılır; yoksa **Yeni Oturum** ile başla.
- `claude` farklı bir yerdeyse Ayarlar → **Genel** → *Çalıştırılabilir dosya yolu* alanına tam yolu yaz.

## Gereksinimler

| Bileşen | Sürüm |
|---|---|
| Node.js | ≥ 20 |
| Rust | stable (rustup) |
| WebKitGTK geliştirme paketleri | `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libsoup-3.0-dev` |
| Claude Code CLI | `claude` (PATH'te veya `~/.local/bin/claude`) |

Debian/Ubuntu için:

```bash
sudo apt install libwebkit2gtk-4.1-dev libsoup-3.0-dev libgtk-3-dev \
  build-essential libssl-dev librsvg2-dev
```

### sudo olmadan derleme (bu makine için)

Sudo şifresi yoksa gerekli `-dev` paketleri indirilip `~/.local/sysroot` içine açılabilir;
çalışma zamanı kütüphaneleri zaten sistemde kurulu olduğu için bu yeterlidir:

```bash
./scripts/setup-local-sysroot.sh     # bir kez
source ~/.local/sysroot/env.sh       # her terminalde
./scripts/build.sh                   # veya: npm run app
```

## Geliştirme

```bash
npm install
npm run app        # tauri dev (Vite + Rust)
```

Yalnızca arayüzü tarayıcıda görmek için (demo verisiyle çalışır):

```bash
npm run dev        # http://localhost:1420
```

Tarayıcı modunda `claude` çağrılmaz; sahte bir akış simüle edilir ve durum `localStorage`'a yazılır.

### Sahte Claude CLI ile uçtan uca sınama

Gerçek CLI'de oturum açmadan mesaj gönderme/akış/geçmiş akışını denemek için:

```bash
chmod +x scripts/mock-claude.py
```

Ayarlar → **Genel** → *Çalıştırılabilir dosya yolu* alanına bu betiğin tam yolunu yaz
(`…/dor/scripts/mock-claude.py`). Betik `stream-json` çıktısı üretir ve
`~/.claude/projects` altına gerçek formatlı transkript yazar; böylece geçmiş ve içe aktarma da çalışır.

## Derleme / paketleme

```bash
npm run build          # ön yüzü derle
npm run app:build      # .deb üretir (src-tauri/target/release/bundle/deb)
npm run icons          # assets/logo.svg'den uygulama simgelerini yeniden üret
```

AppImage da istersen `src-tauri/tauri.conf.json` içindeki `bundle.targets` alanına `"appimage"` ekle.

## Nasıl çalışıyor?

### Mesaj gönderme

Yeni oturumda:

```bash
claude -p --input-format stream-json --output-format stream-json --verbose \
  --include-partial-messages --permission-prompts host \
  --session-id <uuid> --model <model> --permission-mode <mod>
```

Mesaj, süreç başladıktan sonra stdin'e tek satır `stream-json` olarak yazılır:

```json
{"type":"user","message":{"role":"user","content":[{"type":"text","text":"<mesaj>"}]}}
```

Devam eden oturumda aynı komut `--resume <uuid>` ile çalışır. Transkript dosyası varsa `--resume`, yoksa `--session-id` kullanılır.

Süreç, tur bitene kadar stdin'i açık tutar; `result` olayı gelince stdin kapatılır ve Claude temiz biçimde çıkar.

### Araç izinleri (onaylar)

İzin gerektiren bir araç çağrısı olduğunda CLI, stdin akışı üzerinden bir
`can_use_tool` kontrol isteği gönderir. Uygulama bunu `permission_request`
olayına çevirir ve ekranda bir onay penceresi açar:

| Seçenek | CLI'ye giden yanıt |
|---|---|
| **Bu kez izin ver** | `{"behavior":"allow","updatedInput":…}` |
| **Her zaman izin ver** | `allow` + CLI'nin önerdiği `updatedPermissions` (varsa) |
| **Reddet** | `{"behavior":"deny","message":…}` (gerekçe isteğe bağlı) |

Onay penceresi, sohbet penceresi kapalı olsa bile ekranda görünür; karar verilene
kadar süreç bekler. `Durdur` seçilirse süreç stdin'iyle birlikte kapatılır.

> `bypassPermissions` veya `dontAsk` modlarında CLI zaten onay istemez; `acceptEdits`
> modunda dosya düzenlemeleri otomatik kabul edilir, ancak Bash gibi araçlar için
> onay penceresi çıkar.

`stream-json` çıktısındaki olaylar `runner://event` kanalıyla arayüze iletilir:

| Olay | Anlamı |
|---|---|
| `started` | süreç başladı |
| `init` | model / izin modu bilgisi |
| `delta` | akan metin |
| `tool` | araç çağrısı (Read, Bash, …) |
| `permission_request` | arayüzde onay bekleyen araç izni (`requestId`, `tool`, `input`, `suggestions`) |
| `assistant` | tamamlanmış asistan mesajı |
| `result` | tur bitti (token kullanımı, maliyet) |
| `stderr` / `error` / `exit` | hata ve kapanış |

### Farklı AI sağlayıcısı (proxy / uyumlu API)

Claude Code, `ANTHROPIC_*` ortam değişkenleriyle başka bir sağlayıcıya yönlendirilebilir. Ayarlar → **Sağlayıcı** sekmesi bu değişkenleri alan alan düzenlemeni sağlar:

| Alan | Değişken |
|---|---|
| API adresi | `ANTHROPIC_BASE_URL` |
| Kimlik doğrulama belirteci | `ANTHROPIC_AUTH_TOKEN` |
| Ana model | `ANTHROPIC_MODEL` |
| Opus / Sonnet / Haiku modeli | `ANTHROPIC_DEFAULT_OPUS_MODEL`, `…_SONNET_MODEL`, `…_HAIKU_MODEL` |
| Alt ajan modeli | `CLAUDE_CODE_SUBAGENT_MODEL` |
| Gereksiz trafiği kapat | `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` |
| Kart modelini yok say | `--model` gönderilmez, `ANTHROPIC_MODEL` kullanılır |

Hazır ayarlar alanları doldurur (Anthropic resmî veya Evren LLM API); **Kaydet**'e basmadan etkinleşmez. Boş bırakılan alan Claude Code'un kendi varsayılanını kullanır. Ek/özel değişkenler aynı sekmedeki JSON alanından girilebilir.

Değişkenler her mesajda yeni başlatılan `claude` sürecine ve *Terminalde sürdür* ile açılan terminale aktarılır. Belirteç `state.json` içinde düz metin saklanır; dosya izni `600`'dür.

### Geçmiş

`~/.claude/projects/<kodlanmış-klasör>/<oturum-uuid>.jsonl` dosyaları okunur. Klasör adı, çalışma dizinindeki alfanümerik olmayan karakterler `-` yapılarak üretilir.

### Kalan kullanım

Anthropic kullanım API'si kullanılmaz. Yerel modda bugünkü transkriptlerdeki `usage` alanları toplanır ve ayarlardaki **günlük token bütçesine** oranlanır. Alternatif olarak Ayarlar → Kullanım bölümünden bir kabuk komutu tanımlayıp çıktısını rozet ipucunda gösterebilirsin.

## Dosya konumları

| Ne | Yer |
|---|---|
| Uygulama durumu (kartlar, ayarlar) | `~/.config/dot-orkestraci/state.json` |
| Claude transkriptleri | `~/.claude/projects/` |
| Ortam değişkeni ile geçersiz kılma | `DOT_ORKESTRACI_CONFIG`, `DOT_CLAUDE_PROJECTS_DIR`, `CLAUDE_BIN` |

## Güncelleme

Sağ üstteki ↻ butonu (Ayarlar'ın solunda) güncelleme penceresini açar. Kaynak **Ayarlar → Güncelleme** sekmesinden seçilir:

| Mod | Ne yapar |
|---|---|
| **Kapalı** | Kontrol yapılmaz; buton yalnızca mevcut sürümü gösterir. |
| **Manifest (.deb)** | Manifest adresindeki JSON okunur; yeni sürüm varsa `.deb` indirilip `pkexec apt-get install` ile kurulur. |
| **Git deposu** | Depo klasöründe `git fetch` yapılır, `origin/<dal>` ile karşılaştırılır; **Git'ten çek** `git pull --ff-only` çalıştırır. |

Manifest biçimi:

```json
{
  "version": "1.1.0",
  "url": "https://ornek/dot-orkestraci-1.1.0.deb",
  "notes": "Değişiklik notları",
  "published": "2026-11-01"
}
```

- **Açılışta kontrol et** açıksa uygulama açılırken bir kez kontrol edilir ve yeni sürüm varsa butonda nokta rozeti görünür.
- Git modunda çekme yalnızca kaynak kodu günceller; yeni sürümü kullanmak için `npm run app:build` ile yeniden derleyip kurmak gerekir. Tam otomatik *çek → derle → kur* akışı ileride eklenecek.
- Git modunda çalışma ağacında kaydedilmemiş değişiklik varsa çekme reddedilir.

## Silme

İki seviye vardır:

| Seçenek | Ne yapar |
|---|---|
| **Panodan kaldır** | Kartı uygulamadan kaldırır. `~/.claude/projects` altındaki transkript durur; *İçe aktar* ile geri gelir. |
| **Geçmişiyle birlikte sil** | Kartı kaldırır **ve** transkript `.jsonl` dosyasını diskten siler. Onay ister, geri alınamaz. |

- Kart sağ tık menüsü → *Panodan kaldır* / *Oturumu tamamen sil…*
- Sohbet penceresi başlığındaki çöp kutusu → onay penceresi (Vazgeç / Sadece panodan kaldır / Geçmişiyle birlikte sil)
- Çalışan bir oturum silinirse önce süreç durdurulur.

## Sayfalar (pagination)

Pano üstündeki sekme çubuğundan birden fazla sayfa yönetilir. Her sayfa ayrı bir anasayfadır: kendi kartları, kendi yerleşimi.

| Eylem | Nasıl |
|---|---|
| Sayfa değiştir | Sekmeye tıkla veya ‹ › okları |
| Yeni sayfa | `+` düğmesi (sıradaki boş temayla açılır) |
| Yeniden adlandır | Sekmeye çift tıkla veya ⋯ → *Sayfayı yeniden adlandır* |
| Tema değiştir | ⋯ → *Sayfa teması* (Mor, Camgöbeği, Yeşil, Amber, Gül, Gri) |
| Sayfa sil | ⋯ → *Sayfayı sil* (yalnızca boş sayfalar; en az bir sayfa kalır) |
| Kartı başka sayfaya taşı | Karta sağ tık → *Sayfaya taşı* → hedef sayfa |

Sayfa şeridi üst çubuğun hemen altında, tuvalin dışında durur; sekmelerde sayfa rengi ve kart sayısı görünür. Sayfa teması hem sekmeye hem tuvalin üst tonuna yansır.

- Kartlar bulundukları sayfada kalır; sol alt köşedeki hızlı kutu ve *Yeni oturum* aktif sayfaya ekler.
- Kartlar sayfa ortasına göre hizalanır; içerik ekrana sığdığı sürece kaydırma çubuğu çıkmaz, sığmadığında tuval büyür ve kaydırılır.
- Kartlar tuval alanının dışına çıkamaz: sürükleme ve boyutlandırma kenarlarda durur, dış boşluk ≈1 cm (38 px) korunur.
- **Izgara hizası** — sürükleme ve boyutlandırma 32 px'lik nokta ızgarasına oturur (Ayarlar → Genel → *Izgara aralığı*). Boyutlar da ızgara adımının katıdır; yeniden boyutlandırma kare kare ilerler.
- **Kartları hizala** — sayfa menüsünden (⋯) tek tıkla aktif sayfadaki kartlar okuma sırasına göre nizami satır/sütun düzenine dizilir.
- Sekmelerde her sayfanın kart sayısı görünür; alt bilgi çubuğunda `2/3 sayfa` gibi konum yazar.
- Eski (sayfasız) `state.json` ilk açılışta otomatik olarak tek sayfaya taşınır.

## Klavye kısayolları

| Kısayol | İşlev |
|---|---|
| `←` `→` `↑` `↓` | Kartlar arasında gezin (ilk basış ilk kartı seçer) |
| `Enter` | Seçili kartın sohbetini aç |
| `Esc` | Kart seçimini bırak / açık pencereyi kapat |
| `Ctrl+N` | Yeni oturum |
| `Ctrl+,` | Ayarlar |
| `Enter` / `Shift+Enter` | Mesajı gönder / yeni satır |
| `/` | Giriş kutusunda komut listesini aç |
| `↑` / `↓` | Komut listesinde gezin |
| `Tab` / `Enter` | Seçili komutu uygula |

## Eğik çizgi komutları

Gerek ana sayfadaki hızlı kutuda gerek sohbet penceresindeki mesaj alanında `/` ile başlayınca, input'un **üstünde** komut listesi açılır.

- Yazmaya devam ettikçe filtre daralır (`/co` → `/compact`, `/context`, `/cost`, `/config`).
- `↑` `↓` ile gezin, `Tab` veya `Enter` ile uygula, `Esc` ile kapat.
- Komut seçilince metin `"/komut "` olarak yerleşir; argüman gerekiyorsa imleç ardına geçer (ör. `/model glm-5.3`).
- Sohbet penceresinde `Esc` önce yalnızca listeyi kapatır; pencere açık kalır.
- Komut girdileri sohbette sade görünür (`/model`, `/model glm-5.3`); XML sarmalayıcıları temizlenir ve komut çıktısı (ör. `Current model: …`) yanıt balonu olarak gösterilir.
- Komutlar `/help`, `/clear`, `/compact`, `/context`, `/cost`, `/usage`, `/model`, `/status`, `/permissions`, `/config`, `/init`, `/memory`, `/add-dir`, `/agents`, `/mcp`, `/hooks`, `/ide`, `/todos`, `/resume`, `/rewind`, `/export`, `/review`, `/doctor`, `/login`, `/logout`, `/exit` ve daha fazlası.

## Sorun giderme

- **"Claude başlatılamadı"** — Ayarlar → Genel → *Sına* ile yolu doğrula. Gerekirse tam yolu yaz.
- **"Not logged in · Please run /login"** — `claude` CLI oturum açmamış. Terminalde `claude` çalıştırıp giriş yap.
- **Kart görünmüyor** — `~/.claude/projects` boş olabilir; *İçe aktar* ile taramayı yenile.
- **Derleme `webkit2gtk-4.1` bulamıyor** — yukarıdaki `apt install` komutunu çalıştır.

## Lisans

MIT
