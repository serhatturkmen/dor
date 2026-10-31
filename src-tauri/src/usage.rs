use std::collections::HashMap;
use std::fs;
use std::io::{BufRead, BufReader};
use std::process::Command;
use std::sync::{Arc, Mutex};

use chrono::Datelike;
use serde_json::Value;

use crate::claude;
use crate::model::{Settings, UsageSnapshot};

#[derive(Clone)]
struct CacheEntry {
    mtime: u64,
    size: u64,
    day: String,
    input: u64,
    output: u64,
    count: u64,
    total: u64,
}

#[derive(Default)]
pub struct UsageState {
    files: HashMap<String, CacheEntry>,
    last_cmd: f64,
    cmd_text: String,
}

pub type UsageCache = Arc<Mutex<UsageState>>;

pub fn new_cache() -> UsageCache {
    Arc::new(Mutex::new(UsageState::default()))
}

fn mtime_secs(path: &std::path::Path) -> (u64, u64) {
    match fs::metadata(path) {
        Ok(meta) => {
            let mtime = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|d| d.as_secs())
                .unwrap_or(0);
            (mtime, meta.len())
        }
        Err(_) => (0, 0),
    }
}

fn scan_file(path: &std::path::Path, today: &str) -> (u64, u64, u64, u64) {
    let mut input = 0u64;
    let mut output = 0u64;
    let mut count = 0u64;
    let mut total = 0u64;

    let Ok(file) = fs::File::open(path) else {
        return (0, 0, 0, 0);
    };

    for line in BufReader::new(file).lines().map_while(Result::ok) {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let Ok(value) = serde_json::from_str::<Value>(line) else {
            continue;
        };
        if value.get("type").and_then(|v| v.as_str()) != Some("assistant") {
            continue;
        }
        total += 1;

        let is_today = value
            .get("timestamp")
            .and_then(|v| v.as_str())
            .and_then(|raw| chrono::DateTime::parse_from_rfc3339(raw).ok())
            .map(|dt| {
                let local = dt.with_timezone(&chrono::Local);
                format!(
                    "{:04}-{:02}-{:02}",
                    local.year(),
                    local.month(),
                    local.day()
                ) == today
            })
            .unwrap_or(false);
        if !is_today {
            continue;
        }
        count += 1;

        if let Some(usage) = value.get("message").and_then(|m| m.get("usage")) {
            let get = |key: &str| usage.get(key).and_then(|v| v.as_u64()).unwrap_or(0);
            input += get("input_tokens")
                + get("cache_creation_input_tokens")
                + get("cache_read_input_tokens");
            output += get("output_tokens");
        }
    }

    (input, output, count, total)
}

pub fn snapshot(cache: &UsageCache, settings: &Settings) -> UsageSnapshot {
    let today = chrono::Local::now().format("%Y-%m-%d").to_string();
    let mut snap = UsageSnapshot {
        budget: settings.daily_budget_tokens,
        updated_at: chrono::Utc::now().timestamp_millis() as f64 / 1000.0,
        ..Default::default()
    };

    let root = claude::projects_dir(settings);
    let mut seen: Vec<String> = Vec::new();

    if let Ok(projects) = fs::read_dir(&root) {
        for project in projects.flatten() {
            if !project.path().is_dir() {
                continue;
            }
            let Ok(files) = fs::read_dir(project.path()) else {
                continue;
            };
            for file in files.flatten() {
                let path = file.path();
                if path.extension().and_then(|e| e.to_str()) != Some("jsonl") {
                    continue;
                }
                let key = path.to_string_lossy().to_string();
                seen.push(key.clone());
                let (mtime, size) = mtime_secs(&path);

                let cached = cache.lock().ok().and_then(|guard| {
                    guard
                        .files
                        .get(&key)
                        .filter(|entry| entry.mtime == mtime && entry.size == size && entry.day == today)
                        .cloned()
                });

                let entry = if let Some(entry) = cached {
                    entry
                } else {
                    let (input, output, count, total) = scan_file(&path, &today);
                    let entry = CacheEntry {
                        mtime,
                        size,
                        day: today.clone(),
                        input,
                        output,
                        count,
                        total,
                    };
                    if let Ok(mut guard) = cache.lock() {
                        guard.files.insert(key.clone(), entry.clone());
                    }
                    entry
                };

                snap.today_input += entry.input;
                snap.today_output += entry.output;
                snap.today_outputs += entry.count;
                snap.total_outputs += entry.total;
            }
        }
    }

    if let Ok(mut guard) = cache.lock() {
        guard.files.retain(|key, _| seen.contains(key));
        if settings.usage_mode == "command" && !settings.usage_command.trim().is_empty() {
            let refresh = settings.usage_refresh_s.max(5) as f64;
            let now = snap.updated_at;
            if now - guard.last_cmd > refresh {
                guard.cmd_text = run_usage_command(&settings.usage_command);
                guard.last_cmd = now;
            }
            snap.command_text = guard.cmd_text.clone();
        }
    }

    snap.today_tokens = snap.today_input + snap.today_output;
    snap
}

fn run_usage_command(command: &str) -> String {
    let output = Command::new("timeout")
        .arg("12")
        .arg("sh")
        .arg("-lc")
        .arg(command)
        .output();

    match output {
        Ok(out) => {
            let mut text = String::from_utf8_lossy(&out.stdout).trim().to_string();
            if text.is_empty() {
                text = String::from_utf8_lossy(&out.stderr).trim().to_string();
            }
            text.chars().take(400).collect()
        }
        Err(err) => format!("komut hatası: {err}"),
    }
}
