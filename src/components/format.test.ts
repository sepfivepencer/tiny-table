import { describe, expect, it } from 'vitest';
import { dateLabel, photoStamp } from './format';

describe('dates', () => {
  it('writes dates with slashes, never 年月日', () => {
    expect(dateLabel('2026-12-11')).toBe('2026/12/11');
    expect(dateLabel('2026-12-11', true)).toBe('2026/12');
    expect(dateLabel('')).toBe('');
    expect(dateLabel('soon')).toBe('');
  });

  it('stamps a photo with when it was taken, else the album date', () => {
    expect(photoStamp('2026-11-08T07:12:30', '2026-12-01')).toBe('2026/11/08');
    expect(photoStamp(undefined, '2026-12-01')).toBe('2026/12/01');
    expect(photoStamp(undefined, '')).toBe('');
  });
});
