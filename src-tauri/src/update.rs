use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::model::Settings;
use crate::store;

// ---------------------------------------------------------------------------
//  Güncelleme
//
//  Uygulama şu an iki kaynaktan güncelleme kontrol edebilir:
//    * manifest  — uzak bir JSON dosyası (sürüm + .deb adresi)
//    * git       — yerel bir git deposu (fetch + karşılaştırma + ff-only pull)
//
//  Git tabanlı tam otomatik güncelleme (derle + kur) ileride bu modülün
//  üzerine eklenecek; arayüz ve komutlar bunu destekleyecek şekilde ayrıldı.
// ---------------------------------------------------------------------------

pub fn current_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct GitInfo {
    pub repo: bool,
    pub dir: String,
    pub branch: String,
    pub commit: String,
    pub behind: u32,
    pub ahead: u32,
    pub dirty: bool,
    pub error: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheck {
    pub mode: String,
    pub current_version: String,
    pub latest_version: String,
    pub available: bool,
    pub notes: String,
    pub download_url: String,
    pub published: String,
    pub git: Option<GitInfo>,
    pub error: String,
    pub checked_at: i64,
}

// ---------------------------------------------------------------------------
//  Yardımcılar
// ---------------------------------------------------------------------------
fn now_ts() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

fn tail(text: &str, max: usize) -> String {
    let trimmed = text.trim();
    if trimmed.chars().count() <= max {
        return trimmed.to_string();
    }
    let skip = trimmed.chars().count() - max;
    trimmed.chars().skip(skip).collect()
}

fn run(program: &str, args: &[&str], cwd: Option<&Path>) -> Result<String, String> {
    let mut cmd = Command::new(program);
    cmd.args(args);
    if let Some(dir) = cwd {
        cmd.current_dir(dir);
    }
    let out = cmd
        .output()
        .map_err(|err| format!("{program} çalıştırılamadı: {err}"))?;
    if out.status.success() {
        Ok(String::from_utf8_lossy(&out.stdout).trim().to_string())
    } else {
        let stderr = String::from_utf8_lossy(&out.stderr);
        let stdout = String::from_utf8_lossy(&out.stdout);
        let message = if stderr.trim().is_empty() { stdout } else { stderr };
        Err(tail(&message, 400))
    }
}

fn curl(url: &str) -> Result<String, String> {
    run(
        "curl",
        &["-fsSL", "--max-time", "20", "-H", "Cache-Control: no-cache", url],
        None,
    )
}

/// `1.2.3` / `v1.2.3-beta` gibi sürümleri sayısal olarak karşılaştırır.
fn version_parts(text: &str) -> Vec<u64> {
    text.trim()
        .trim_start_matches('v')
        .split(|c: char| !c.is_ascii_digit())
        .filter(|part| !part.is_empty())
        .map(|part| part.parse::<u64>().unwrap_or(0))
        .collect()
}

fn is_newer(latest: &str, current: &str) -> bool {
    let a = version_parts(latest);
    let b = version_parts(current);
    for index in 0..a.len().max(b.len()) {
        let left = *a.get(index).unwrap_or(&0);
        let right = *b.get(index).unwrap_or(&0);
        if left != right {
            return left > right;
        }
    }
    false
}

fn pick<'a>(value: &'a Value, keys: &[&str]) -> String {
    for key in keys {
        if let Some(text) = value.get(*key).and_then(|item| item.as_str()) {
            if !text.trim().is_empty() {
                return text.trim().to_string();
            }
        }
    }
    String::new()
}

fn git_dir(settings: &Settings) -> PathBuf {
    let configured = settings.update_git_dir.trim();
    if !configured.is_empty() {
        return store::expand(configured);
    }
    // Geliştirme derlemesinde proje kökü derleme zamanında bilinir.
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .map(|path| path.to_path_buf())
        .unwrap_or_else(|| PathBuf::from("."))
}

fn git(settings: &Settings, args: &[&str]) -> Result<String, String> {
    let dir = git_dir(settings);
    run("git", args, Some(&dir))
}

fn git_info(settings: &Settings) -> GitInfo {
    let dir = git_dir(settings);
    let mut info = GitInfo {
        dir: dir.to_string_lossy().to_string(),
        ..Default::default()
    };

    match git(settings, &["rev-parse", "--is-inside-work-tree"]) {
        Ok(value) if value.trim() == "true" => info.repo = true,
        Ok(_) => {
            info.error = "Seçilen klasör bir git deposu değil".into();
            return info;
        }
        Err(err) => {
            info.error = err;
            return info;
        }
    }

    let branch = if settings.update_git_branch.trim().is_empty() {
        git(settings, &["rev-parse", "--abbrev-ref", "HEAD"]).unwrap_or_else(|_| "main".into())
    } else {
        settings.update_git_branch.trim().to_string()
    };

    info.commit = git(settings, &["rev-parse", "--short", "HEAD"]).unwrap_or_default();
    info.dirty = git(settings, &["status", "--porcelain"])
        .map(|text| !text.trim().is_empty())
        .unwrap_or(false);

    // Uzak dalı getir; çevrimdışıysa mevcut bilgiyle devam et.
    if let Err(err) = git(settings, &["fetch", "--quiet", "origin", &branch]) {
        info.error = format!("git fetch: {err}");
    }

    let remote = format!("origin/{branch}");
    if let Ok(counts) = git(
        settings,
        &["rev-list", "--left-right", "--count", &format!("HEAD...{remote}")],
    ) {
        let mut parts = counts.split_whitespace();
        info.ahead = parts.next().and_then(|v| v.parse().ok()).unwrap_or(0);
        info.behind = parts.next().and_then(|v| v.parse().ok()).unwrap_or(0);
    }

    info.branch = branch;
    info
}

/// Uzaktaki (origin/<branch>) Cargo.toml sürümünü okumayı dener.
fn git_remote_version(settings: &Settings, branch: &str) -> String {
    let spec = format!("origin/{branch}:src-tauri/Cargo.toml");
    let Ok(content) = git(settings, &["show", &spec]) else {
        return String::new();
    };
    for line in content.lines() {
        let line = line.trim();
        if let Some(rest) = line.strip_prefix("version") {
            if let Some(value) = rest.split('"').nth(1) {
                return value.trim().to_string();
            }
        }
    }
    String::new()
}

// ---------------------------------------------------------------------------
//  Kontrol
// ---------------------------------------------------------------------------
pub fn check(settings: &Settings) -> UpdateCheck {
    let mode = settings.update_mode.trim().to_lowercase();
    let mut result = UpdateCheck {
        mode: if mode.is_empty() { "off".into() } else { mode.clone() },
        current_version: current_version(),
        checked_at: now_ts(),
        ..Default::default()
    };

    if mode == "manifest" {
        let url = settings.update_manifest_url.trim();
        if url.is_empty() {
            result.error = "Manifest adresi tanımlı değil (Ayarlar → Güncelleme)".into();
            return result;
        }
        let body = match curl(url) {
            Ok(body) => body,
            Err(err) => {
                result.error = format!("Manifest indirilemedi: {err}");
                return result;
            }
        };
        let parsed: Value = match serde_json::from_str(&body) {
            Ok(value) => value,
            Err(err) => {
                result.error = format!("Manifest JSON okunamadı: {err}");
                return result;
            }
        };
        let latest = pick(&parsed, &["version", "latest", "latestVersion"]);
        if latest.is_empty() {
            result.error = "Manifest içinde \"version\" alanı yok".into();
            return result;
        }
        result.latest_version = latest.clone();
        result.notes = pick(&parsed, &["notes", "changelog", "description"]);
        result.download_url = pick(&parsed, &["url", "debUrl", "downloadUrl", "asset"]);
        result.published = pick(&parsed, &["published", "publishedAt", "date"]);
        result.available = is_newer(&latest, &result.current_version);
    } else if mode == "git" {
        let info = git_info(settings);
        let branch = if info.branch.is_empty() { "main".to_string() } else { info.branch.clone() };
        let latest = if info.repo {
            git_remote_version(settings, &branch)
        } else {
            String::new()
        };
        result.latest_version = if latest.is_empty() {
            result.current_version.clone()
        } else {
            latest.clone()
        };
        result.available = info.behind > 0 || (!latest.is_empty() && is_newer(&latest, &result.current_version));
        result.notes = if info.behind > 0 {
            format!("origin/{branch} dalında {} yeni commit var", info.behind)
        } else if !info.error.is_empty() {
            info.error.clone()
        } else {
            "Depo güncel".into()
        };
        if !info.error.is_empty() && !info.repo {
            result.error = info.error.clone();
        }
        result.git = Some(info);
    } else {
        result.error = "Güncelleme kaynağı kapalı (Ayarlar → Güncelleme)".into();
    }

    result
}

// ---------------------------------------------------------------------------
//  Kurulum (.deb)
// ---------------------------------------------------------------------------
fn is_remote(path: &str) -> bool {
    path.starts_with("http://") || path.starts_with("https://")
}

/// .deb dosyasını (URL veya yerel yol) indirir, doğrular ve pkexec ile kurar.
pub fn install(_settings: &Settings, source: &str) -> Result<String, String> {
    let source = source.trim();
    if source.is_empty() {
        return Err("İndirme adresi boş".into());
    }

    let deb_path: PathBuf = if is_remote(source) {
        let file = std::env::temp_dir().join(format!("dot-orkestraci-{}.deb", std::process::id()));
        run(
            "curl",
            &[
                "-fsSL",
                "--max-time",
                "300",
                "-o",
                &file.to_string_lossy(),
                source,
            ],
            None,
        )
        .map_err(|err| format!("Paket indirilemedi: {err}"))?;
        file
    } else {
        store::expand(source)
    };

    if !deb_path.is_file() {
        return Err(format!("Paket bulunamadı: {}", deb_path.display()));
    }

    let head = fs::read(&deb_path)
        .map_err(|err| format!("Paket okunamadı: {err}"))?
        .into_iter()
        .take(8)
        .collect::<Vec<u8>>();
    if !head.starts_with(b"!<arch>") {
        let _ = fs::remove_file(&deb_path);
        return Err("İndirilen dosya geçerli bir .deb paketi değil".into());
    }

    let path = deb_path.to_string_lossy().to_string();
    let output = run(
        "pkexec",
        &[
            "apt-get",
            "install",
            "-y",
            "--allow-downgrades",
            "-o",
            "Dpkg::Options::=--force-confnew",
            &path,
        ],
        None,
    );

    if is_remote(source) {
        let _ = fs::remove_file(&deb_path);
    }

    match output {
        Ok(text) => Ok(if text.is_empty() {
            "Kurulum tamamlandı. Uygulamayı yeniden başlatın.".to_string()
        } else {
            format!("Kurulum tamamlandı. Uygulamayı yeniden başlatın.\n{}", tail(&text, 600))
        }),
        Err(err) => {
            if err.contains("dismissed") || err.contains("Not authorized") || err.contains("polkit") {
                Err("Kurulum iptal edildi veya yetkilendirme reddedildi".into())
            } else {
                Err(format!("Kurulum başarısız: {err}"))
            }
        }
    }
}

// ---------------------------------------------------------------------------
//  Git
// ---------------------------------------------------------------------------
pub fn git_pull(settings: &Settings) -> Result<String, String> {
    let info = git_info(settings);
    if !info.repo {
        return Err(if info.error.is_empty() {
            "Git deposu bulunamadı".into()
        } else {
            info.error
        });
    }
    if info.dirty {
        return Err("Çalışma ağacında kaydedilmemiş değişiklikler var; önce commit/stash yap".into());
    }

    let branch = info.branch.clone();
    let before = info.commit.clone();
    let output = run(
        "git",
        &["pull", "--ff-only", "origin", &branch],
        Some(&git_dir(settings)),
    )?;
    let after = git(settings, &["rev-parse", "--short", "HEAD"]).unwrap_or_default();

    Ok(format!(
        "{before} → {after} ({branch})\n{}\n\nYeni sürümü kullanmak için uygulamayı yeniden derleyip kur: npm run app:build",
        tail(&output, 400)
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn version_comparison() {
        assert!(is_newer("1.0.1", "1.0.0"));
        assert!(is_newer("1.10.0", "1.9.9"));
        assert!(is_newer("v2.0.0", "1.99.99"));
        assert!(!is_newer("1.0.0", "1.0.0"));
        assert!(!is_newer("0.9.9", "1.0.0"));
        assert!(is_newer("1.2", "1.1.9"));
        assert_eq!(version_parts("v1.2.3-beta"), vec![1, 2, 3]);
    }

    #[test]
    fn manifest_mode_requires_url() {
        let mut settings = Settings::default();
        settings.update_mode = "manifest".into();
        let result = check(&settings);
        assert!(result.error.contains("Manifest adresi"));
        assert_eq!(result.current_version, current_version());
    }

    #[test]
    fn off_mode_reports_disabled() {
        let settings = Settings::default();
        let result = check(&settings);
        assert_eq!(result.mode, "off");
        assert!(result.error.contains("kapalı"));
    }
}
