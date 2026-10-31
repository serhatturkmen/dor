use std::fs;
use std::path::{Path, PathBuf};

use crate::model::Persisted;

pub fn home() -> PathBuf {
    std::env::var("HOME")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("/"))
}

pub fn expand(path: &str) -> PathBuf {
    let p = path.trim();
    if p.is_empty() {
        return PathBuf::new();
    }
    if let Some(rest) = p.strip_prefix("~/") {
        return home().join(rest);
    }
    if p == "~" {
        return home();
    }
    let expanded = if p.contains('$') {
        let mut out = p.to_string();
        for (key, value) in std::env::vars() {
            out = out.replace(&format!("${}", key), &value);
            out = out.replace(&format!("${{{}}}", key), &value);
        }
        out
    } else {
        p.to_string()
    };
    PathBuf::from(expanded)
}

pub fn config_dir() -> PathBuf {
    if let Ok(custom) = std::env::var("DOT_ORKESTRACI_CONFIG") {
        if !custom.trim().is_empty() {
            return PathBuf::from(custom);
        }
    }
    let base = std::env::var("XDG_CONFIG_HOME")
        .map(PathBuf::from)
        .unwrap_or_else(|_| home().join(".config"));
    base.join("dot-orkestraci")
}

pub fn state_path() -> PathBuf {
    config_dir().join("state.json")
}

pub fn load() -> Persisted {
    match fs::read_to_string(state_path()) {
        Ok(text) => serde_json::from_str::<Persisted>(&text).unwrap_or_default(),
        Err(_) => Persisted::default(),
    }
}

pub fn save(state: &Persisted) -> Result<(), String> {
    let path = state_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let text = serde_json::to_string_pretty(state).map_err(|e| e.to_string())?;
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, text).map_err(|e| e.to_string())?;
    // Sağlayıcı belirteçleri düz metin saklandığı için dosyayı yalnızca sahibine aç.
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&tmp, fs::Permissions::from_mode(0o600));
    }
    fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(())
}

pub fn is_dir(path: &str) -> bool {
    !path.is_empty() && Path::new(path).is_dir()
}
