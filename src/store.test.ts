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
});
