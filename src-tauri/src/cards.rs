//! Camera cards: noticing them, listing their photos, and reading thumbnails and photos straight off the card.

use serde::Serialize;
use std::collections::BTreeSet;
use std::fs::File;
use std::io::Read;
use std::path::{Component, Path, PathBuf};
use std::time::{Duration, UNIX_EPOCH};
use tauri::ipc::Response;
use tauri::{AppHandle, Emitter};
use tiny_table_media::{album_bytes, read_exif, thumbnail, Kind};

/// Thumbnails, EXIF and the small embedded previews all sit near the start of a camera file.
const HEAD_BYTES: u64 = 1024 * 1024;
const META_BYTES: u64 = 256 * 1024;
const THUMB_EDGE: u32 = 320;

#[derive(Debug, Clone, Serialize, PartialEq, Eq, PartialOrd, Ord)]
#[serde(rename_all = "camelCase")]
pub struct Card {
    pub path: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CardFile {
    pub path: String,
    pub name: String,
    pub folder: String,
    pub bytes: u64,
    pub kind: &'static str,
    pub taken_at: Option<String>,
    pub modified: Option<u64>,
    pub rating: Option<u8>,
}

fn volume_roots() -> Vec<PathBuf> {
    if cfg!(target_os = "macos") {
        return vec![PathBuf::from("/Volumes")];
    }
    let user = std::env::var("USER").unwrap_or_default();
    vec![PathBuf::from(format!("/media/{user}")), PathBuf::from(format!("/run/media/{user}")), PathBuf::from("/media")]
}

/// Mounted volumes that look like camera cards: they have a DCIM folder at the top.
pub fn find_cards() -> Vec<Card> {
    let mut cards = BTreeSet::new();
    for root in volume_roots() {
        let Ok(entries) = std::fs::read_dir(&root) else { continue };
        for entry in entries.flatten() {
            let volume = entry.path();
            if volume.join("DCIM").is_dir() {
                let name = entry.file_name().to_string_lossy().into_owned();
                cards.insert(Card { path: volume.to_string_lossy().into_owned(), name });
            }
        }
    }
    cards.into_iter().collect()
}

/// Only files inside a card's DCIM folder may be read through these commands.
fn checked(path: &str) -> Result<PathBuf, String> {
    let path = Path::new(path).canonicalize().map_err(|_| "这张照片已经不在卡上了".to_string())?;
    let under_root = volume_roots().iter().any(|root| path.starts_with(root));
    let in_dcim = path.components().any(|c| c == Component::Normal("DCIM".as_ref()));
    if under_root && in_dcim && path.is_file() {
        Ok(path)
    } else {
        Err("只能读取存储卡 DCIM 文件夹里的照片".into())
    }
}

fn read_head(path: &Path, limit: u64) -> std::io::Result<Vec<u8>> {
    let mut buf = Vec::new();
    File::open(path)?.take(limit).read_to_end(&mut buf)?;
    Ok(buf)
}

fn walk(dir: &Path, out: &mut Vec<PathBuf>, depth: usize) {
    if depth > 6 {
        return;
    }
    let Ok(entries) = std::fs::read_dir(dir) else { return };
    for entry in entries.flatten() {
        let name = entry.file_name();
        let name = name.to_string_lossy();
        // macOS leaves "._" twins of every file on FAT cards; hidden files are never photos.
        if name.starts_with('.') {
            continue;
        }
        let path = entry.path();
        match entry.file_type() {
            Ok(kind) if kind.is_dir() => walk(&path, out, depth + 1),
            Ok(kind) if kind.is_file() && Kind::from_name(&name) != Kind::Other => out.push(path),
            _ => {}
        }
    }
}

fn describe(path: &Path) -> Option<CardFile> {
    let name = path.file_name()?.to_string_lossy().into_owned();
    let kind = Kind::from_name(&name);
    let meta = std::fs::metadata(path).ok()?;
    let exif = match kind {
        Kind::Jpeg | Kind::Raw | Kind::Heic => read_head(path, META_BYTES).map(|head| read_exif(&head)).unwrap_or_default(),
        _ => Default::default(),
    };
    Some(CardFile {
        path: path.to_string_lossy().into_owned(),
        folder: path.parent().and_then(|p| p.file_name()).map(|n| n.to_string_lossy().into_owned()).unwrap_or_default(),
        name,
        bytes: meta.len(),
        kind: kind.as_str(),
        taken_at: exif.taken_at,
        modified: meta.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64),
        rating: exif.rating,
    })
}

pub fn scan(card: &Path) -> Vec<CardFile> {
    let mut paths = Vec::new();
    walk(&card.join("DCIM"), &mut paths, 0);
    // Reading headers is mostly waiting on the card, so a few threads help.
    let threads = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4).clamp(2, 8);
    let chunk = paths.len().div_ceil(threads).max(1);
    let mut files: Vec<CardFile> = std::thread::scope(|scope| {
        let workers: Vec<_> = paths.chunks(chunk).map(|part| scope.spawn(move || part.iter().filter_map(|p| describe(p)).collect::<Vec<_>>())).collect();
        workers.into_iter().flat_map(|w| w.join().unwrap_or_default()).collect()
    });
    files.sort_by(|a, b| a.taken_at.cmp(&b.taken_at).then(a.modified.cmp(&b.modified)).then(a.name.cmp(&b.name)));
    files
}

#[tauri::command]
pub fn list_cards() -> Vec<Card> {
    find_cards()
}

#[tauri::command]
pub async fn scan_card(path: String) -> Result<Vec<CardFile>, String> {
    let card = PathBuf::from(&path);
    if !find_cards().iter().any(|c| c.path == path) {
        return Err("找不到这张存储卡，可能已经拔出".into());
    }
    tauri::async_runtime::spawn_blocking(move || scan(&card)).await.map_err(|e| e.to_string())
}

/// A small JPEG for the picker, taken from the file's embedded thumbnails. Errors when there is none.
#[tauri::command]
pub async fn card_thumb(path: String) -> Result<Response, String> {
    let path = checked(&path)?;
    tauri::async_runtime::spawn_blocking(move || {
        let kind = Kind::from_name(&path.to_string_lossy());
        let head = read_head(&path, HEAD_BYTES).map_err(|e| e.to_string())?;
        thumbnail(kind, &head, THUMB_EDGE).map(Response::new).ok_or_else(|| "no-thumbnail".to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// The photo that goes into the album: the file itself, or the largest preview inside a RAW file.
#[tauri::command]
pub async fn card_photo(path: String) -> Result<Response, String> {
    let path = checked(&path)?;
    tauri::async_runtime::spawn_blocking(move || {
        let kind = Kind::from_name(&path.to_string_lossy());
        let file = std::fs::read(&path).map_err(|_| "读取失败，存储卡可能已经拔出".to_string())?;
        album_bytes(kind, &file).map(Response::new).ok_or_else(|| "这个 RAW 文件里没有可用的预览图".to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Watches for cards being inserted or removed and tells the window.
pub fn watch(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last: Vec<Card> = Vec::new();
        loop {
            let now = find_cards();
            if now != last {
                let _ = app.emit("cards-changed", &now);
                last = now;
            }
            std::thread::sleep(Duration::from_secs(2));
        }
    });
}
