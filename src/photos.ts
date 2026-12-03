/**
 * Photo handling for the tiny books, adapted from Pastvision.
 * Everything happens in the browser: photos are resized here and never uploaded.
 */
import { personById } from './data';
import { Table } from './types';

const MAX_EDGE = 1600;
const ACCEPTED = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_PHOTOS_PER_ADD = 12;

const readDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read this file.'));
    reader.readAsDataURL(blob);
  });

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('This photo could not be opened.'));
    image.src = src;
  });

async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  const canvas = document.createElement('canvas');
  try {
    const image = await loadImage(url);
    const ratio = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser can’t process photos.');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    // Re-encoding also drops EXIF data such as GPS location.
    return canvas.toDataURL('image/jpeg', 0.84);
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = 1;
    canvas.height = 1;
  }
}

export interface ImportResult {
  photos: { id: string; src: string; caption: string }[];
  rejected: string[];
}

export async function importPhotos(files: Iterable<File>): Promise<ImportResult> {
  const result: ImportResult = { photos: [], rejected: [] };
  for (const file of files) {
    if (result.photos.length >= MAX_PHOTOS_PER_ADD) {
      result.rejected.push(`${file.name}: up to ${MAX_PHOTOS_PER_ADD} photos at a time`);
      continue;
    }
    if (!ACCEPTED.has(file.type)) {
      result.rejected.push(`${file.name}: use JPEG, PNG or WebP`);
      continue;
    }
    try {
      const src = await shrink(file);
      result.photos.push({
        id: `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        src,
        caption: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 60),
      });
    } catch (error) {
      result.rejected.push(`${file.name}: ${error instanceof Error ? error.message : 'could not be added'}`);
    }
  }
  return result;
}

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

async function embed(src: string): Promise<string> {
  if (src.startsWith('data:image/')) return src;
  const response = await fetch(new URL(src, document.baseURI));
  if (!response.ok) throw new Error('A photo could not be read.');
  return readDataUrl(await response.blob());
}

/** A single offline HTML file: photos, styles and a tiny page-turning reader, nothing remote. */
export async function exportBookHtml(table: Table): Promise<string> {
  const photos = table.book ?? [];
  const sources = await Promise.all(photos.map((photo) => embed(photo.src)));
  const people = table.seatedIds.map((id) => escapeHtml(personById(id).name)).join(', ');
  const pages = photos
    .map(
      (photo, index) => `<figure class="page" ${index === 0 ? '' : 'hidden'}>
  <img src="${sources[index]}" alt="${escapeHtml(photo.caption)}">
  <figcaption><span>${escapeHtml(photo.caption)}</span><span>${escapeHtml(personById(photo.byId).name)} · ${index + 1} / ${photos.length}</span></figcaption>
</figure>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(table.title)} · tiny book</title>
<style>
:root{color-scheme:light;--bg:#fafaf9;--leaf:#fffdf8;--ink:#1d1d1f;--muted:#86868b}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--ink);font-family:ui-rounded,-apple-system,system-ui,sans-serif;padding:32px 16px}
main{width:min(720px,100%)}
header{margin-bottom:24px}
h1{margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:400;font-size:clamp(34px,6vw,52px);line-height:1.02;letter-spacing:-.01em}
p{margin:8px 0 0;color:var(--muted);font-size:14px}
.book{position:relative;perspective:1600px}
.page{margin:0;padding:14px 14px 0;background:var(--leaf);border-radius:4px 14px 14px 4px;box-shadow:0 2px 6px rgba(0,0,0,.05),0 22px 44px -16px rgba(0,0,0,.25);transform-origin:left center}
.page img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:2px}
.page figcaption{display:flex;justify-content:space-between;gap:12px;padding:14px 4px 16px;font-size:14px;color:var(--muted)}
.page figcaption span:first-child{color:var(--ink);font-family:Georgia,serif;font-size:18px}
nav{display:flex;justify-content:center;gap:10px;margin-top:22px}
button{width:44px;height:44px;border:0;border-radius:50%;background:var(--ink);color:var(--bg);font-size:18px;cursor:pointer}
button:disabled{opacity:.25;cursor:default}
.turn{animation:turn .6s cubic-bezier(.22,1,.36,1)}
@keyframes turn{from{opacity:0;transform:rotateY(-24deg) translateX(12px)}}
@media (prefers-reduced-motion:reduce){.turn{animation:none}}
</style>
</head>
<body>
<main>
<header><h1>${escapeHtml(table.title)}</h1><p>${escapeHtml(table.place)} · ${people}</p></header>
<div class="book">
${pages}
</div>
<nav><button id="prev" aria-label="Previous page">‹</button><button id="next" aria-label="Next page">›</button></nav>
</main>
<script>
(function(){var p=[].slice.call(document.querySelectorAll('.page')),i=0,a=document.getElementById('prev'),b=document.getElementById('next');
function show(n){if(n<0||n>=p.length)return;p[i].hidden=true;i=n;p[i].hidden=false;p[i].classList.remove('turn');void p[i].offsetWidth;p[i].classList.add('turn');a.disabled=i===0;b.disabled=i===p.length-1}
a.onclick=function(){show(i-1)};b.onclick=function(){show(i+1)};
document.addEventListener('keydown',function(e){if(e.key==='ArrowLeft')show(i-1);if(e.key==='ArrowRight')show(i+1)});
a.disabled=true;b.disabled=p.length<2;})();
</script>
</body>
</html>`;
}
