/**
 * The album's two typefaces, for the app and for exported files.
 *
 * - tt-text: LXGW WenKai (霞鹜文楷, SIL OFL 1.1) for album titles and captions. The app ships the 6,763 GB2312
 *   characters plus Latin and punctuation; anything rarer falls back to the system's Kaiti, then the system font.
 * - tt-date: DSEG7 Classic digits with the DSEG14 slash (SIL OFL 1.1), the seven-segment stamp under each photo.
 *
 * An exported file carries only the characters its album uses, cut out with HarfBuzz's subsetter, so a small
 * album adds a few dozen KB and even a long trip stays well under 1 MB of type.
 */
import subsetWasmUrl from 'harfbuzzjs/dist/harfbuzz-subset.wasm?url';
import dateFontUrl from './tt-date.woff2?url';
import textFontUrl from './lxgw-wenkai-gb.ttf?url';

interface SubsetExports {
  memory: WebAssembly.Memory;
  malloc(size: number): number;
  free(ptr: number): void;
  hb_blob_create(data: number, length: number, mode: number, user: number, destroy: number): number;
  hb_blob_destroy(blob: number): void;
  hb_blob_get_data(blob: number, length: number): number;
  hb_blob_get_length(blob: number): number;
  hb_face_create(blob: number, index: number): number;
  hb_face_destroy(face: number): void;
  hb_face_reference_blob(face: number): number;
  hb_set_add(set: number, codepoint: number): void;
  hb_subset_input_create_or_fail(): number;
  hb_subset_input_destroy(input: number): void;
  hb_subset_input_unicode_set(input: number): number;
  hb_subset_or_fail(face: number, input: number): number;
}

const HB_MEMORY_MODE_WRITABLE = 2;

/** Keeps only the glyphs for `text` (plus a space). Returns null when HarfBuzz cannot cut this font. */
export async function subsetFont(wasm: BufferSource, font: Uint8Array, text: string): Promise<Uint8Array | null> {
  const { instance } = await WebAssembly.instantiate(wasm);
  const hb = instance.exports as unknown as SubsetExports;
  const heap = () => new Uint8Array(hb.memory.buffer);
  const fontPtr = hb.malloc(font.byteLength);
  heap().set(font, fontPtr);
  const blob = hb.hb_blob_create(fontPtr, font.byteLength, HB_MEMORY_MODE_WRITABLE, 0, 0);
  const face = hb.hb_face_create(blob, 0);
  hb.hb_blob_destroy(blob);
  const input = hb.hb_subset_input_create_or_fail();
  try {
    if (!input) return null;
    const unicodes = hb.hb_subset_input_unicode_set(input);
    for (const char of new Set(` ${text}`)) hb.hb_set_add(unicodes, char.codePointAt(0) ?? 32);
    const subset = hb.hb_subset_or_fail(face, input);
    if (!subset) return null;
    const result = hb.hb_face_reference_blob(subset);
    const start = hb.hb_blob_get_data(result, 0);
    const out = heap().slice(start, start + hb.hb_blob_get_length(result));
    hb.hb_blob_destroy(result);
    hb.hb_face_destroy(subset);
    return out.byteLength ? out : null;
  } finally {
    if (input) hb.hb_subset_input_destroy(input);
    hb.hb_face_destroy(face);
    hb.free(fontPtr);
  }
}

const bytesOf = async (url: string) => {
  // Small files are inlined by the build as data: URLs; decode those here, since the Mac app's
  // content security policy does not let fetch() read data: URLs.
  if (url.startsWith('data:')) return Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  const response = await fetch(new URL(url, document.baseURI));
  if (!response.ok) throw new Error(`Could not read ${url}`);
  return new Uint8Array(await response.arrayBuffer());
};

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/**
 * @font-face rules for an exported album, with the fonts inside as data: URIs. If a font cannot be read or cut,
 * its rule is left out and the page falls back to system type, so an export never fails over typography.
 */
export async function exportFontCss(text: string): Promise<string> {
  const rules: string[] = [];
  try {
    const [wasm, font] = await Promise.all([bytesOf(subsetWasmUrl), bytesOf(textFontUrl)]);
    const subset = await subsetFont(wasm, font, text);
    if (subset) rules.push(`@font-face{font-family:'tt-text';src:url(data:font/ttf;base64,${toBase64(subset)}) format('truetype')}`);
  } catch {
    // System type instead.
  }
  try {
    rules.push(`@font-face{font-family:'tt-date';src:url(data:font/woff2;base64,${toBase64(await bytesOf(dateFontUrl))}) format('woff2')}`);
  } catch {
    // System type instead.
  }
  return rules.join('\n');
}
