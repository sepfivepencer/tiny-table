//! Exports go straight into the Downloads folder, without a save dialog.

use std::path::{Path, PathBuf};
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Manager};

/// Keeps a file name safe for macOS and Windows, never empty.
pub fn clean_name(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .map(|c| if matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|') || c.is_control() { ' ' } else { c })
        .collect();
    let trimmed = cleaned.trim().trim_start_matches('.').trim();
    if trimmed.is_empty() { "tiny table".into() } else { trimmed.chars().take(120).collect() }
}

/// "海岬徒步.html", then "海岬徒步 2.html", "海岬徒步 3.html"... whichever is free.
pub fn free_path(dir: &Path, stem: &str, ext: &str) -> PathBuf {
    let first = dir.join(format!("{stem}.{ext}"));
    if !first.exists() {
        return first;
    }
    (2..)
        .map(|n| dir.join(format!("{stem} {n}.{ext}")))
        .find(|p| !p.exists())
        .expect("an unused file name")
}

fn decode_header(value: &str) -> String {
    // The window sends the name percent-encoded so any language survives an HTTP header.
    let bytes = value.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%'
            && i + 2 < bytes.len()
            && let Some(v) = value.get(i + 1..i + 3).and_then(|hex| u8::from_str_radix(hex, 16).ok())
        {
            out.push(v);
            i += 3;
            continue;
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// Saves the request body as `<name>.html` in Downloads and returns the full path.
#[tauri::command]
pub async fn save_to_downloads(app: AppHandle, request: Request<'_>) -> Result<String, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("没有收到文件内容".into());
    };
    let name = request.headers().get("x-file-name").and_then(|v| v.to_str().ok()).map(decode_header).unwrap_or_default();
    let dir = app.path().download_dir().map_err(|_| "找不到「下载」文件夹".to_string())?;
    let stem = clean_name(name.trim_end_matches(".html"));
    let path = free_path(&dir, &stem, "html");
    std::fs::write(&path, bytes).map_err(|e| format!("写入「下载」文件夹失败：{e}"))?;
    Ok(path.to_string_lossy().into_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_are_safe_and_unique() {
        assert_eq!(clean_name("海岬/徒步: 2026"), "海岬 徒步  2026");
        assert_eq!(clean_name("  ..  "), "tiny table");
        let dir = std::env::temp_dir().join(format!("tt-downloads-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let first = free_path(&dir, "相册", "html");
        std::fs::write(&first, b"x").unwrap();
        assert_eq!(free_path(&dir, "相册", "html").file_name().unwrap(), "相册 2.html");
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn decodes_percent_encoded_names() {
        assert_eq!(decode_header("%E6%B5%B7%E5%B2%AC.html"), "海岬.html");
        assert_eq!(decode_header("100%"), "100%");
    }
}
