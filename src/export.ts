/**
 * Exporting an album as one offline HTML file.
 *
 * Every photo is a plain <img src="data:..."> with loading="lazy", so the album shows with JavaScript turned
 * off. That matters on phones: the iPhone Files app, WeChat, Mail and AirDrop open an HTML file in a Quick Look
 * preview that never runs scripts. The browser only decodes the photos near the screen, and the small script at
 * the end adds the arrow buttons and keys where scripts do run.
 *
 * The file also carries a small versioned manifest (<script type="application/json" id="tt-album">) with the
 * album text and a SHA-256 fingerprint of every photo, so tiny table can open a received album later, keep
 * editing it, and merge albums without duplicating photos.
 */
import { dateLabel, photoStamp } from './components/format';
import { blobKey, getBlob } from './db';
import { exportFontCss } from './fonts';
import { Album, isRating, Photo } from './types';

export type ExportQuality = 'original' | 'share';

/** The share setting caps the long edge. Smaller photos are always embedded untouched. */
export const SHARE_EDGE = 2560;
const SHARE_QUALITY = 0.9;
/** Above this, suggest the share setting: big files open slowly and many apps refuse to send them. */
export const LARGE_EXPORT_BYTES = 300 * 1024 * 1024;
const BASE64_RATIO = 4 / 3;
/** The page, its script and the album's typefaces (cut down to the characters it uses). */
const PAGE_OVERHEAD = 64 * 1024;

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

const needsShrink = (photo: Photo) => Math.max(photo.width, photo.height) > SHARE_EDGE;

/** Bytes one photo adds to the file, before base64. Shrunk photos are estimated from their pixel count. */
export function photoExportBytes(photo: Photo, quality: ExportQuality): number {
  if (quality === 'original' || !needsShrink(photo)) return photo.bytes;
  const scale = SHARE_EDGE / Math.max(photo.width, photo.height);
  return Math.round(photo.bytes * scale * scale * 0.9);
}

export function estimateExportBytes(album: Album, quality: ExportQuality): number {
  const photos = album.photos.reduce((sum, photo) => sum + photoExportBytes(photo, quality), 0);
  return Math.round(photos * BASE64_RATIO) + PAGE_OVERHEAD;
}

export const formatBytes = (bytes: number) =>
  bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`;

export async function loadOriginal(photo: Photo): Promise<Blob> {
  if (photo.src) {
    const response = await fetch(new URL(photo.src, document.baseURI));
    if (!response.ok) throw new Error('A sample photo could not be read.');
    return response.blob();
  }
  const blob = await getBlob(blobKey(photo.id, 'original'));
  if (!blob) throw new Error(`“${photo.caption || 'A photo'}” is missing from this device.`);
  return blob;
}

async function shrink(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  try {
    const scale = SHARE_EDGE / Math.max(bitmap.width, bitmap.height);
    if (scale >= 1) return blob;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    if (!context) return blob;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve) => canvas.toBlob((out) => resolve(out ?? blob), 'image/jpeg', SHARE_QUALITY));
  } finally {
    bitmap.close();
  }
}

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export const ALBUM_FORMAT = 'tiny-table-album';
/** 2: photos live in <img src="data:...">. 1 kept them in <script type="text/plain"> and is still read. */
export const ALBUM_FORMAT_VERSION = 2;

export interface AlbumManifest {
  format: typeof ALBUM_FORMAT;
  version: number;
  generator: string;
  exportedAt: string;
  quality: ExportQuality;
  title: string;
  place: string;
  date: string;
  photos: {
    caption: string;
    type: string;
    width: number;
    height: number;
    bytes: number;
    takenAt?: string;
    /** 1–5 stars; added after version 2 shipped, so older files simply leave it out. */
    rating?: number;
    favorite?: boolean;
    sha256: string;
  }[];
}

export async function sha256(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** JSON that is safe inside a <script> element: no "</script>" or "<!--" can appear. */
const scriptJson = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

/** Stars and heart as plain text, so they show in phone previews that never run scripts. */
export function ratingHtml(photo: Pick<Photo, 'rating' | 'favorite'>): string {
  const rating = isRating(photo.rating) ? photo.rating : 0;
  if (!rating && !photo.favorite) return '';
  const label = [rating ? `${rating} 星` : '', photo.favorite ? '收藏' : ''].filter(Boolean).join('，');
  const stars = rating ? `<b>${'★'.repeat(rating)}</b>${'☆'.repeat(5 - rating)}` : '';
  const heart = photo.favorite ? '<i>♥</i>' : '';
  return `<span class="rt" role="img" aria-label="${label}">${stars}${heart}</span>`;
}

export interface ExportOptions {
  quality: ExportQuality;
  onProgress?: (done: number, total: number) => void;
  /** Swappable for tests. */
  load?: (photo: Photo) => Promise<Blob>;
  /** @font-face rules for the given text. Swappable for tests. */
  fonts?: (text: string) => Promise<string>;
  now?: Date;
}

/**
 * Reads an exported album back: its manifest and the photo bytes, checked against their fingerprints.
 * Returns null for files tiny table did not make, or from a newer format it does not understand.
 */
export async function readAlbumFile(html: string): Promise<{ manifest: AlbumManifest; photos: Blob[] } | null> {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const raw = doc.getElementById('tt-album')?.textContent;
  if (!raw) return null;
  let manifest: AlbumManifest;
  try {
    manifest = JSON.parse(raw) as AlbumManifest;
  } catch {
    return null;
  }
  if (manifest?.format !== ALBUM_FORMAT || typeof manifest.version !== 'number' || manifest.version > ALBUM_FORMAT_VERSION) return null;
  if (!Array.isArray(manifest.photos)) return null;
  // Ratings are optional: files from before ratings have none, and anything malformed is dropped, not fatal.
  manifest.photos = manifest.photos.map((entry) => {
    const { rating, favorite, ...rest } = entry;
    return { ...rest, ...(isRating(rating) ? { rating } : {}), ...(favorite === true ? { favorite: true } : {}) };
  });
  const photos: Blob[] = [];
  for (const [index, entry] of manifest.photos.entries()) {
    const el = doc.getElementById(`p${index}`);
    const data = manifest.version >= 2 ? el?.getAttribute('src')?.replace(/^data:[^,]*;base64,/, '') : el?.textContent?.trim();
    if (!data) throw new Error(`Photo ${index + 1} is missing from the file.`);
    const binary = atob(data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    const blob = new Blob([bytes], { type: entry.type });
    if ((await sha256(blob)) !== entry.sha256) throw new Error(`Photo ${index + 1} is damaged.`);
    photos.push(blob);
  }
  return { manifest, photos };
}

/** Builds the file in parts, so the caller can hand a Blob to the save dialog without one giant string. */
export async function exportAlbum(album: Album, options: ExportOptions): Promise<Blob> {
  const load = options.load ?? loadOriginal;
  const total = album.photos.length;
  const meta = [escapeHtml(album.place), dateLabel(album.date), `${total} 张照片`].filter(Boolean).join(' · ');
  // The title comes first, so it shows while the browser is still reading the photos.
  const fontText = [album.title, ...album.photos.map((photo) => photo.caption)].join('');
  const fontCss = await (options.fonts ?? exportFontCss)(fontText).catch(() => '');
  const parts: BlobPart[] = [head(album.title, meta, fontCss), '<main class="track" id="track" tabindex="0" aria-label="照片">\n'];
  const manifest: AlbumManifest = {
    format: ALBUM_FORMAT,
    version: ALBUM_FORMAT_VERSION,
    generator: 'tiny table',
    exportedAt: (options.now ?? new Date()).toISOString(),
    quality: options.quality,
    title: album.title,
    place: album.place,
    date: album.date,
    photos: [],
  };
  for (const [index, photo] of album.photos.entries()) {
    let blob = await load(photo);
    let { width, height } = photo;
    if (options.quality === 'share' && needsShrink(photo)) {
      const shrunk = await shrink(blob);
      if (shrunk !== blob) {
        const scale = SHARE_EDGE / Math.max(width, height);
        [width, height] = [Math.round(width * scale), Math.round(height * scale)];
      }
      blob = shrunk;
    }
    const type = blob.type || photo.type;
    manifest.photos.push({
      caption: photo.caption,
      type,
      width,
      height,
      bytes: blob.size,
      ...(photo.takenAt ? { takenAt: photo.takenAt } : {}),
      ...(isRating(photo.rating) ? { rating: photo.rating } : {}),
      ...(photo.favorite ? { favorite: true } : {}),
      sha256: await sha256(blob),
    });
    const caption = escapeHtml(photo.caption);
    // The first photo loads right away; the rest wait until they come near the screen.
    const lazy = index === 0 ? '' : ' loading="lazy"';
    // Each photo becomes its own Blob right away, so its text can be freed (and spilled to disk by the browser).
    const stamp = photoStamp(photo.takenAt, album.date);
    parts.push(new Blob([
      `<figure class="slide" style="--ar:${(width / height).toFixed(4)}"><div class="ph" style="aspect-ratio:${width}/${height}">`,
      `<img id="p${index}" alt="${caption}" width="${width}" height="${height}" decoding="async"${lazy} src="data:${escapeHtml(type)};base64,`,
      await toBase64(blob),
      `"></div><figcaption><span class="cap">${caption}</span><span class="side">${stamp ? `<time class="stamp" datetime="${stamp.replace(/\//g, '-')}">${stamp}</time>` : ''}${ratingHtml(photo)}<span>${index + 1} / ${total}</span></span></figcaption></figure>\n`,
    ]));
    options.onProgress?.(index + 1, total);
  }
  parts.push('</main>\n', NAV, `<script type="application/json" id="tt-album">${scriptJson(manifest)}</script>\n`, TAIL);
  return new Blob(parts, { type: 'text/html;charset=utf-8' });
}

const head = (title: string, meta: string, fontCss: string) => `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
${fontCss}
:root{color-scheme:light dark;--bg:#fff;--bg2:#f5f5f7;--ink:#1d1d1f;--muted:#6e6e73;--fill:rgba(0,0,0,.05)}
@media (prefers-color-scheme:dark){:root{--bg:#000;--bg2:#1d1d1f;--ink:#f5f5f7;--muted:#a1a1a6;--fill:rgba(255,255,255,.1)}}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.47 -apple-system,BlinkMacSystemFont,'PingFang SC','Helvetica Neue','Microsoft YaHei',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
header{text-align:center;padding:56px 22px 28px}
h1{margin:0;font-family:'tt-text','Kaiti SC','STKaiti',-apple-system,'PingFang SC',sans-serif;font-size:clamp(34px,5vw,52px);font-weight:400;letter-spacing:.02em;line-height:1.12}
header p{margin:8px 0 0;color:var(--muted)}
.track{display:flex;gap:16px;overflow-x:auto;scroll-snap-type:x mandatory;padding:0 max(22px,calc(50% - 480px));scrollbar-width:none}
.track::-webkit-scrollbar{display:none}
.slide{flex:0 0 min(960px,calc(100% - 44px),calc(78vh * var(--ar,1.5)));scroll-snap-align:center;margin:0}
.ph{position:relative;border-radius:16px;overflow:hidden;background:var(--bg2)}
.ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
figcaption{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:14px 4px 0;font-size:15px}
.cap{font-family:'tt-text','Kaiti SC','STKaiti',-apple-system,'PingFang SC',sans-serif;font-size:17px}
.side{display:flex;align-items:baseline;gap:14px;color:var(--muted);white-space:nowrap;font-size:14px}
.stamp{font-family:'tt-date',ui-monospace,monospace;font-size:12px;letter-spacing:.12em}
.cap{flex:1}
.side>span:last-child{color:var(--muted);white-space:nowrap}
.rt{color:var(--muted);letter-spacing:.08em;white-space:nowrap}
.rt b{color:#ff9f0a;font-weight:400}
.rt i{color:#e30000;font-style:normal;margin-left:6px}
nav{display:none;justify-content:center;gap:16px;padding:24px 0 48px}
.js nav{display:flex}
button{width:44px;height:44px;border:0;border-radius:50%;background:var(--fill);color:var(--ink);font-size:20px;cursor:pointer}
button:disabled{opacity:.3;cursor:default}
</style>
</head>
<body>
<header><h1>${escapeHtml(title)}</h1><p>${meta}</p></header>
`;

/** Without scripts the photos still scroll by touch; the buttons only appear where they work. */
const NAV = `<nav><button id="prev" aria-label="上一张">‹</button><button id="next" aria-label="下一张">›</button></nav>
`;

const TAIL = `<script>
(function(){
document.documentElement.className+=' js';
var t=document.getElementById('track'),s=[].slice.call(t.children),cur=0;
function show(i){cur=i;document.getElementById('prev').disabled=i===0;document.getElementById('next').disabled=i>=s.length-1;}
function current(){var c=t.scrollLeft+t.clientWidth/2,best=0,d=1e9;s.forEach(function(el,i){var m=Math.abs(el.offsetLeft+el.offsetWidth/2-c);if(m<d){d=m;best=i}});return best;}
function go(i){if(i<0||i>=s.length)return;s[i].scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'});}
var raf=0;t.addEventListener('scroll',function(){cancelAnimationFrame(raf);raf=requestAnimationFrame(function(){var i=current();if(i!==cur)show(i)})},{passive:true});
document.getElementById('prev').onclick=function(){go(cur-1)};document.getElementById('next').onclick=function(){go(cur+1)};
document.addEventListener('keydown',function(e){if(e.key==='ArrowLeft')go(cur-1);if(e.key==='ArrowRight')go(cur+1)});
show(0);
})();
</script>
</body>
</html>`;
