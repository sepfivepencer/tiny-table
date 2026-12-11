import { describe, expect, it } from 'vitest';
import { CardFile } from '../desktop';
import { dayOf, groupByDay, pairRawWithJpeg } from './CardImport';

const file = (name: string, extra: Partial<CardFile> = {}): CardFile => ({
  path: `/Volumes/CARD/DCIM/100MSDCF/${name}`,
  name,
  folder: '100MSDCF',
  bytes: 1000,
  kind: /\.(arw|cr3|nef|raf|dng)$/i.test(name) ? 'raw' : 'jpeg',
  takenAt: null,
  modified: null,
  rating: 0,
  ...extra,
});

describe('card import', () => {
  it('hides a RAW that has a JPEG twin and marks the JPEG', () => {
    const files = [file('DSC001.JPG'), file('DSC001.ARW'), file('DSC002.ARW'), file('DSC003.jpg')];
    const { shown, paired } = pairRawWithJpeg(files);
    expect(shown.map((f) => f.name)).toEqual(['DSC001.JPG', 'DSC002.ARW', 'DSC003.jpg']);
    expect([...paired]).toEqual([files[0].path]);
  });

  it('does not pair files from different folders', () => {
    const { shown } = pairRawWithJpeg([file('A.JPG'), file('A.ARW', { folder: '101MSDCF' })]);
    expect(shown).toHaveLength(2);
  });

  it('groups by capture day, newest first, falling back to the file date', () => {
    const modified = new Date(2026, 10, 7, 12).getTime();
    const files = [
      file('a.jpg', { takenAt: '2026-11-08T09:00:00' }),
      file('b.jpg', { modified }),
      file('c.jpg', { takenAt: '2026-11-08T18:00:00' }),
      file('d.jpg'),
    ];
    expect(dayOf(files[1])).toBe('2026-11-07');
    expect(groupByDay(files).map((g) => [g.day, g.files.map((f) => f.name)])).toEqual([
      ['2026-11-08', ['a.jpg', 'c.jpg']],
      ['2026-11-07', ['b.jpg']],
      ['', ['d.jpg']],
    ]);
  });
});
