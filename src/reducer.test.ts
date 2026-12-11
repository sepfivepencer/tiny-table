import { describe, expect, it } from 'vitest';
import { reducer } from './reducer';
import { createInitialState } from './sample';
import { Photo } from './types';

const photo = (id: string): Photo => ({ id, caption: id, type: 'image/jpeg', bytes: 100, width: 4, height: 3 });

describe('reducer', () => {
  it('creates an album and opens it', () => {
    const state = reducer(createInitialState(), { type: 'create_album', id: 'a1', now: 5 });
    expect(state.openAlbumId).toBe('a1');
    expect(state.albums[0]).toMatchObject({ id: 'a1', title: '未命名相册', photos: [], createdAt: 5 });
  });

  it('adds, reorders, captions and removes photos', () => {
    let state = reducer(createInitialState(), { type: 'create_album', id: 'a1' });
    state = reducer(state, { type: 'add_photos', albumId: 'a1', photos: [photo('p1'), photo('p2'), photo('p3')] });
    state = reducer(state, { type: 'add_photos', albumId: 'a1', photos: [photo('p1')] });
    state = reducer(state, { type: 'move_photo', albumId: 'a1', photoId: 'p3', to: 0 });
    state = reducer(state, { type: 'set_caption', albumId: 'a1', photoId: 'p2', caption: '海边' });
    state = reducer(state, { type: 'remove_photo', albumId: 'a1', photoId: 'p1' });
    const album = state.albums.find((item) => item.id === 'a1');
    expect(album?.photos.map((item) => item.id)).toEqual(['p3', 'p2']);
    expect(album?.photos[1].caption).toBe('海边');
  });

  it('only accepts real dates and deletes albums', () => {
    let state = reducer(createInitialState(), { type: 'create_album', id: 'a1' });
    state = reducer(state, { type: 'update_album', albumId: 'a1', patch: { date: 'tomorrow', title: '毕业旅行' } });
    expect(state.albums[0]).toMatchObject({ date: '', title: '毕业旅行' });
    state = reducer(state, { type: 'update_album', albumId: 'a1', patch: { date: '2026-06-30' } });
    expect(state.albums[0].date).toBe('2026-06-30');
    state = reducer(state, { type: 'delete_album', albumId: 'a1' });
    expect(state.openAlbumId).toBeNull();
    expect(state.albums.some((item) => item.id === 'a1')).toBe(false);
  });

  it('rates and favourites a photo, and clears both', () => {
    let state = reducer(createInitialState(), { type: 'create_album', id: 'a1' });
    state = reducer(state, { type: 'add_photos', albumId: 'a1', photos: [photo('p1'), photo('p2')] });
    state = reducer(state, { type: 'rate_photo', albumId: 'a1', photoId: 'p1', rating: 4 });
    state = reducer(state, { type: 'set_favorite', albumId: 'a1', photoId: 'p1', favorite: true });
    state = reducer(state, { type: 'rate_photo', albumId: 'a1', photoId: 'p2', rating: 9 });
    let [p1, p2] = state.albums[0].photos;
    expect(p1).toMatchObject({ rating: 4, favorite: true });
    expect(p2.rating).toBeUndefined();
    state = reducer(state, { type: 'rate_photo', albumId: 'a1', photoId: 'p1', rating: 0 });
    state = reducer(state, { type: 'set_favorite', albumId: 'a1', photoId: 'p1', favorite: false });
    [p1] = state.albums[0].photos;
    expect('rating' in p1).toBe(false);
    expect('favorite' in p1).toBe(false);
  });
});
