# Dot Orkestraci Robot

Dot Orkestraci Robot

![Teknoloji](https://img.shields.io/badge/Tauri-2-24C8DB) ![React](https://img.shields.io/badge/React-19-61DAFB) ![Rust](https://img.shields.io/badge/Rust-stable-000000)

## Neler yapıyor?

- **Kart panosu** — her Claude Code oturumu bir kart. Kartlar sürüklenir, köşesinden boyutlandırılır, konum ve boyut kalıcı saklanır. Kartlar tuval sınırları içinde kalır; kenarlarda ~1 cm dış boşluk korunur. Pano yalnızca kartlar ekrana sığmadığında kaydırılır.
- **Sayfalar** — üstteki sekme çubuğundan sınırsız sayfa; her sayfa kendi kartlarıyla ayrı bir anasayfa, sekmelerde kart sayısı görünür.
- **Hızlı başlatma** — ana sayfanın altındaki kutuya yazıp Enter'a basınca yeni bir oturum kartı açılır ve mesaj ona gönderilir. Klasör düğmesinin yanındaki **çalışma modu** seçicisiyle *Sohbet* (varsayılan), *Şirket portalı* veya *Terminal* başlatılır.
- **Şirket portalı** — bir uygulama fikri ver, 5 ekip (CEO, Ürün Sahibi, Yazılım, İnceleme, Test) otomatik olarak sırayla çalışsın. Her projenin kendi portal sayfası ve kendi ajanları vardır; birden fazla portal aynı anda açık olabilir. Portal kartları sabittir; taşınamaz, boyutlandırılamaz, silinemez. Süreç deploya hazır raporla biter, kullanıcıya soru sorulmaz.
- **Terminal kartı** — mod seçicisinden *Terminal* seçilince komut çalıştıran bir kart açılır; karta çift tıklayınca terminal penceresinde komutlar çalışır ve çıktı kartta saklanır.
- **Sohbet penceresi** — karta çift tıklayınca geçmiş mesajlar yüklenir, yeni mesaj yazıp gönderebilirsin. Mesaj kutusunun yanındaki seçiciden oturumun modelini değiştirebilirsin (varsayılan, sağlayıcı modelleri, Claude takma adları veya özel model adı).
- **Gerçek `claude` süreci** — mesajlar `claude -p … --output-format stream-json` ile çalışır. Arayüzde yalnızca tamamlanmış sonuç, hatalar ve izin soruları gösterilir; araç çağrıları/terminal komutları ve token token akış ekrana basılmaz.
- **Üst şerit** — uygulama simgesi, saat/tarih, kalan kullanım oranı, toplam çıktı sayısı ve ayarlar.
- **İçe aktarma** — `~/.claude/projects` altındaki mevcut oturumlar taranıp panoya eklenebilir.
- **Silme** — kart menüsünden ya da sohbet penceresindeki çöp kutusundan: *Sadece panodan kaldır* (geçmiş korunur) veya *Geçmişiyle birlikte sil* (transkript dosyası da silinir, onay ister). Kartın sağ üstündeki çöp kutusu da onay penceresini açar.
- **Güncelleme (GitHub Releases)** — sağ üstteki ↻ butonu yayınları kontrol edip en yüksek sürümü seçer; yeni sürüm varsa `.deb` paketi indirilip `pkexec` ile kurulur. Yerel git klonu, Rust veya npm gerekmez. Gizli depolar için repo okuma yetkili bir GitHub token'ı kullanılır. İsteğe bağlı olarak eski “git çek + derle” yöntemi de seçilebilir.
- **Türkçe arayüz**, koyu/açık tema.

## Kurulum

### Hazır paket (.deb)

En kolay yol, [Releases](https://github.com/DotTechProject/dor/releases/latest) sayfasındaki `.deb` paketini indirip kurmaktır:

```bash
sudo apt install "./Dot Orkestraci Robot_1.0.8_amd64.deb"
```

Depoyu kendin derlediysen oluşan paketle de kurabilirsin:

```bash
sudo apt install "./src-tauri/target/release/bundle/deb/Dot Orkestraci Robot_1.0.8_amd64.deb"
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

Kartlar ve ayarlar `~\.config\dot-orkestraci\` altında (Windows: `%APPDATA%\dot-orkestraci`) kalır; tamamen temizlemek için bu klasörü de sil.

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
npm run app:build      # .deb (Linux) veya NSIS .exe (Windows) üretir
npm run icons          # assets/logo.svg'den uygulama simgelerini yeniden üret
```

AppImage da istersen `src-tauri/tauri.conf.json` içindeki `bundle.targets` alanına `"appimage"` ekle.

### Windows derleme / paketleme

Windows'ta NSIS kurulum paketi (`*.exe`) oluşturmak için:

```powershell
# NSIS yükü (sadece CI/release ortamında)
choco install nsis --yes

# Tauri NSIS derleme
npm run tauri:build
```

Oluşan kurulum dosyaları: `src-tauri/target/release/bundle/nsis/*.exe`

## Nasıl çalışıyor?

### Mesaj gönderme

Yeni oturumda:

```bash
claude -p --input-format stream-json --output-format stream-json --verbose \
  --permission-prompts host \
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
| **Evet** | `{"behavior":"allow","updatedInput":…}` (yalnızca bu çağrı) |
| **Her zaman izin ver** | `{"behavior":"allow","updatedInput":…,"updatedPermissions":…}` (CLI'nin önerdiği kalıcı izinler) |
| **Hayır** | `{"behavior":"deny","message":…}` (gerekçe isteğe bağlı) |

Onay penceresi, sohbet penceresi kapalı olsa bile ekranda görünür; karar verilene
kadar süreç bekler. `Durdur` seçilirse süreç stdin'iyle birlikte kapatılır.

> `bypassPermissions` veya `dontAsk` modlarında CLI zaten onay istemez; `acceptEdits`
> modunda dosya düzenlemeleri otomatik kabul edilir, ancak Bash gibi araçlar için
> onay penceresi çıkar.

#### Seçenekli sorular (AskUserQuestion)

Claude bir soru sormak istediğinde `AskUserQuestion` aracını çağırır; bu da aynı
`can_use_tool` kanalından gelir (`tool_name: "AskUserQuestion"`, sorular ve
seçenekler `input.questions` içinde). Uygulama bunu terminaldeki soru kartının
karşılığı olan bir pencereye çevirir:

- Sorular ve seçenekler **buton olarak** gösterilir (etiket + açıklama).
- Tek soru + tek seçimde butona basmak anında yanıtlar; çok sorulu/çok seçimli
  akışlarda seçimler toplanır ve `Gönder` ile gönderilir. "Diğer" alanına
  yazılan serbest metin de seçim yerine geçer.
- Seçim, terminalden yapılmış gibi CLI'ye iletilir:
  `{"behavior":"allow","updatedInput":{"questions":…,"answers":{"<soru>":"<seçim>"}}}`
  (çok seçimde değer etiket dizisidir). `Vazgeç` denirse
  `{"behavior":"deny","message":…}` gönderilir; Claude mesajı görür ve
  alternatif yolla devam edebilir.
- Şirket portalı ajanları otomatik çalıştığı için soruları yanıtlayamaz; bu
  durumda istek açıklamalı reddedilir.

#### Komut etkinliğinin sohbette görünmesi

Claude'un çalıştırdığı araçlar (terminal komutları dâhil) sohbet penceresinde
terminaldeki gibi görünür: araç adı + tek satırlık özet (ör. `⚙ Bash · npm test`)
ve varsa katlanabilir kısa çıktı. Canlı akışta `tool_use` blokları `tool` olayı,
`tool_result` blokları `tool_result` olayı olarak iletilir; geçmiş yüklenirken
aynı bilgi transkriptten okunur. Kart önizlemesi de o anki komutu gösterir.

#### İlk oturum (onboarding ve dizin güveni)

Claude Code ilk açılışta karşılama ve "bu klasöre güveniyor musun?" onayı ister.
Bu adımlar etkileşimli TUI akışının parçasıdır; başsız (`-p`) oturumlara
ulaşmadığı için temiz bir makinede ilk oturum takılabilir.

Güven onayı iki katmanlı çalışır:

1. **Uygulama içi soru:** Yeni bir oturum açılacak çalışma klasörü
   `~/.claude.json` içinde güvenilir işaretli değilse (yeni klasör, terminalde
   henüz `claude` çalıştırılmamış klasör) uygulama terminaldeki "hızlı güvenlik
   kontrolü"nün kendi halini gösterir. Onaylanırsa
   `projects[<çalışma klasörü>].hasTrustDialogAccepted: true` yazılır ve o
   klasör için bir daha sorulmaz; reddedilirse oturum açılmaz.
2. **Yedek otomatik yazım:** Oturum başlamadan hemen önce `spawn`,
   `ensure_onboarding` ile eksik kalan alanları yazar:
   - `hasCompletedOnboarding: true` (karşılama/tema adımları)
   - `projects[<çalışma klasörü>].hasTrustDialogAccepted: true`

   Bu, arayüzdeki sorunun geçemediği akışlarda (şirket portalının kendi
   oluşturduğu klasörler, eski kartlar) başsız oturumun takılmaması içindir.

Güven onayı **yalnızca çalışma klasörü** için yazılır; genel izin modeli
gevşetilmez ve `bypassPermissions` açılmaz. Windows'ta proje anahtarı hem
`C:/…` hem `C:\…` biçimiyle yazılır (CLI ileri eğik çizgiyi kullanır).

`stream-json` çıktısındaki olaylar `runner://event` kanalıyla arayüze iletilir:

| Olay | Anlamı |
|---|---|
| `started` | süreç başladı |
| `init` | model / izin modu bilgisi |
| `tool` | Claude bir araç kullanıyor (`name`, `detail`, `toolUseId`) — sohbette komut satırı olarak görünür |
| `tool_result` | aracın kısa çıktısı (`toolUseId` ile komut satırına eşleşir) |
| `permission_request` | arayüzde onay bekleyen araç izni (`requestId`, `tool`, `input`, `suggestions`); AskUserQuestion ise `questions` da taşır |
| `assistant` | tamamlanmış asistan mesajı (ekranda gösterilen sonuç) |
| `result` | tur bitti (token kullanımı, maliyet) |
| `retrying` | sağlayıcı geçici olarak dolu; oturum yeniden deneniyor |
| `notice` | ölümcül olmayan uyarı (ör. CLI'nin kendi reddettiği izin); durumu değiştirmez |
| `stderr` / `error` / `exit` | hata ve kapanış |

Kısmi (token token) `delta` olayları arayüze gönderilmez; bu sayede yanıt
üretilirken biriken metnin tamamı her parçada IPC'den geçmez ve sohbet penceresi
sürekli yeniden çizilmez. Araç çağrıları ise özet hâlinde iletilir: komut tek
satra indirilir, çıktısı 400 karakterle sınırlanır.

### Kart durumlarının eşitlenmesi

Oturum durumu yalnızca uygulamanın gördüğü olaylardan değil, gerçek Claude
oturumundan da okunur. `session_activity` komutu her kart için transkriptin son
değişiklik zamanını, son kaydın türünü (`user` / `assistant`) ve `/proc`
üzerinden o oturum kimliğiyle çalışan `claude` sürecini döndürür. Arayüz bunu
5 saniyede bir yoklar ve `reconcileStatus` ile kart durumunu düzeltir:

- Uygulama içinde çalışan süreç varsa kart **ÇALIŞIYOR** olur.
- Terminalde `claude -p --resume …` çalışıyorsa oturum yine **ÇALIŞIYOR** sayılır.
- Son kayıt kullanıcı mesajıysa ve transkript 90 saniye içinde yazıldıysa çalışma sürüyor demektir.
- Süreç yoksa ve son kayıt Claude'un yanıtıysa kart **TAMAM**, hiç yanıt yoksa **BEKLEMEDE** olur.
- Terminal kartları ve gerçek `HATA` durumu korunur.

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

Sağlayıcı **Evren LLM** ise (`ANTHROPIC_BASE_URL` evren sunucusunu gösteriyorsa) üst şerit yerel tahmini bırakır ve kalan kotayı doğrudan `GET /v1/quota` ucundan okur; aynı değer yanıtlardaki `x-evren-daily-remaining-tokens` başlığında da gelir. Kota okunamazsa KALAN göstergesi yerel bütçeyi kalan sanmaz; değer göstermez ve nedeni rozet ipucunda görünür.

## Dosya konumları

| Ne | Yer |
|---|---|
| Uygulama durumu (kartlar, ayarlar) | `~\.config\dot-orkestraci\state.json` (Windows: `%APPDATA%\dot-orkestraci\state.json`) |
| Claude transkriptleri | `~/.claude/projects/` |
| Ortam değişkeni ile geçersiz kılma | `DOT_ORKESTRACI_CONFIG`, `DOT_CLAUDE_PROJECTS_DIR`, `CLAUDE_BIN` |

## Güncelleme

Varsayılan kaynak **GitHub Releases**'tır. Her sürüm için yayınlanan `.deb` paketi indirilip kurulur; depo çekilmez ve yerelde derleme yapılmaz. Sağ üstteki buton (Ayarlar'ın solunda) **pencere açmadan** doğrudan güncelleme akışını yürütür:

| Buton durumu | Görünüm | Tıklanınca |
|---|---|---|
| Boşta | ↻ ok | Yayın listesi sorgulanır ve en yüksek sürüm seçilir. |
| Kontrol ediliyor | Yeşil dönen ok | — (kontrol bitene kadar kilitli) |
| Güncelleme var | Yeşil indirme oku | `.deb` indirilir ve kurulur. |
| Güncelleniyor | Yeşil, nabız atan indirme oku | — (kurulum bitene kadar kilitli) |

Kontrol sonucu güncelleme yoksa buton ilk hâline (↻) döner. Sonuçlar ve hatalar pencere yerine kısa bildirim (toast) olarak gösterilir.

### Ayarlar → Güncelleme

| Alan | Açıklama |
|---|---|
| **Yöntem** | *GitHub Releases* (önerilen), *Git deposu* (eski yöntem) veya *Kapalı*. |
| **Açılışta kontrol et** | Uygulama açılırken bir kez sessizce kontrol edilir; güncelleme varsa buton indirme okuna dönüşür. |
| **GitHub deposu** | Release modunda `owner/repo` (örn. `DotTechProject/dor`). Yerel klon gerekmez. |
| **Depo klasörü / Dal** | Yalnızca git modunda kullanılır. |
| **GitHub token** | Gizli depolarda release bilgisi ve `.deb` indirmesi için repo okuma yetkili bir token gerekir. |

### Release akışı

1. **Kontrol** — `https://api.github.com/repos/<owner/repo>/releases` listesi alınır; taslak ve ön sürümler atlanır, en yüksek `tag_name` çalışan sürümle karşılaştırılır.
2. **İndirme** — yayındaki `amd64` `.deb` paketi geçici dosyaya indirilir; dosyanın gerçek bir `.deb` olduğu doğrulanır.
3. **Kurulum** — `pkexec apt-get install --reinstall` ile kurulur; ardından uygulama kendini yeniden başlatır.

Token, curl yapılandırma dosyasıyla verilir; süreç argümanlarına yazılmaz.

### Git modu (isteğe bağlı)

Git modu seçilirse eski akış korunur: `git fetch` ile `origin/<dal>` karşılaştırılır, `git merge --ff-only` ile çekilir, `npm run app:build` ile derlenir ve `.deb` kurulur. Depo klasörü boşsa sırasıyla `DOT_ORKESTRACI_REPO` ortam değişkeni → çalışma klasörü → `~/.local/share/dot-orkestraci/repo` → derleme klasörü denenir. Bu makinede sudo olmadan derleme için `~/.local/sysroot/env.sh` varsa otomatik yüklenir.

### Sürüm yayınlama

Her sürümde etiket ve GitHub Release'i otomatik oluşur:

```bash
npm run version:bump 1.0.8   # beş dosyadaki sürümü birlikte günceller
# src/releases.ts içine 1.0.8 kaydını ekle
git add -A && git commit -m "Sürüm 1.0.8"
npm run release               # v1.0.8 etiketini push eder
```

`npm run release` yalnızca etiketi oluşturup push eder; `.github/workflows/release.yml` tetiklenir, `.deb` paketini derler ve GitHub Release'ine ekler. Böylece yerelde derleme ve token gerekmez.

CI istemiyorsan yerel mod:

```bash
npm run app:build
GITHUB_TOKEN=ghp_… npm run release -- --local
```

Yerel mod paketi yükler ve release'i token ile oluşturur. `--dry-run` yalnızca yapılacakları yazdırır, `--no-push` etiketi yerelde bırakır.

### Sürüm notları penceresi

Uygulama yeni bir sürümle açıldığında, önceki sürümden bu yana yayınlanan notlar tek seferlik bir “Yenilikler” penceresinde gösterilir. Kullanıcı pencereyi kapattığında görülen sürüm `state.json` içindeki `updateLastSeenVersion` alanına yazılır; aynı sürüm için pencere tekrar açılmaz.

Notlar `src/releases.ts` içindeki `RELEASES` listesinde tutulur. Her değişiklikte sürüm numarası bir artırılır (örn. `1.0.1` → `1.0.2`) ve şu dosyalar birlikte güncellenir: `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `src/api.ts` (`APP_VERSION`). Ardından listeye bir kayıt ekle:

```ts
{
  version: "1.0.3",
  title: "Kısa başlık",
  highlights: ["Kullanıcıya görünen yenilik", "Bir yenilik daha"],
  notes: ["Davranış değişikliği veya uyarı (isteğe bağlı)"],
}
```

Kayıt yoksa pencere açılmaz. Birden çok sürüm atlanmışsa (örn. 1.0.0 → 1.3.0) aradaki tüm notlar birlikte gösterilir. İlk kurulumda geçmiş notlar gösterilmez; çalışan sürüm sessizce damgalanır. `updateLastSeenVersion` alanı ilk kez eklendiğinde ise daha önce kullanılmış kurulumlar yalnızca çalışan sürümün notunu bir kez görür.

### Gizli depo

Depo GitHub'da gizliyse iki seçenek vardır:

- **SSH (önerilen)** — `origin` adresi `git@github.com:DotTechProject/dor.git` ise ve `~/.ssh` altında yetkili anahtar varsa ek ayar gerekmez.
- **Token** — GitHub'da *Settings → Developer settings → Personal access tokens* üzerinden depo okuma yetkili bir token oluştur (`repo` kapsamı veya fine-grained erişim). Ayarlar → Güncelleme → *GitHub token* alanına gir.

Token HTTPS üzerinden `GIT_ASKPASS` ile kullanılır; komut satırına/süreç argümanlarına yazılmaz. `state.json` yalnızca sahibinin okuyabileceği `600` izinle saklanır. Token yalnızca `github.com` depoları için geçerlidir.

Erişim hatasında buton ilk hâline döner ve “Depoya erişilemedi…” bildirimi gösterilir; SSH anahtarını veya token'ı kontrol et.

## Silme

İki seviye vardır:

| Seçenek | Ne yapar |
|---|---|
| **Panodan kaldır** | Kartı uygulamadan kaldırır. `~/.claude/projects` altındaki transkript durur; *İçe aktar* ile geri gelir. |
| **Geçmişiyle birlikte sil** | Kartı kaldırır **ve** transkript `.jsonl` dosyasını diskten siler. Onay ister, geri alınamaz. |

- Kart sağ tık menüsü → *Panodan kaldır* / *Oturumu tamamen sil…*
- Sohbet penceresi başlığındaki çöp kutusu → onay penceresi (Vazgeç / Sadece panodan kaldır / Geçmişiyle birlikte sil)
- Çalışan bir oturum silinirse önce süreç durdurulur.
- **Şirket portalı oturumları silinemez:** portal sayfasındaki ajan kartlarında ve sohbet penceresinde silme seçeneği görünmez; silme isteği uygulama mantığında da reddedilir.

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

## Şirket portalı

Ana sayfanın altındaki kutuda mod seçicisini **Şirket portalı** yapıp uygulama fikrini yaz. Enter'a bastığında:

1. Proje klasörü seçildiyse **o klasör doğrudan kullanılır**; içine ek alt klasör açılmaz. Klasör seçilmediyse `~/DotCompany/<fikir>-<zaman>` altında yeni bir çalışma klasörü oluşturulur (`docs/`, `IDEA.md`, git deposu).
2. Yeni bir *Şirket Portalı* sayfası ve yalnızca o projeye ait 5 sabit ajan kartı oluşur. Aynı klasör için var olan portal yeniden kullanılır; farklı projeler kendi sayfalarında ve kendi ajanlarıyla çalışır.
3. Akış tamamen otomatik ilerler. Portal sayfasında alt hızlı başlatma kutusu gizlenir; bu sayfada yeni Claude oturumu açılmaz.

### Akış: görev görev döngü

PO **bütün görevleri tek seferde yazılım ekibine vermez**. Önce planı ve görev listesini çıkarır, sonra her turda yalnızca **tek görev** devredilir:

| Adım | Ekip | Ne yapar |
|---|---|---|
| 1 | **CEO** | `docs/00-brief.md` — hedef, kapsam, riskler |
| 2 | **Ürün Sahibi** | `docs/01-plan.md`, `docs/02-tasks.md` — rakip analizi + `### T1 — …` biçiminde küçük görev listesi |
| 3 | **Ürün Sahibi** | Sıradaki tek görevi `docs/task-current.md` dosyasına netleştirir |
| 4 | **Yazılım** | Yalnızca o görevi geliştirir, unit test yazar, güvenlik/self review yapar, testleri çalıştırır ve **commit atar** |
| 5 | **İnceleme** | Son commit'i ve kabul kriterlerini inceler; gerekirse `KARAR: DUZELTME` |
| 6 | **Test** | Yalnızca o görevi test eder (arayüz/API), commit'i doğrular |
| 7 | — | Test geçtiyse sıradaki göreve dön (3); görev kalmadıysa finale geç |
| 8 | **CEO** | `docs/06-final.md`, `README.md` — deploya hazır final raporu |

- Her turda tek görev işlendiği için ajan çalışmaları kısa sürer; uzun/timeout olan "hepsini birden yap" davranışı ortadan kalkar.
- Her ajan çıktısının sonuna karar işareti yazar: `KARAR: ONAY`, `KARAR: DUZELTME`, `KARAR: HATA`, `DURUM: BASARILI` / `DURUM: TAMAM`. Akış bu işarete göre ilerler.
- İnceleme veya test düzeltme isterse aynı görev için yazılım ekibi en fazla 3 tur daha çalışır; hâlâ geçmezse sonraki göreve geçilir, proje kilitlenmez.
- Üst çubukta `Görev 2/7 · T2 — …` ve `tur 1/3` bilgisi görünür.
- Ajanların araç izinleri otomatik onaylanır; kullanıcıya soru sorulmaz. İstersen üstteki **Durdur** ile duraklat, **Sürdür** ile kaldığı görevden devam ettir.
- Çalışma durumu kalıcıdır: uygulama kapanırsa açılışta *duraklatıldı* olarak gelir.
- CEO kartına çift tıklayıp ekiple sohbet edebilirsin; diğer kartlar da salt-izleme amaçlı açılır.
- Yeni bir fikir verildiğinde eski ajan kartları yenilenir; terminal kartları korunur.

## Terminal kartı

Mod seçicisinden **Terminal** seçip bir komut yaz. Komut `timeout 120 bash -lc "<komut>"` ile seçili klasörde tek seferlik çalışır, çıktı terminal penceresinde ve kartın üzerinde görünür. Karta çift tıklayarak yeni komutlar çalıştırabilirsin. Gerçek bir etkileşimli PTY değildir; uzun süreli/etkileşimli işler için sohbet kartını kullan.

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
| Herhangi bir karakter | Açık pencerenin mesaj/komut kutusuna odaklan |

Açık bir sohbet veya terminal penceresi varken hiçbir yere tıklamadan yazmaya
başlayabilirsin: ilk karakter, o pencerenin giriş alanına odaklanıp yazılır.
Pencere yoksa karakter ana sayfadaki hızlı kutuya gider. Bir form penceresi
(Ayarlar, Yeni oturum, izin onayı vb.) açıkken bu davranış devre dışıdır.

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
- **Claude Code kurulmuyor / kurulum uzun sürüyor** — İlk kurulum native paketi indirir (~380 MB) ve dakikalar sürebilir; uygulama açıkken üstte "kuruluyor" bandı görünür. Başarısız olursa bant hata verir, *Yeniden dene* ile tekrar denenebilir. Ayrıntılar için günlüğe bak: Windows `%APPDATA%\dot-orkestraci\install.log`, Linux `~/.config/dot-orkestraci/install.log`.
- **"Not logged in · Please run /login"** — `claude` CLI oturum açmamış. Terminalde `claude` çalıştırıp giriş yap.
- **Kart görünmüyor** — `~/.claude/projects` boş olabilir; *İçe aktar* ile taramayı yenile.
- **Derleme `webkit2gtk-4.1` bulamıyor** — yukarıdaki `apt install` komutunu çalıştır.
- **“Depoya erişilemedi” (gizli GitHub deposu)** — `ssh -T git@github.com` ile anahtarı doğrula; anahtar yoksa Ayarlar → Güncelleme → *GitHub token* alanına depo erişimli bir PAT gir.

## Lisans

MIT
