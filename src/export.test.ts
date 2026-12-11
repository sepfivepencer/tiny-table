import { describe, expect, it } from 'vitest';
import { ALBUM_FORMAT_VERSION, escapeHtml, estimateExportBytes, exportAlbum, LARGE_EXPORT_BYTES, photoExportBytes, readAlbumFile, sha256 } from './export';
import { sampleAlbum } from './sample';
import { Photo } from './types';

const big: Photo = { id: 'b', caption: '', type: 'image/jpeg', bytes: 8_000_000, width: 5120, height: 3840 };

describe('export size', () => {
  it('keeps originals untouched and only shrinks large photos for sharing', () => {
    expect(photoExportBytes(big, 'original')).toBe(8_000_000);
    expect(photoExportBytes(big, 'share')).toBe(1_800_000);
    const small = sampleAlbum().photos[0];
    expect(photoExportBytes(small, 'share')).toBe(small.bytes);
  });

  it('accounts for base64 and flags albums that get too large', () => {
    const album = { ...sampleAlbum(), photos: Array.from({ length: 60 }, (_, i) => ({ ...big, id: `b${i}` })) };
    expect(estimateExportBytes(album, 'original')).toBeGreaterThan(60 * 8_000_000 * 1.33);
    expect(estimateExportBytes(album, 'original')).toBeGreaterThan(LARGE_EXPORT_BYTES);
    expect(estimateExportBytes(album, 'share')).toBeLessThan(LARGE_EXPORT_BYTES);
  });
});

describe('exportAlbum', () => {
  it('builds one self-contained file with every photo embedded once and text escaped', async () => {
    const album = { ...sampleAlbum(), title: 'Fish & <chips>' };
    const file = await exportAlbum(album, {
      quality: 'original',
      load: async () => new Blob([new Uint8Array([255, 216, 255, 217])], { type: 'image/jpeg' }),
    });
    const html = await file.text();
    expect(html).toContain('<title>Fish &amp; &lt;chips&gt;</title>');
    expect(html.match(/<script type="text\/plain" id="p\d+"/g)).toHaveLength(album.photos.length);
    expect(html.match(/<figure class="slide"/g)).toHaveLength(album.photos.length);
    expect(html).toContain('/9j/2Q=='); // the photo bytes, base64
    expect(html).not.toMatch(/(src|href)="(https?:)?\/\//);
    // The visible page comes before the heavy photo data.
    expect(html.indexOf('<main')).toBeLessThan(html.indexOf('id="p0"'));
  });

  it('escapes all HTML special characters', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  });
});

describe('album manifest', () => {
  const bytes = (n: number) => new Blob([new Uint8Array([255, 216, n, 255, 217])], { type: 'image/jpeg' });

  async function exported(caption = '海边') {
    const base = sampleAlbum();
    const album = { ...base, photos: base.photos.map((photo, i) => ({ ...photo, caption: i === 0 ? caption : photo.caption, takenAt: i === 0 ? '2026-11-08T09:30:00' : undefined })) };
    const html = await (await exportAlbum(album, { quality: 'original', load: async (photo) => bytes(album.photos.findIndex((p) => p.id === photo.id)), now: new Date('2026-12-11T00:00:00Z') })).text();
    return { album, html };
  }

  it('reads an exported album back with its text and every photo, byte for byte', async () => {
    const { album, html } = await exported();
    const result = await readAlbumFile(html);
    expect(result).not.toBeNull();
    const { manifest, photos } = result!;
    expect(manifest).toMatchObject({ format: 'tiny-table-album', version: ALBUM_FORMAT_VERSION, generator: 'tiny table', quality: 'original', title: album.title, place: album.place, date: album.date, exportedAt: '2026-12-11T00:00:00.000Z' });
    expect(manifest.photos).toHaveLength(album.photos.length);
    expect(manifest.photos[0]).toMatchObject({ caption: '海边', takenAt: '2026-11-08T09:30:00', type: 'image/jpeg', bytes: 5 });
    for (const [i, photo] of photos.entries()) {
      expect(new Uint8Array(await photo.arrayBuffer())).toEqual(new Uint8Array(await bytes(i).arrayBuffer()));
      expect(manifest.photos[i].sha256).toBe(await sha256(bytes(i)));
    }
  });

  it('keeps the manifest safe when a caption contains markup', async () => {
    const { html } = await exported('</script><script>alert(1)</script>');
    expect(html).not.toContain('</script><script>alert(1)');
    const result = await readAlbumFile(html);
    expect(result!.manifest.photos[0].caption).toBe('</script><script>alert(1)</script>');
  });

  it('refuses files it did not make, newer formats and damaged photos', async () => {
    expect(await readAlbumFile('<html><body>hello</body></html>')).toBeNull();
    const { html } = await exported();
    expect(await readAlbumFile(html.replace('"version":1', '"version":99'))).toBeNull();
    const damaged = html.replace(/(id="p0"[^>]*>)([A-Za-z0-9+/]{4})/, (_, open: string) => `${open}AAAA`);
    await expect(readAlbumFile(damaged)).rejects.toThrow(/damaged/);
  });
});

describe('album typography', () => {
  it('stamps each photo with its date in slashes and embeds only the fonts it needs', async () => {
    const base = sampleAlbum();
    const album = { ...base, photos: base.photos.map((photo, i) => ({ ...photo, takenAt: i === 0 ? '2026-12-11T09:30:00' : undefined })) };
    let asked = '';
    const html = await (await exportAlbum(album, {
      quality: 'original',
      load: async () => new Blob([new Uint8Array([255, 216, 255, 217])], { type: 'image/jpeg' }),
      fonts: async (text) => { asked = text; return "@font-face{font-family:'tt-text';src:url(data:font/ttf;base64,AAAA)}"; },
    })).text();
    expect(html).toContain('<time class="stamp" datetime="2026-12-11">2026/12/11</time>');
    expect(html).toContain('<time class="stamp" datetime="2026-11-08">2026/11/08</time>'); // album date as fallback
    expect(html).toContain('北岬小径 · 2026/11/08 · 5 张照片');
    expect(html).not.toMatch(/\d+ 年 \d+ 月/);
    expect(html).toContain("font-family:'tt-text';src:url(data:font/ttf;base64,AAAA)");
    expect(asked).toContain(album.title);
    expect(asked).toContain(album.photos[1].caption);
  });

  it('still exports when the fonts cannot be loaded', async () => {
    const html = await (await exportAlbum(sampleAlbum(), {
      quality: 'original',
      load: async () => new Blob([new Uint8Array([255, 216, 255, 217])], { type: 'image/jpeg' }),
      fonts: async () => { throw new Error('offline'); },
    })).text();
    expect(html).toContain('<figure class="slide"');
  });
});
