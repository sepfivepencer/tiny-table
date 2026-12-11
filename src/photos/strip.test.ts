import { describe, expect, it } from 'vitest';
import { readExifOrientation, stripJpeg, stripMetadata, stripPng, stripWebp } from './strip';

const enc = (text: string) => Array.from(new TextEncoder().encode(text));
const segment = (marker: number, payload: number[]) => [0xff, marker, (payload.length + 2) >> 8, (payload.length + 2) & 0xff, ...payload];
const includes = (haystack: Uint8Array, needle: number[]) => {
  outer: for (let i = 0; i <= haystack.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) if (haystack[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
};

/** Little-endian Exif with an orientation tag and a GPS-like string in the payload. */
const exif = (orientation: number) => [
  ...enc('Exif\0\0'),
  0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
  0x01, 0x00,
  0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, orientation, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00,
  ...enc('GPS 31.2304N 121.4737E'),
];
const SCAN = [0xff, 0xda, 0x00, 0x08, 1, 2, 3, 4, 5, 6, 0x12, 0x34, 0xff, 0x00, 0x56, 0xff, 0xd9];

const jpeg = (orientation: number) => new Uint8Array([
  0xff, 0xd8,
  ...segment(0xe0, enc('JFIF\0')),
  ...segment(0xe1, exif(orientation)),
  ...segment(0xe1, enc('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>secret</x:xmpmeta>')),
  ...segment(0xe2, enc('ICC_PROFILE\0colour')),
  ...segment(0xed, enc('Photoshop 3.0\0byline')),
  ...segment(0xfe, enc('taken at home')),
  ...segment(0xdb, [0, 1, 2, 3]),
  ...SCAN,
]);

describe('stripJpeg', () => {
  it('removes EXIF, XMP, IPTC and comments but keeps the colour profile and the image data byte for byte', () => {
    const { bytes, removed } = stripJpeg(jpeg(1));
    expect(removed).toEqual(['EXIF', 'XMP', 'IPTC', 'comment']);
    for (const secret of ['GPS', 'secret', 'byline', 'taken at home']) expect(includes(bytes, enc(secret))).toBe(false);
    expect(includes(bytes, enc('ICC_PROFILE'))).toBe(true);
    expect(includes(bytes, enc('JFIF'))).toBe(true);
    expect(Array.from(bytes.subarray(bytes.length - SCAN.length))).toEqual(SCAN);
    expect(includes(bytes, [0xff, 0xe1])).toBe(false);
  });

  it('writes the orientation back so rotated photos stay upright', () => {
    const { bytes } = stripJpeg(jpeg(6));
    expect(includes(bytes, enc('GPS'))).toBe(false);
    const at = bytes.findIndex((value, index) => value === 0xff && bytes[index + 1] === 0xe1);
    const length = (bytes[at + 2] << 8) | bytes[at + 3];
    expect(readExifOrientation(bytes.subarray(at + 4, at + 2 + length))).toBe(6);
  });

  it('refuses files that are not JPEG', () => {
    expect(() => stripJpeg(new Uint8Array([1, 2, 3, 4]))).toThrow();
  });
});

const chunk = (type: string, data: number[]) => [0, 0, 0, data.length, ...enc(type), ...data, 9, 9, 9, 9];
const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

describe('stripPng', () => {
  it('drops text and EXIF chunks and copies the rest untouched', () => {
    const ihdr = chunk('IHDR', [1, 2, 3]);
    const iccp = chunk('iCCP', [4, 5]);
    const idat = chunk('IDAT', [6, 7, 8]);
    const iend = chunk('IEND', []);
    const input = new Uint8Array([...PNG_SIG, ...ihdr, ...chunk('tEXt', enc('Author\0me')), ...iccp, ...chunk('eXIf', [1]), ...idat, ...iend]);
    const { bytes, removed } = stripPng(input);
    expect(removed).toEqual(['tEXt', 'eXIf']);
    expect(Array.from(bytes)).toEqual([...PNG_SIG, ...ihdr, ...iccp, ...idat, ...iend]);
  });
});

const riffChunk = (type: string, data: number[]) => [...enc(type), data.length, 0, 0, 0, ...data, ...(data.length % 2 ? [0] : [])];

describe('stripWebp', () => {
  it('drops EXIF and XMP chunks, clears their flags and fixes the RIFF size', () => {
    const vp8x = riffChunk('VP8X', [0x0c, 0, 0, 0, 1, 0, 0, 1, 0, 0]);
    const image = riffChunk('VP8 ', [1, 2, 3, 4, 5]);
    const body = [...enc('WEBP'), ...vp8x, ...image, ...riffChunk('EXIF', enc('GPS here')), ...riffChunk('XMP ', enc('<x/>'))];
    const input = new Uint8Array([...enc('RIFF'), body.length & 0xff, body.length >> 8, 0, 0, ...body]);
    const { bytes, removed } = stripWebp(input);
    expect(removed).toEqual(['EXIF', 'XMP']);
    expect(includes(bytes, enc('GPS'))).toBe(false);
    expect(bytes[20] & 0x0c).toBe(0);
    expect(new DataView(bytes.buffer).getUint32(4, true)).toBe(bytes.length - 8);
    expect(includes(bytes, [1, 2, 3, 4, 5])).toBe(true);
  });
});

describe('stripMetadata', () => {
  it('leaves other types alone', () => {
    const input = new Uint8Array([1, 2, 3]);
    expect(stripMetadata(input, 'image/gif').bytes).toBe(input);
  });
});
