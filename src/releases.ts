/**
 * Sürüm notları.
 *
 * Uygulama güncellendikten sonra, kullanıcının gördüğü son sürüm ile
 * çalışan sürüm arasındaki kayıtlar tek bir pencerede gösterilir.
 * Yeni sürüm yayınlarken buraya bir kayıt eklemek yeterlidir; kayıt
 * yoksa pencere sessizce açılmaz.
 */
export interface ReleaseNote {
  /** `1.2.0` biçiminde sürüm (başındaki `v` sayılmaz). */
  version: string;
  title: string;
  /** İsteğe bağlı tarih etiketi, örn. "Kasım 2026". */
  date?: string;
  /** Kısa, kullanıcı odaklı yenilik maddeleri. */
  highlights: string[];
  /** Ek notlar: davranış değişiklikleri, uyarılar vb. */
  notes?: string[];
}

/** En yeniden eskiye doğru sürüm notları. */
export const RELEASES: ReleaseNote[] = [
  {
    version: "1.0.21",
    title: "Oturum penceresinde terminal deneyimi",
    date: "Kasım 2026",
    highlights: [
      "Claude'un çalıştırdığı komutlar artık sohbet penceresinde terminaldeki gibi görünüyor: araç adı + komut (ör. ⚙ Bash · npm test) ve altında katlanabilir kısa çıktı. Kart önizlemesi de o anki komutu gösteriyor.",
      "Claude seçenekli soru sorduğunda (AskUserQuestion) soru ve seçenekler uygulama içinde buton olarak çıkıyor; seçiminiz terminalden yapılmış gibi iletiliyor. Tek soruda butona basmak anında yanıtlıyor, “Diğer” alanına kendi cevabınızı yazabiliyorsunuz.",
      "Yeni bir oturum açarken Claude Code'un terminalde sorduğu “bu klasöre güveniyor musun?” onayı artık uygulama içinde de soruluyor; onay vermeden oturum başlamıyor. Onay klasöre özgü kaydedilir ve bir daha sorulmaz.",
    ],
    notes: [
      "Şirket portalı ajanları otomatik çalıştığı için seçenekli soruları yanıtlayamaz; bu istekler açıklamalı reddedilir ve ajan alternatif yolla devam eder.",
      "Başsız oturumların takılmaması için otomatik onboarding yazımı yedek olarak korunuyor; bypassPermissions açılmaz.",
      "Bu sürüm 1.0.20'nin üzerine bir davranış ve görünürlük yeniliğidir.",
    ],
  },
  {
    version: "1.0.20",
    title: "Windows'ta ilk oturum onayı düzeltmesi",
    date: "Kasım 2026",
    highlights: [
      "Windows'ta ilk oturumda çıkan “bu klasöre güveniyor musun?” onayı artık gerçekten otomatik tamamlanıyor. Claude Code proje kayıtlarını ileri eğik çizgiyle (C:/…) tuttuğu için önceki sürümde yazılan kayıt eşleşmiyordu; artık hem C:/… hem C:\\… biçimi yazılıyor.",
      "Onboarding ve güven yazımı atomik ve idempotent: mevcut proje kayıtları korunuyor, dosya bozuksa hiçbir şey değiştirilmiyor.",
    ],
    notes: [
      "Güven onayı yalnızca DOR'da açıkça seçtiğiniz çalışma klasörü için yazılır; bypassPermissions açılmaz.",
      "Bu sürüm 1.0.19'ün üzerine küçük ve güvenli bir düzeltmedir.",
    ],
  },
  {
    version: "1.0.19",
    title: "Kurulum görünürlüğü ve ilk oturum onayları",
    date: "Kasım 2026",
    highlights: [
      "Claude Code kurulumu artık görünür: uygulama açılırken üstte “kuruluyor” bandı çıkıyor, bittiğinde kayboluyor. İndirme sürerken uygulamayı kapatmanız gerekmez.",
      "Kurulum başarısız olursa neden olduğu anlaşılıyor: bant hata durumunu ve günlük yolunu gösteriyor, “Yeniden dene” düğmesiyle tek tıkla tekrar denenebiliyor.",
      "Ayarlar → Genel → Claude Code bölümüne “Kur / Onar” düğmesi eklendi; kurulumu beklemeden elle tetikleyebilirsiniz.",
      "İlk oturumda Claude Code’un karşılama ve “bu klasöre güven” onayları artık Terminal sekmesine gitmeden otomatik tamamlanıyor.",
    ],
    notes: [
      "Güven onayı yalnızca DOR’da açıkça seçtiğiniz çalışma klasörü için yazılır; genel izin modeli gevşetilmez ve izin atlama (bypass) açılmaz.",
      "Kurulum günlüğü: Windows’ta %APPDATA%\\dot-orkestraci\\install.log, Linux’ta ~/.config/dot-orkestraci/install.log.",
    ],
  },
  {
    version: "1.0.18",
    title: "Windows desteği ve Claude Code otomatik kurulumu",
    date: "Kasım 2026",
    highlights: [
      "Uygulama artık Windows'ta da çalışıyor: NSIS kurulum paketi, Windows'a özgü yollar ve terminal/komut çalıştırma desteği eklendi.",
      "Claude Code kurulu değilse uygulama ilk açılışta onu sessizce kurar; kuruluysa hiçbir şey yapmaz. Kullanıcıya soru sorulmaz ve giriş ekranı gösterilmez.",
      "Güncellemeler platforma uygun paketle geliyor: Linux'ta .deb, Windows'ta sessiz kurulum yapan -setup.exe.",
    ],
    notes: [
      "Güncelleme öncesi ayarlar ve kartlar otomatik yedeklenir; kurulumdan sonra veriler korunur.",
      "Uygulama verileri kurulum klasöründe değil, kullanıcı yapılandırma klasöründe tutulur.",
    ],
  },
  {
    version: "1.0.17",
    title: "Kart durumları gerçek Claude oturumuyla eşitleniyor",
    date: "Kasım 2026",
    highlights: [
      "Sohbetler artık yalnızca uygulamanın gördüğü olaylara değil, transkripte ve çalışan Claude süreçlerine göre de değerlendiriliyor: terminalde sürdürülen ya da uygulama dışında başlatılan oturumlar doğru etiketi gösteriyor.",
      "Süreç çoktan bitmişse kart “ÇALIŞIYOR” yazısında takılı kalmıyor; tamamlanmış geçmişi olan içe aktarılmış oturumlar “BEKLEMEDE” yerine “TAMAM” görünüyor.",
      "CLI'nin kendi reddettiği bir araç izni artık ölümcül hata sayılmıyor; Claude alternatif yollarla devam ederken oturum “HATA” durumuna düşmüyor.",
    ],
    notes: [
      "Durum eşitlemesi 5 saniyede bir çalışır; terminal kartlarına ve gerçek hata durumuna dokunmaz.",
    ],
  },
  {
    version: "1.0.16",
    title: "Kart ve sohbet penceresi aynı durumu gösteriyor",
    date: "Kasım 2026",
    highlights: [
      "Ana sayfadaki oturum kartı ile sohbet penceresi artık durum etiketini aynı kaynaktan okuyor: tur bittiğinde ikisi de TAMAM der.",
      "Claude süreci tur bittikten sonra kısa süre ayakta kalsa bile kart yanlışlıkla ÇALIŞIYOR göstermiyor.",
    ],
  },
  {
    version: "1.0.14",
    title: "Yazmaya başlayınca giriş kutusu kendiliğinden odaklanıyor",
    date: "Kasım 2026",
    highlights: [
      "Ana sayfada ya da açık bir sohbet/terminal penceresinde hiçbir yere tıklamadan yazmaya başlayabilirsin: ilk karakter görünür giriş alanına odaklanıp yazılır.",
      "Sohbet penceresi açılırken Claude transkripti henüz yazmamış olsa bile gönderdiğin ilk mesaj kaybolmuyor; süreç çalıştığı sürece geçmiş sessizce yenileniyor.",
    ],
    notes: [
      "Ayarlar, Yeni oturum ve izin onayı gibi form pencereleri açıkken yazı arkadaki kutuya yönlenmez; ok tuşları ve Enter kısayolları değişmedi.",
    ],
  },
  {
    version: "1.0.13",
    title: "Auto mode ücret uyarısı gateway arkasında gösterilmesin",
    date: "Kasım 2026",
    highlights: [
      "Sağlayıcı doğrudan Anthropic yerine bir LLM gateway'i üzerinden çalışırken oturum, sunucu taraflı auto mode kontrolünü artık istemez.",
      "Böylece her yeni sohbetin başında düşen “bu oturum uygun değil” ücret uyarısı kalkar; izin denetimleri yerel sınıflandırıcıyla aynı şekilde sürer.",
    ],
    notes: [
      "CLAUDE_CODE_AUTO_MODE_SERVER değişkeni kullanıcı tarafından tanımlıysa uygulama ona dokunmaz.",
    ],
  },
  {
    version: "1.0.12",
    title: "Seslendirme için konuşmacı sesi seçimi",
    date: "Kasım 2026",
    highlights: [
      "Ayarlar → Genel bölümündeki “Konuşmacı sesi” ile Deniz, Ece, Emre ve Kaan seslerinden biri seçilir; “Dinle” ve “İndir” bu sesi kullanır.",
      "Seçim kaydedildikten sonraki seslendirmelerde geçerli olur; eski sesle üretilmiş önbellek çalınmaz.",
    ],
    notes: [
      "Ses seçenekleri sağlayıcının voxcpm2 modeliyle gelir; sağlayıcı ayarlarında Evren LLM seçili olmalıdır.",
    ],
  },
  {
    version: "1.0.11",
    title: "Sohbet mesajlarını sesli dinle ve MP3 olarak indir",
    date: "Kasım 2026",
    highlights: [
      "Her sohbet balonunun altındaki Dinle düğmesi mesajı sağlayıcının seslendirme modeliyle (voxcpm2) okur; aynı düğme çalan sesi durdurur.",
      "İndir düğmesi seslendirilen metni MP3 olarak kaydeder; dosya adı oturum ve mesaj sırasına göre önerilir.",
      "Seslendirmede kod blokları atlanır, markdown işaretleri temizlenir; aynı mesajın sesi yeniden üretilmeden önbellekten çalınır.",
    ],
    notes: [
      "Seslendirme, Ayarlar → Sağlayıcı bölümündeki ANTHROPIC_BASE_URL ve belirteç ile çalışır.",
    ],
  },
  {
    version: "1.0.10",
    title: "Portalda yeni istekler döngüyü yeniden başlatıyor",
    date: "Kasım 2026",
    highlights: [
      "Deploya hazır bir portala CEO sohbetinden yazdığın konu, istek veya geri bildirim artık normal bir sohbet gibi CEO'ya kalmıyor; beş ekipli döngü yeniden başlıyor (CEO → Ürün Sahibi → yazılım → inceleme → test → final).",
      "Yeni istek önceki fikre ve IDEA.md dosyasına ekleniyor; projenin kodu ve docs/ klasörü korunuyor.",
      "Portal çalışırken yazdığın istek sıraya alınıyor ve mevcut tur bittikten sonra otomatik işleniyor.",
    ],
    notes: [
      "Görev atama aşamasında döngünün takılmasına yol açan zamanlama hatası düzeltildi.",
    ],
  },
  {
    version: "1.0.9",
    title: "Görev bildirimleri artık kullanıcı mesajı gibi görünmüyor",
    date: "Kasım 2026",
    highlights: [
      "Arka planda kalan Claude görevlerinin “önceki oturum bitmeden tamamlanmadı” bildirimleri sohbet geçmişinde artık kullanıcı mesajı olarak görünmüyor.",
      "Kullanıcı promptuna gömülen görev bildirimi blokları mesaj metninden temizleniyor.",
      "Oturum başlığı çıkarılırken sistem bildirimleri yok sayılıyor; başlık artık gerçek ilk kullanıcı mesajından geliyor.",
    ],
  },
  {
    version: "1.0.8",
    title: "Sohbette boş balon düzeltmesi",
    date: "Kasım 2026",
    highlights: [
      "Yalnızca araç çağrısı içeren geçmiş kayıtlar sohbet penceresinde artık boş CLAUDE balonu olarak görünmüyor.",
    ],
  },
  {
    version: "1.0.7",
    title: "GitHub Releases ile güncelleme",
    date: "Kasım 2026",
    highlights: [
      "Güncellemeler artık GitHub Releases'taki .deb paketinden indirilip kurulur; git çekme, Rust ve npm derlemesi gerekmez.",
      "Güncelleme dakikalar yerine saniyeler sürer; yönetici parolası yalnızca kurulum anında istenir.",
      "Her sürüm için otomatik etiket ve release: `npm run release` sonrası .deb GitHub Actions'ta derlenip yayına eklenir.",
      "Ayarlar → Güncelleme bölümünde yöntem seçimi: GitHub Releases (önerilen), Git deposu (çek ve derle) veya kapalı.",
    ],
    notes: [
      "Gizli depolarda release bilgisi ve paket indirmesi için repo okuma yetkili bir GitHub token gerekir.",
      "Eski git tabanlı güncelleme yöntemi isteğe bağlı olarak korunur; varsayılan artık GitHub Releases.",
    ],
  },
  {
    version: "1.0.6",
    title: "Claude çalışırken mesaj yazma",
    date: "Kasım 2026",
    highlights: [
      "Claude yanıt üretirken de mesaj yazıp gönderebilirsin; mesaj sıraya alınır ve mevcut tur bitince otomatik iletilir.",
      "Mesajlar artık sırada beklediği için gönderme düğmesi çalışma sırasında kilitlenmiyor.",
    ],
    notes: [
      "Sıradaki mesajı iptal etmek için Durdur'a bas; durdurma bekleyen mesajları da temizler.",
    ],
  },
  {
    version: "1.0.5",
    title: "Terminalde boş mesaj düzeltmesi",
    date: "Kasım 2026",
    highlights: [
      "Çıktısı olmayan terminal komutları artık boş satır yerine “(çıktı yok)” gösteriyor.",
      "Terminal kartı önizlemesi boş satırlar yerine son dolu satırı gösteriyor.",
    ],
  },
  {
    version: "1.0.4",
    title: "Daha sade sohbet ve bellek tasarrufu",
    date: "Kasım 2026",
    highlights: [
      "Sohbette yalnızca tamamlanmış sonuç, hatalar ve izin soruları gösterilir; token token akış ve araç/terminal komutları ekrana basılmaz.",
      "İzin penceresine “Her zaman izin ver” seçeneği eklendi; benzer çağrılar bir daha sorulmaz.",
      "Terminal kartlarında komut çıktısı artık gerçekten yakalanıp gösteriliyor.",
    ],
    notes: [
      "Yanıt üretilirken “Claude çalışıyor” göstergesi görünür; metin yalnızca tur bitince tek parça olarak gelir.",
      "Araç çağrılarının ayrıntıları sohbet geçmişinde de gösterilmez.",
    ],
  },
  {
    version: "1.0.3",
    title: "Bağlam sıfırlama ve elle kurulum",
    highlights: [
      "Şirket portalında her görev sınırında ajanlar temiz bağlamla devam eder; bilgi docs/agents/ altındaki devir notlarında korunur.",
      "Portal çubuğunda o ana kadarki toplam token kullanımı görünür.",
      "Ayarlar → Güncelleme → Bakım: “Güncellemeyi denetle”, “Git’ten çek” ve “Derle ve kur” düğmeleri.",
    ],
    notes: [
      "Güncelleme öncesi başlamış ve henüz devir notu yazmamış portallar etkilenmez; sıfırlama yalnızca not dosyası olan ajanlarda uygulanır.",
    ],
  },
  {
    version: "1.0.2",
    title: "Yenilikler penceresi",
    highlights: [
      "Güncelleme sonrası “Yenilikler” penceresi: yeni sürümün getirdiklerini tek seferde gösterir.",
      "Atlanan sürümlerin notları (örn. 1.0.1 → 1.0.2) birlikte gösterilir.",
      "Hakkında sekmesindeki sürüm bilgisi artık uygulama sürümüyle eşitleniyor.",
    ],
  },
  {
    version: "1.0.1",
    title: "Portal denetimleri ve terminal temizliği",
    highlights: [
      "Şirket portalını yeni bir fikirle baştan oluşturma ve portalı silme.",
      "Kart silinirken çalışan terminal komutu alt süreçleriyle birlikte durdurulur.",
    ],
  },
  {
    version: "1.0.0",
    title: "İlk kararlı sürüm",
    highlights: [
      "Sohbet, şirket ve terminal çalışma modları arasında tek tıkla geçiş.",
      "Şirket portalı: 5 rollü otomatik ekip akışı ve yarıda kalan çalışmayı sürdürme.",
      "Evren LLM kalan kota göstergesi üst barda.",
      "GitHub tabanlı güncelleme: yeni sürümü çek, derle ve kur.",
      "Terminal kartları ve ekran içi komut çalıştırma.",
      "Sohbet baloncuklarında Markdown, kart içi araç izinleri ve sayfalar.",
    ],
    notes: [
      "Bu sürümden itibaren güncellemelerden sonra yenilikler bu pencerede tanıtılır.",
    ],
  },
];

function versionParts(text: string): number[] {
  return text
    .trim()
    .replace(/^v/i, "")
    .split(/[^0-9]+/)
    .filter((part) => part !== "")
    .map((part) => Number.parseInt(part, 10) || 0);
}

/** `a` sürümü `b` sürümünden yeni mi? */
export function isNewerVersion(a: string, b: string): boolean {
  const left = versionParts(a);
  const right = versionParts(b);
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    const l = left[index] ?? 0;
    const r = right[index] ?? 0;
    if (l !== r) return l > r;
  }
  return false;
}

/** Belirli bir sürümün notu (varsa). */
export function releaseFor(version: string): ReleaseNote[] {
  const wanted = versionParts(version);
  const found = RELEASES.find((release) => {
    const parts = versionParts(release.version);
    const length = Math.max(parts.length, wanted.length);
    for (let index = 0; index < length; index += 1) {
      if ((parts[index] ?? 0) !== (wanted[index] ?? 0)) return false;
    }
    return true;
  });
  return found ? [found] : [];
}

/**
 * `lastSeen` sürümünden sonra, `current` sürümüne kadar yayınlanan notlar.
 * İlk kurulumda (`lastSeen` boş) geçmiş notlar gösterilmez.
 */
export function releasesSince(lastSeen: string, current: string): ReleaseNote[] {
  const from = lastSeen.trim();
  const to = current.trim();
  if (!from || !to || !isNewerVersion(to, from)) return [];
  return RELEASES.filter(
    (release) =>
      isNewerVersion(release.version, from) && !isNewerVersion(release.version, to),
  ).sort((a, b) => (isNewerVersion(a.version, b.version) ? -1 : 1));
}
