import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { subsetFont } from './index';

const require = createRequire(resolve('package.json'));
const wasm = readFileSync(require.resolve('harfbuzzjs/dist/harfbuzz-subset.wasm'));
const wenkai = new Uint8Array(readFileSync(resolve('src/fonts/lxgw-wenkai-gb.ttf')));

/** Unicode code points in a TrueType font's cmap (format 4 subtables are enough for these fonts). */
function codepoints(font: Uint8Array): Set<number> {
  const view = new DataView(font.buffer, font.byteOffset, font.byteLength);
  const tables = view.getUint16(4);
  let cmap = 0;
  for (let i = 0; i < tables; i += 1) {
    const at = 12 + i * 16;
    if (String.fromCharCode(...font.subarray(at, at + 4)) === 'cmap') cmap = view.getUint32(at + 8);
  }
  const found = new Set<number>();
  for (let i = 0; i < view.getUint16(cmap + 2); i += 1) {
    const sub = cmap + view.getUint32(cmap + 4 + i * 8 + 4);
    if (view.getUint16(sub) !== 4) continue;
    const segs = view.getUint16(sub + 6) / 2;
    const ends = sub + 14;
    const starts = ends + segs * 2 + 2;
    for (let s = 0; s < segs; s += 1) {
      const end = view.getUint16(ends + s * 2);
      for (let c = view.getUint16(starts + s * 2); c <= end && c !== 0xffff; c += 1) found.add(c);
    }
  }
  return found;
}

describe('subsetFont', () => {
  it('keeps exactly the characters an album uses, at a tiny size', async () => {
    const out = await subsetFont(wasm, wenkai, '海岬徒步，Kai 和海浪赛跑');
    expect(out).not.toBeNull();
    const kept = codepoints(out!);
    for (const char of '海岬徒步，Kai和浪赛跑 ') expect(kept.has(char.codePointAt(0)!)).toBe(true);
    expect(kept.has('山'.codePointAt(0)!)).toBe(false);
    expect(out!.byteLength).toBeLessThan(30_000);
    expect(wenkai.byteLength).toBeGreaterThan(3_000_000);
  });

  it('covers the common Chinese characters in the app font', () => {
    const all = codepoints(wenkai);
    for (const char of '的一是了我不人在他有这个上们来到时大地为子中你说生国年着就那和要她出也得里后自以会') {
      expect(all.has(char.codePointAt(0)!)).toBe(true);
    }
  });
});
