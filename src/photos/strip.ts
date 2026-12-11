/**
 * Lossless privacy stripping. Metadata (EXIF with GPS, XMP, IPTC, comments, text chunks) is cut out of
 * the file structure; the compressed image data is copied byte for byte, so quality never changes.
 * Kept on purpose: ICC colour profiles (colours stay right) and the EXIF orientation (photos stay upright).
 */

export type StripResult = { bytes: Uint8Array; removed: string[] };

const JPEG_SOI = 0xffd8;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

const concat = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
};

/* ---------------- JPEG ---------------- */

/** Reads the orientation (1 to 8) from an APP1 Exif payload, or 1 when there is none. */
export function readExifOrientation(payload: Uint8Array): number {
  if (payload.length < 14 || ascii(payload, 0, 6) !== 'Exif\0\0') return 1;
  const tiff = payload.subarray(6);
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const order = ascii(tiff, 0, 2);
  if (order !== 'II' && order !== 'MM') return 1;
  const little = order === 'II';
  const ifd = view.getUint32(4, little);
  if (ifd + 2 > tiff.length) return 1;
  const count = view.getUint16(ifd, little);
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > tiff.length) break;
    if (view.getUint16(entry, little) === 0x0112) {
      const value = view.getUint16(entry + 8, little);
      return value >= 1 && value <= 8 ? value : 1;
    }
  }
  return 1;
}

/** A complete APP1 segment whose Exif holds only the orientation tag. */
export function orientationSegment(orientation: number): Uint8Array {
  const payload = new Uint8Array([
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // "Exif\0\0"
    0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, // big-endian TIFF header, IFD0 at 8
    0x00, 0x01, // one entry
    0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, orientation, 0x00, 0x00, // Orientation, SHORT, 1
    0x00, 0x00, 0x00, 0x00, // no next IFD
  ]);
  const length = payload.length + 2;
  return concat([new Uint8Array([0xff, 0xe1, length >> 8, length & 0xff]), payload]);
}

export function stripJpeg(bytes: Uint8Array): StripResult {
  if (bytes.length < 4 || ((bytes[0] << 8) | bytes[1]) !== JPEG_SOI) throw new Error('Not a JPEG file.');
  const kept: Uint8Array[] = [bytes.subarray(0, 2)];
  const removed: string[] = [];
  let orientation = 1;
  let orientationAt = -1;
  let offset = 2;

  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) throw new Error('This JPEG file is damaged.');
    const marker = bytes[offset + 1];
    if (marker === 0xff) { offset += 1; continue; } // fill byte
    // Markers without a length.
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      kept.push(bytes.subarray(offset, offset + 2));
      offset += 2;
      continue;
    }
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    const end = offset + 2 + length;
    if (length < 2 || end > bytes.length) throw new Error('This JPEG file is damaged.');
    const payload = bytes.subarray(offset + 4, end);

    if (marker === 0xda) {
      // Start of scan: everything from here on is image data. Copy it untouched.
      kept.push(bytes.subarray(offset));
      offset = bytes.length;
      break;
    }

    let drop: string | null = null;
    if (marker === 0xe1) {
      if (ascii(payload, 0, 6) === 'Exif\0\0') {
        orientation = readExifOrientation(payload);
        drop = 'EXIF';
      } else {
        drop = 'XMP';
      }
    } else if (marker === 0xed) drop = 'IPTC';
    else if (marker === 0xfe) drop = 'comment';
    else if (marker >= 0xe3 && marker <= 0xef && marker !== 0xee) drop = `APP${marker - 0xe0}`;
    // Kept: APP0 (JFIF), APP2 (ICC profile, MPF), APP14 (Adobe colour transform) and all coding segments.

    if (drop) {
      if (!removed.includes(drop)) removed.push(drop);
      if (drop === 'EXIF' && orientationAt < 0) orientationAt = kept.length;
    } else {
      kept.push(bytes.subarray(offset, end));
    }
    offset = end;
  }
  if (offset < bytes.length) kept.push(bytes.subarray(offset));

  if (orientation !== 1 && orientationAt >= 0) kept.splice(orientationAt, 0, orientationSegment(orientation));
  return { bytes: concat(kept), removed };
}

/* ---------------- PNG ---------------- */

const PNG_DROP = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME']);

export function stripPng(bytes: Uint8Array): StripResult {
  if (!PNG_SIGNATURE.every((value, index) => bytes[index] === value)) throw new Error('Not a PNG file.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const kept: Uint8Array[] = [bytes.subarray(0, 8)];
  const removed: string[] = [];
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = ascii(bytes, offset + 4, 4);
    const end = offset + 12 + length;
    if (end > bytes.length) throw new Error('This PNG file is damaged.');
    if (PNG_DROP.has(type)) {
      if (!removed.includes(type)) removed.push(type);
    } else {
      kept.push(bytes.subarray(offset, end)); // length, type, data and CRC copied as they are
    }
    offset = end;
    if (type === 'IEND') break;
  }
  return { bytes: concat(kept), removed };
}

/* ---------------- WebP ---------------- */

export function stripWebp(bytes: Uint8Array): StripResult {
  if (ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WEBP') throw new Error('Not a WebP file.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const kept: Uint8Array[] = [];
  const removed: string[] = [];
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const type = ascii(bytes, offset, 4);
    const size = view.getUint32(offset + 4, true);
    const end = Math.min(bytes.length, offset + 8 + size + (size & 1));
    if (type === 'EXIF' || type === 'XMP ') {
      removed.push(type.trim());
    } else if (type === 'VP8X') {
      const chunk = bytes.slice(offset, end);
      chunk[8] &= ~(0x08 | 0x04); // clear the EXIF and XMP flags
      kept.push(chunk);
    } else {
      kept.push(bytes.subarray(offset, end));
    }
    offset = end;
  }
  const body = concat(kept);
  const header = new Uint8Array(12);
  header.set(bytes.subarray(0, 12));
  new DataView(header.buffer).setUint32(4, body.length + 4, true);
  return { bytes: concat([header, body]), removed };
}

/** Strips metadata for a supported type, or returns the bytes unchanged for anything else. */
export function stripMetadata(bytes: Uint8Array, type: string): StripResult {
  if (type === 'image/jpeg') return stripJpeg(bytes);
  if (type === 'image/png') return stripPng(bytes);
  if (type === 'image/webp') return stripWebp(bytes);
  return { bytes, removed: [] };
}
