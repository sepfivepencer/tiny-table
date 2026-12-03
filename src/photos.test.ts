import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialState } from './data';
import { escapeHtml, exportBookHtml } from './photos';

afterEach(() => vi.unstubAllGlobals());

describe('exportBookHtml', () => {
  it('builds a self-contained book with every photo embedded and text escaped', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, blob: async () => new Blob([new Uint8Array([255, 216, 255])], { type: 'image/jpeg' }) })));
    const coast = createInitialState().tables.find((table) => table.id === 't-coast');
    if (!coast?.book) throw new Error('missing sample book');
    const html = await exportBookHtml({ ...coast, title: 'Fish & <chips>' });

    expect(html).toContain('Fish &amp; &lt;chips&gt;');
    expect(html.match(/<figure class="page"/g)).toHaveLength(coast.book.length);
    expect(html).not.toMatch(/(src|href)="(https?:)?\/\//);
    expect(html).toContain('data:image/jpeg;base64,');
  });

  it('escapes all HTML special characters', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  });
});
