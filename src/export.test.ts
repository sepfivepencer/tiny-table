import { describe, expect, it } from 'vitest';
import { escapeHtml, estimateExportBytes, exportAlbum, LARGE_EXPORT_BYTES, photoExportBytes } from './export';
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
