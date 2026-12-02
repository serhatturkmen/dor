//! Güvenli otomatik güncelleme.
//!
//! Tauri'nin resmi `tauri-plugin-updater` eklentisi kullanılır. Güncelleme
//! meta verisi, GitHub token'ını yalnızca kendi tarafında tutan Update API
//! sunucusundan alınır.
//!
//! Doğrulama zinciri:
//!   1. Sunucu HTTPS üzerinden sorgulanır.
//!   2. Sunucunun bildirdiği platform/mimari istemcininkiyle karşılaştırılır.
//!   3. İndirme adresi aynı sunucuya ve `/v1/download` yoluna ait olmalıdır.
//!   4. Paket, Tauri imzasıyla doğrulanır (`Update::download`).
//!   5. Paketin SHA-256 özeti sunucunun bildirdiği değerle karşılaştırılır.
//!   6. Ancak bundan sonra kurulum başlatılır (`Update::install`).
//!
//! SHA-256 tek başına güven kaynağı değildir; dijital imzanın yerine geçmez.
//! İmza zorunludur ve kapatılamaz.

use std::time::{Duration, Instant};

use serde::Serialize;
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter};
use tauri_plugin_updater::{Update, UpdaterExt};
use url::Url;

use crate::model::Settings;
use crate::store;

/// Arayüze gönderilen indirme ilerlemesi.
pub const PROGRESS_EVENT: &str = "updater-progress";

/// `tauri.conf.json` içindeki örnek public key. Yayına çıkmadan önce
/// kullanıcının kendi anahtarıyla değiştirilmelidir; aksi hâlde hiçbir paket
/// imza doğrulamasından geçemez.
const PLACEHOLDER_PUBKEY: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IDdFRTQ4NDNCM0M0NTExOEEKUldTS0VVVThPNFRrZm14MjZXSXFabUxPK1NwSlQrRmNEaktreXJ5OHE2Zy81UlRBblhaUTdKTXMK";

/// Güncelleme kontrolü için üst sınır. Tauri eklentisinin varsayılanı zaman
/// aşımısızdır; yanıt vermeyen sunucu arayüzü "denetleniyor" durumunda
/// bırakabilir.
const CHECK_TIMEOUT: Duration = Duration::from_secs(30);

/// Paket indirme için üst sınır. Yavaş bağlantılarda büyük paketler için
/// kontrol süresinden daha uzun tutulur.
const DOWNLOAD_TIMEOUT: Duration = Duration::from_secs(15 * 60);

#[derive(Debug, Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ProgressPayload {
    pub downloaded: u64,
    pub total: Option<u64>,
    pub percent: Option<f64>,
}

#[derive(Debug, Clone, Default)]
pub struct AvailableUpdate {
    pub version: String,
    pub notes: String,
    pub date: String,
    pub target: String,
    pub arch: String,
    pub sha256: String,
    pub size: u64,
}

/// İşletim sistemi ve mimari; Tauri'nin `{{target}}` / `{{arch}}` değerleriyle aynı.
fn expected_platform() -> (&'static str, &'static str) {
    let os = if cfg!(target_os = "windows") {
        "windows"
    } else if cfg!(target_os = "linux") {
        "linux"
    } else if cfg!(target_os = "macos") {
        "darwin"
    } else {
        "unknown"
    };
    (os, std::env::consts::ARCH)
}

/// Uygulamanın kurulu olduğu paket türü (`nsis`, `msi`, `appimage`, `deb`, ...).
///
/// Ham `target/release` ikilisinde Tauri bu bilgiyi taşımaz; o durumda `None`
/// döner ve paket türü karşılaştırması atlanır.
fn expected_bundle() -> Option<String> {
    tauri::utils::platform::bundle_type().map(|bundle| bundle.to_string())
}

/// Sunucunun bildirdiği paket türünü istemcininkiyle karşılaştırır.
fn bundle_matches(expected: Option<&str>, actual: &str) -> Result<(), String> {
    if actual.is_empty() {
        return Err("Güncelleme sunucusu paket türü bilgisini göndermedi".into());
    }
    if let Some(expected) = expected {
        if actual != expected {
            return Err(format!(
                "Yanlış paket türü: sunucu {actual}, istemci {expected} bekliyor"
            ));
        }
    }
    Ok(())
}

/// İndirme yolunun `/v1/download` uç noktasına ait olduğunu doğrular.
///
/// Ters proxy altında yol öneki olabileceği için `ends_with` kullanılır;
/// böylece `/v1/downloads` gibi farklı bir uç nokta kabul edilmez.
fn is_download_path(path: &str) -> bool {
    path == "/v1/download" || path.ends_with("/v1/download")
}

/// Sunucu adresini ayarlardan veya derleme/çalışma ortamından çözer.
///
/// Öncelik: Ayarlar → ortam değişkeni → derleme zamanı değişkeni.
fn server_base(settings: &Settings) -> Result<String, String> {
    let mut raw = settings.update_server_url.trim().to_string();
    if raw.is_empty() {
        raw = std::env::var("DOT_UPDATE_SERVER")
            .unwrap_or_default()
            .trim()
            .to_string();
    }
    if raw.is_empty() {
        raw = option_env!("DOT_UPDATE_SERVER")
            .unwrap_or("")
            .trim()
            .to_string();
    }
    if raw.is_empty() {
        return Err(
            "Güncelleme sunucusu adresi tanımlı değil. Ayarlar → Güncelleme bölümüne HTTPS adresini gir."
                .into(),
        );
    }

    let lower = raw.to_ascii_lowercase();
    let local = lower.starts_with("http://localhost")
        || lower.starts_with("http://127.0.0.1")
        || lower.starts_with("http://[::1]");
    if !lower.starts_with("https://") && !(cfg!(debug_assertions) && local) {
        return Err("Güncelleme sunucusu HTTPS olmalı (yalnızca hata ayıklamada localhost HTTP kabul edilir).".into());
    }
    Ok(raw.trim_end_matches('/').to_string())
}

fn endpoint_url(settings: &Settings) -> Result<Url, String> {
    let base = server_base(settings)?;
    let endpoint = if base.contains("{{target}}") {
        base
    } else {
        format!(
            "{base}/v1/update/{{{{target}}}}/{{{{arch}}}}/{{{{bundle_type}}}}/{{{{current_version}}}}"
        )
    };
    Url::parse(&endpoint).map_err(|err| format!("Güncelleme sunucusu adresi geçersiz: {err}"))
}

fn sha256_hex(bytes: &[u8]) -> String {
    let digest = Sha256::digest(bytes);
    let mut out = String::with_capacity(digest.len() * 2);
    for byte in digest {
        use std::fmt::Write as _;
        let _ = write!(out, "{byte:02x}");
    }
    out
}

fn is_https_or_debug_local(url: &Url) -> bool {
    if url.scheme() == "https" {
        return true;
    }
    if !cfg!(debug_assertions) || url.scheme() != "http" {
        return false;
    }
    matches!(
        url.host_str(),
        Some("localhost") | Some("127.0.0.1") | Some("::1")
    )
}

fn friendly_error(error: &str) -> String {
    let lower = error.to_lowercase();
    if lower.contains("insecure") || lower.contains("secure protocol") {
        return format!("Güncelleme sunucusu güvenli bağlantı (HTTPS) gerektiriyor: {error}");
    }
    if lower.contains("dns")
        || lower.contains("connect")
        || lower.contains("timed out")
        || lower.contains("error sending request")
        || lower.contains("network")
    {
        return format!("Güncelleme sunucusuna ulaşılamadı. İnternet bağlantısını ve sunucu adresini denetle: {error}");
    }
    if lower.contains("release not found") {
        return "Güncelleme sunucusunda yayınlanmış bir sürüm bulunamadı.".to_string();
    }
    if lower.contains("signature") {
        return format!("Güncelleme imzası doğrulanamadı. Paket güvenilir değil: {error}");
    }
    format!("Güncelleme denetimi başarısız: {error}")
}

/// Sunucunun döndürdüğü ek alanları ve platform uyumunu doğrular.
fn validate_metadata(update: &Update, endpoint: &Url) -> Result<AvailableUpdate, String> {
    let raw = &update.raw_json;
    let (os, arch) = expected_platform();
    let expected = format!("{os}-{arch}");

    let target = raw
        .get("target")
        .and_then(|value| value.as_str())
        .ok_or("Güncelleme sunucusu platform bilgisini göndermedi")?
        .to_ascii_lowercase();
    if target != expected {
        return Err(format!(
            "Yanlış platform paketi: sunucu {target}, istemci {expected} bekliyor"
        ));
    }

    let sha256 = raw
        .get("sha256")
        .and_then(|value| value.as_str())
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();
    if sha256.len() != 64 || !sha256.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err("Güncelleme sunucusu geçerli bir SHA-256 özeti göndermedi".into());
    }

    if raw
        .get("version")
        .and_then(|value| value.as_str())
        .map(|value| {
            value.trim_start_matches(['v', 'V']) != update.version.trim_start_matches(['v', 'V'])
        })
        .unwrap_or(false)
    {
        return Err("Güncelleme sürümü ile meta veri sürümü uyuşmuyor".into());
    }

    let bundle = raw
        .get("bundle")
        .and_then(|value| value.as_str())
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();
    bundle_matches(expected_bundle().as_deref(), &bundle)?;

    if update.signature.trim().is_empty() {
        return Err("Güncelleme paketinin dijital imzası yok".into());
    }

    let download = &update.download_url;
    if !is_https_or_debug_local(download) {
        return Err("Güncelleme paketi HTTPS dışı bir adresten indirilemez".into());
    }
    if download.scheme() != endpoint.scheme()
        || download.host_str() != endpoint.host_str()
        || download.port_or_known_default() != endpoint.port_or_known_default()
    {
        return Err("Güncelleme paketi farklı bir sunucudan indirilemez".into());
    }
    if !is_download_path(download.path()) {
        return Err("Güncelleme indirme adresi beklenen uç noktaya ait değil".into());
    }

    let size = raw
        .get("size")
        .and_then(|value| value.as_u64())
        .unwrap_or(0);
    let date = update
        .date
        .map(|value| value.to_string())
        .unwrap_or_default();

    Ok(AvailableUpdate {
        version: update.version.clone(),
        notes: update.body.clone().unwrap_or_default(),
        date,
        target,
        arch: arch.to_string(),
        sha256,
        size,
    })
}

async fn checked_update(
    app: &AppHandle,
    settings: &Settings,
    timeout: Duration,
) -> Result<Option<(Update, Url, AvailableUpdate)>, String> {
    let pubkey = app
        .config()
        .plugins
        .0
        .get("updater")
        .and_then(|value| value.get("pubkey"))
        .and_then(|value| value.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    if pubkey.is_empty() {
        return Err(
            "Güncelleme imza anahtarı yapılandırılmamış. tauri.conf.json → plugins.updater.pubkey alanına public key'i ekle."
                .into(),
        );
    }
    if pubkey == PLACEHOLDER_PUBKEY {
        return Err(
            "tauri.conf.json içindeki güncelleme public key'i hâlâ örnek değer. Kendi `tauri signer generate` anahtarının .pub içeriğiyle değiştir."
                .into(),
        );
    }

    let endpoint = endpoint_url(settings)?;
    let updater = app
        .updater_builder()
        .endpoints(vec![endpoint.clone()])
        .map_err(|err| friendly_error(&err.to_string()))?
        .timeout(timeout)
        .build()
        .map_err(|err| friendly_error(&err.to_string()))?;

    let update = updater
        .check()
        .await
        .map_err(|err| friendly_error(&err.to_string()))?;

    match update {
        None => Ok(None),
        Some(update) => {
            let meta = validate_metadata(&update, &endpoint)?;
            Ok(Some((update, endpoint, meta)))
        }
    }
}

/// Yeni sürüm var mı? Ağ isteği yapar; arayüz iş parçacığı dışında çağrılmalı.
pub async fn check(
    app: &AppHandle,
    settings: &Settings,
) -> Result<Option<AvailableUpdate>, String> {
    Ok(checked_update(app, settings, CHECK_TIMEOUT)
        .await?
        .map(|(_, _, meta)| meta))
}

/// Paketi indirir, imzayı ve SHA-256'yı doğrular, kurar.
///
/// Windows'ta eklenti kurulumu başlatıp uygulamayı kapatır. Linux'ta kurulum
/// tamamlanır; yeni sürümün açılması için arayüz `app_restart` çağırır.
pub async fn install(app: &AppHandle, settings: &Settings) -> Result<String, String> {
    let Some((update, _endpoint, meta)) = checked_update(app, settings, DOWNLOAD_TIMEOUT).await?
    else {
        return Ok(format!(
            "Zaten güncel: v{}. Güncelleme kurulmadı.",
            update_current_version()
        ));
    };

    // Kurulum sırasında durum dosyası bozulursa geri dönebilmek için yedek.
    store::backup_state();

    let progress_app = app.clone();
    let expected_size = meta.size;
    let mut downloaded: u64 = 0;
    let mut last_emit = Instant::now() - Duration::from_secs(1);

    let bytes = update
        .download(
            move |chunk_len, content_length| {
                downloaded += chunk_len as u64;
                let total = content_length.or(if expected_size > 0 {
                    Some(expected_size)
                } else {
                    None
                });
                if last_emit.elapsed() < Duration::from_millis(120) {
                    return;
                }
                last_emit = Instant::now();
                let percent = total
                    .filter(|value| *value > 0)
                    .map(|value| (downloaded as f64 / value as f64 * 100.0).min(100.0));
                let _ = progress_app.emit(
                    PROGRESS_EVENT,
                    ProgressPayload {
                        downloaded,
                        total,
                        percent,
                    },
                );
            },
            || {},
        )
        .await
        .map_err(|err| friendly_error(&err.to_string()))?;

    let actual = sha256_hex(&bytes);
    if actual != meta.sha256 {
        return Err(format!(
            "SHA-256 doğrulaması başarısız. Beklenen {}, indirilen {}. Paket kurulmadı.",
            meta.sha256, actual
        ));
    }

    let _ = app.emit(
        PROGRESS_EVENT,
        ProgressPayload {
            downloaded: bytes.len() as u64,
            total: Some(bytes.len() as u64),
            percent: Some(100.0),
        },
    );

    update
        .install(&bytes)
        .map_err(|err| friendly_error(&err.to_string()))?;

    store::restore_backup_if_missing();

    Ok(format!(
        "v{} indirildi; dijital imza ve SHA-256 doğrulandı, kurulum başlatıldı.",
        meta.version
    ))
}

fn update_current_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sha256_hex_matches_known_value() {
        assert_eq!(
            sha256_hex(b"abc"),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }

    #[test]
    fn platform_is_known() {
        let (os, arch) = expected_platform();
        assert!(["windows", "linux", "darwin"].contains(&os));
        assert!(!arch.is_empty());
    }

    #[test]
    fn https_is_required_outside_debug() {
        let url = Url::parse("https://updates.example.com/v1/download").unwrap();
        assert!(is_https_or_debug_local(&url));
        let plain = Url::parse("http://updates.example.com/v1/download").unwrap();
        assert!(!is_https_or_debug_local(&plain));
        let local = Url::parse("http://127.0.0.1:8787/v1/download").unwrap();
        assert_eq!(is_https_or_debug_local(&local), cfg!(debug_assertions));
    }

    #[test]
    fn download_path_is_exact_endpoint() {
        assert!(is_download_path("/v1/download"));
        assert!(is_download_path("/updates/v1/download"));
        assert!(!is_download_path("/v1/downloads"));
        assert!(!is_download_path("/v1/download/extra"));
    }

    #[test]
    fn bundle_type_must_match() {
        assert!(bundle_matches(Some("appimage"), "appimage").is_ok());
        assert!(bundle_matches(Some("deb"), "deb").is_ok());
        // Ham ikilide paket türü bilinmez; yalnızca boş olmaması yeter.
        assert!(bundle_matches(None, "nsis").is_ok());
        assert!(bundle_matches(Some("appimage"), "deb").is_err());
        assert!(bundle_matches(Some("appimage"), "").is_err());
    }

    #[test]
    fn friendly_errors_are_classified() {
        assert!(friendly_error(
            "The configured updater endpoint must use a secure protocol like `https`."
        )
        .contains("HTTPS"));
        assert!(friendly_error(
            "error sending request for url (https://updates.example.com): connection refused"
        )
        .contains("ulaşılamadı"));
    }
}
