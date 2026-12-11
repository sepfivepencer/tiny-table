/**
 * Bringing photos in. Originals keep every pixel: only metadata is cut out (see strip.ts).
 * The one exception is HEIC, which most browsers can't show; it becomes a full-size JPEG at quality 0.95.
 */
import { blobKey, putBlobs } from '../db';
import { makeId } from '../reducer';
import { Photo } from '../types';
import { stripMetadata } from './strip';

export const THUMB_EDGE = 800;
export const MAX_PHOTOS_PER_ADD = 500;
const LOSSLESS = new Set(['image/jpeg', 'image/png', 'image/webp']);
const HEIC = /^image\/hei[cf]$|\.hei[cf]$/i;

export interface ImportResult {
  photos: Photo[];
  rejected: string[];
}

export const captionFromName = (name: string) =>
  name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 60);

async function decode(blob: Blob): Promise<ImageBitmap> {
  try {
    // Browsers apply the EXIF orientation by default, so width and height come out as displayed.
    return await createImageBitmap(blob);
  } catch {
    throw new Error('这张照片打不开');
  }
}

function encode(bitmap: ImageBitmap, maxEdge: number, type: string, quality: number): Promise<Blob> {
  const ratio = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
  canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
  const context = canvas.getContext('2d');
  if (!context) return Promise.reject(new Error('这个浏览器无法处理照片'));
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => {
      canvas.width = 1;
      canvas.height = 1;
      if (blob) resolve(blob);
      else reject(new Error('照片处理失败'));
    }, type, quality),
  );
}

export const makeThumbnail = (bitmap: ImageBitmap, edge = THUMB_EDGE) => encode(bitmap, edge, 'image/jpeg', 0.85);

/** A small JPEG of any image the browser can open, for when a file brings no thumbnail of its own. */
export async function thumbnailOf(blob: Blob, edge: number): Promise<Blob> {
  const bitmap = await decode(blob);
  try {
    return await makeThumbnail(bitmap, edge);
  } finally {
    bitmap.close();
  }
}

/** Skips the hidden "._" twins macOS leaves on memory cards, and anything that isn't a photo. */
export const isPhotoFile = (file: File) =>
  !file.name.startsWith('.') && (LOSSLESS.has(file.type) || HEIC.test(file.type) || HEIC.test(file.name));

export interface ImportOptions {
  /** Use the file name as the caption. Off for camera files, whose names (DSC_0042) say nothing. */
  captionFromName?: boolean;
  takenAt?: string;
}

/** Prepares one file: privacy-stripped original, thumbnail and its metadata. Nothing is stored yet. */
export async function prepareFile(file: File, options: ImportOptions = {}): Promise<{ photo: Photo; original: Blob; thumb: Blob }> {
  const isHeic = HEIC.test(file.type) || HEIC.test(file.name);
  if (!LOSSLESS.has(file.type) && !isHeic) throw new Error('只支持 JPEG、PNG、WebP 和 HEIC');

  let original: Blob;
  let type: string;
  if (isHeic) {
    const bitmap = await decode(file).catch(() => {
      throw new Error('这个浏览器打不开 HEIC，请先在手机上导出为 JPEG，或用 Mac 版');
    });
    try {
      // Re-encoding also leaves all metadata behind.
      original = await encode(bitmap, Number.MAX_SAFE_INTEGER, 'image/jpeg', 0.95);
    } finally {
      bitmap.close();
    }
    type = 'image/jpeg';
  } else {
    const { bytes } = stripMetadata(new Uint8Array(await file.arrayBuffer()), file.type);
    original = new Blob([bytes as BlobPart], { type: file.type });
    type = file.type;
  }

  const bitmap = await decode(original);
  try {
    const thumb = await makeThumbnail(bitmap);
    return {
      photo: {
        id: makeId('p'),
        caption: options.captionFromName === false ? '' : captionFromName(file.name),
        ...(options.takenAt ? { takenAt: options.takenAt } : {}),
        type,
        bytes: original.size,
        width: bitmap.width,
        height: bitmap.height,
      },
      original,
      thumb,
    };
  } finally {
    bitmap.close();
  }
}

/** Prepares and stores files one at a time, so a big batch never holds every original in memory at once. */
export async function importPhotos(
  files: Iterable<File>,
  onProgress?: (done: number, total: number) => void,
  options: (file: File, index: number) => ImportOptions = () => ({}),
): Promise<ImportResult> {
  const list = Array.from(files);
  const result: ImportResult = { photos: [], rejected: [] };
  for (const [index, file] of list.entries()) {
    if (index >= MAX_PHOTOS_PER_ADD) {
      result.rejected.push(`${file.name}：一次最多 ${MAX_PHOTOS_PER_ADD} 张`);
      continue;
    }
    try {
      const { photo, original, thumb } = await prepareFile(file, options(file, index));
      await putBlobs([[blobKey(photo.id, 'original'), original], [blobKey(photo.id, 'thumb'), thumb]]);
      result.photos.push(photo);
    } catch (error) {
      result.rejected.push(`${file.name}：${error instanceof Error ? error.message : '无法添加'}`);
    }
    onProgress?.(index + 1, list.length);
  }
  return result;
}
