import { describe, expect, it } from 'vitest';
import { createInitialState } from './sample';
import { parseStoredState } from './store';

describe('parseStoredState', () => {
  it('restores saved albums and always opens on the library', () => {
    const { albums } = createInitialState();
    expect(parseStoredState(JSON.stringify({ albums }))).toEqual({ albums, openAlbumId: null });
  });

  it('rejects broken or foreign data, including the old tiny table format', () => {
    expect(parseStoredState('not json')).toBeNull();
    expect(parseStoredState(JSON.stringify({ albums: [{ id: 1 }] }))).toBeNull();
    expect(parseStoredState(JSON.stringify({ tables: [] }))).toBeNull();
  });

  it('keeps ratings and favourites, and drops malformed ones without losing the album', () => {
    const { albums } = createInitialState();
    const [first, second, ...rest] = albums[0].photos;
    const saved = [{ ...albums[0], photos: [{ ...first, rating: 5, favorite: true }, { ...second, rating: 'great', favorite: 'yes' }, ...rest] }];
    const parsed = parseStoredState(JSON.stringify({ albums: saved }))!;
    expect(parsed.albums[0].photos[0]).toMatchObject({ rating: 5, favorite: true });
    expect(parsed.albums[0].photos[1]).toEqual(second);
  });
});
