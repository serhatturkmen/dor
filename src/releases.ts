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
    version: "1.0.6",
    title: "README ekran görüntüleri",
    date: "Aralık 2026",
    highlights: [
      "README'ye uygulama ekran görüntüleri eklendi: dil seçimi (ilk açılış) ve ana kart panosu.",
      "Yeni kullanıcılar uygulamanın görünümünü ve akışını ilk bakışta görebilir.",
    ],
    notes: [
      "Bu sürüm sadece dokümantasyon iyileştirmesi içerir; kodda işlevsel değişiklik yoktur.",
    ],
  },
  {
    version: "1.0.5",
    title: "Kişisel kullanım lisansı",
    date: "Aralık 2026",
    highlights: [
      "Uygulama artık kişisel (ticari olmayan) kullanım için ücretsiz; ticari kullanım kısıtlıdır.",
      "LICENSE dosyası eklendi; Ayarlar → Hakkında bölümünden lisans bilgisine erişilebilir.",
      "README ve package.json lisans bilgisi güncellendi.",
    ],
    notes: [
      "Bu lisans OSI tarafından onaylanmış açık kaynak lisansı değildir; ticari kullanım izni gerektirir.",
    ],
  },
  {
    version: "1.0.4",
    title: "Kart yeniden boyutlandırma düzeltmesi",
    date: "Aralık 2026",
    highlights: [
      "Kart köşesindeki boyutlandırma tutamağı (resize handle) tıklandığında sürüklemeyle çakışıyordu; bunu düzeltip kartları yeniden boyutlandırabilirsiniz.",
      "Boyutlandırma sırasında fare/pen yakalama daha güvenilir hale getirildi (z-index ve touch-action: none).",
    ],
    notes: [
      "Bu sürüm 1.0.3 üzerine bir düzeltmedir; çoklu dil desteği ve diğer 1.0.3 özellikleri devam eder.",
    ],
  },
  {
    version: "1.0.3",
    title: "Çoklu dil desteği",
    date: "Aralık 2026",
    highlights: [
      "Arayüz şimdi Türkçe, İngilizce, Almanca, İspanyolca, Fransızca ve Rusça’da kullanılabilir.",
      "İlk açılışta dil seçilir; daha sonra Ayarlar → Genel bölümünden her zaman değiştirilebilir.",
      "Şirket portalı ajanlarının ürettiği raporlar ve metinler de seçilen dilde gösterilir.",
    ],
    notes: [
      "Dil ayarı state.json’da saklanır; vazgeçilirse önceki dile dönülür.",
    ],
  },
  {
    version: "1.0.2",
    title: "Sağlayıcı, seslendirme ve yenilikler sayfası",
    date: "Aralık 2026",
    highlights: [
      "Sağlayıcı sekmesi yenilendi: “Claude oturumu (claude /login)” seçildiğinde yalnızca bilgilendirme görünür, düzenlenebilir alan çıkmaz. “Custom LLM API” seçimi hiçbir varsayılan adres veya model yazmaz.",
      "API adresi ve anahtarı girildiğinde model listesi sağlayıcıdan otomatik alınır; ana, Opus, Sonnet, Haiku ve alt ajan modelleri açılır listeden seçilir.",
      "Ek ortam değişkenlerinde API anahtarı, belirteç ve parola gibi değerler maskelenir; düzenlemek için “Göster” düğmesi kullanılır.",
      "Genel → Claude Code: elle çalıştırılabilir dosya yolu girişi kaldırıldı; yalnızca “Sına” ve “Kur / Onar” düğmeleri var. Kurulu sürüm tema rengiyle vurgulanır.",
      "Genel → Seslendirme: model ve konuşmacı listesi sağlayıcıdan okunur. Sağlayıcı konuşmacı sunmuyorsa “Sağlayıcınız konuşmacı seçimini desteklememektedir.” yazar.",
      "Güncelleme sonrası yenilikler artık modal pencere yerine kendi sekmesinde açılır; şirket portalı arka planda kalır.",
    ],
    notes: [
      "Sağlayıcı modu artık ayarlarda saklanır; eski kayıtlar ortam değişkenlerinden otomatik olarak çıkarılır.",
      "Seslendirme seçilen modelle çalışır; model ve konuşmacı desteği sağlayıcınızın sunduğu uç noktalara bağlıdır.",
    ],
  },
  {
    version: "1.0.1",
    title: "Koyu tema menüleri ve sağlayıcı seçenekleri",
    date: "Aralık 2026",
    highlights: [
      "Koyu temada açılır menüler artık tema renkleriyle çiziliyor; Ayarlar → Oturumlar → İzin modu gibi seçenekler beyaz kalmıyor ve rahatça okunuyor.",
      "Sağlayıcı hazır ayarları yenilendi: “Claude oturumu (claude /login)” ile terminalde giriş yaptıysanız ek belirteç gerekmez; “Anthropic API anahtarı” resmî uç noktayı kullanır; “Custom LLM API” uyumlu üçüncü taraf sunucuyu yapılandırır.",
      "Güncelleme yönteminden geliştirici git seçeneği kaldırıldı; kayıtlar güvenli GitHub Releases akışına taşınır. Depo klasörü, dal ve token alanları artık görünmez.",
      "Windows kurulum paketleri için isteğe bağlı Authenticode (kod imzalama) desteği eklendi; sertifika tanımlandığında CI paketleri imzalar ve doğrular.",
    ],
    notes: [
      "“Bilinmeyen yayıncı” uyarısı Tauri güncelleme imzasıyla değil, Windows kod imzalama sertifikasıyla ilgilidir. Sertifika tanımlanmazsa uyarı kalır; uygulama işlevi etkilenmez.",
      "Eski git tabanlı güncelleme ayarı olan kurulumlar ilk açılışta güvenli moda geçer.",
    ],
  },
  {
    version: "1.0.0",
    title: "İlk kararlı sürüm",
    date: "Aralık 2026",
    highlights: [
      "Kart panosu: her Claude Code oturumu bir kart. Kartlar sürüklenir, köşesinden boyutlandırılır; konum ve boyut kalıcı saklanır. Kartlar tuval sınırları içinde kalır ve kenarlarda yaklaşık 1 cm dış boşluk korunur.",
      "Sayfalar: üstteki sekme çubuğundan sınırsız sayfa açılır; her sayfa kendi kartları, yerleşimi ve temasıyla ayrı bir anasayfadır. Sekmelerde kart sayısı görünür.",
      "Hızlı başlatma: ana sayfanın altındaki kutuya yazıp Enter'a basınca yeni bir oturum kartı açılır ve mesaj ona gönderilir. Klasör düğmesinin yanındaki çalışma modu seçicisiyle Sohbet (varsayılan), Şirket portalı veya Terminal başlatılır.",
      "Şirket portalı: bir uygulama fikri verin, 5 ekip (CEO, Ürün Sahibi, Yazılım, İnceleme, Test) otomatik olarak sırayla çalışsın. Her projenin kendi portal sayfası ve kendi ajanları vardır; birden fazla portal aynı anda açık olabilir. Portal kartları sabittir; taşınamaz, boyutlandırılamaz, silinemez. Süreç deploya hazır raporla biter, kullanıcıya soru sorulmaz.",
      "Sohbet penceresi: karta çift tıklayınca geçmiş mesajlar yüklenir, yeni mesaj yazılıp gönderilebilir. Mesaj kutusunun yanındaki seçiciden oturumun modeli değiştirilebilir (varsayılan, sağlayıcı modelleri, Claude takma adları veya özel model adı).",
      "Gerçek `claude` süreci: mesajlar `claude -p … --output-format stream-json` ile çalışır. Sohbette yalnızca tamamlanmış sonuç, hatalar ve izin soruları gösterilir; token token akış ve araç/terminal komutları ekrana basılmaz.",
      "Terminal kartı: mod seçicisinden Terminal seçilince komut çalıştıran bir kart açılır; karta çift tıklayınca terminal penceresinde komutlar çalışır ve çıktı kartta saklanır.",
      "Claude'un çalıştırdığı komutlar sohbet penceresinde terminaldeki gibi görünür: araç adı + komut (ör. ⚙ Bash · npm test) ve altında katlanabilir kısa çıktı. Kart önizlemesi de o anki komutu gösterir.",
      "Claude seçenekli soru sorduğunda (AskUserQuestion) soru ve seçenekler uygulama içinde buton olarak çıkar; seçim terminalden yapılmış gibi iletilir. “Diğer” alanına kendi cevabınızı yazabilirsiniz.",
      "İlk oturumda Claude Code'un “bu klasöre güveniyor musun?” onayı uygulama içinde sorulur; onay klasöre özgü kaydedilir ve bir daha sorulmaz. Şirket portalı ajanları için gerekli onaylar otomatik tamamlanır.",
      "Claude Code kurulu değilse uygulama ilk açılışta sessizce kurar; kurulum üstte “kuruluyor” bandıyla görünür, başarısız olursa nedeni ve günlük yolu gösterilip “Yeniden dene” sunulur. Ayarlar → Genel bölümünden “Kur / Onar” ile elle tetiklenebilir.",
      "Üst şerit: uygulama simgesi, saat/tarih, kalan kullanım oranı, toplam çıktı sayısı ve ayarlar.",
      "İçe aktarma: `~/.claude/projects` altındaki mevcut oturumlar taranıp panoya eklenebilir.",
      "Silme: kart menüsünden ya da sohbet penceresindeki çöp kutusundan “Sadece panodan kaldır” (geçmiş korunur) veya “Geçmişiyle birlikte sil” (transkript dosyası da silinir, onay ister). Çalışan bir oturum silinirse önce süreç durdurulur. Şirket portalı oturumları silinemez.",
      "Güvenli otomatik güncelleme: uygulama açılışta veya ↻ düğmesiyle yeni sürümü kontrol eder. Paketler bu depodaki public GitHub Release'lerinden gelir; Tauri dijital imzası ve SHA-256 ile doğrulanır, indirme yüzdesi gösterilir ve kurulum sonrası uygulama yeniden başlar. İstemci hiçbir GitHub token'ı taşımaz.",
      "Sürüm notları sayfası: uygulama yeni bir sürümle açıldığında, önceki sürümden bu yana yayınlanan notlar tek seferlik “Yenilikler” sekmesinde gösterilir.",
      "Türkçe arayüz, koyu/açık tema ve kart başına sayfa teması (Mor, Camgöbeği, Yeşil, Amber, Gül, Gri).",
      "Windows'ta NSIS `.exe` ve MSI `.msi`, Linux'ta AppImage ve `.deb` paketleri; güncellemeler platforma ve mimariye uygun imzalı paketle gelir.",
    ],
    notes: [
      "Bu, projenin ilk herkese açık kararlı sürümüdür (v1.0.0).",
      "Güncelleme paketleri yalnızca HTTPS üzerinden indirilir; dijital imza doğrulanmadan hiçbir bayt kurulmaz. SHA-256 özeti imzanın yerine geçmez, ek bir denetimdir.",
      "Güncelleme öncesi ayarlar ve kartlar otomatik yedeklenir; kurulumdan sonra veriler korunur.",
      "Uygulama verileri kurulum klasöründe değil, kullanıcı yapılandırma klasöründe tutulur (Windows: %APPDATA%\\dot-orkestraci, Linux: ~/.config/dot-orkestraci).",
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
