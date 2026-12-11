import React, { createContext, useContext, useEffect, useReducer } from 'react';
import { reducer } from './reducer';
import { createInitialState } from './sample';
import { Action, Album, isRating, Photo, State } from './types';

/** Album text only. The photos themselves live in IndexedDB (see db.ts). */
export const STORAGE_KEY = 'album_v1';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isPhoto = (value: unknown): value is Photo =>
  isRecord(value)
  && typeof value.id === 'string'
  && typeof value.caption === 'string'
  && typeof value.type === 'string'
  && typeof value.bytes === 'number'
  && typeof value.width === 'number'
  && typeof value.height === 'number'
  && (value.src === undefined || typeof value.src === 'string')
  && (value.takenAt === undefined || typeof value.takenAt === 'string');

const isAlbum = (value: unknown): value is Album =>
  isRecord(value)
  && typeof value.id === 'string'
  && typeof value.title === 'string'
  && typeof value.place === 'string'
  && typeof value.date === 'string'
  && typeof value.createdAt === 'number'
  && Array.isArray(value.photos)
  && value.photos.every(isPhoto);

/** Albums saved before ratings have none; a malformed rating is dropped rather than losing the album. */
const cleanRatings = (album: Album): Album => ({
  ...album,
  photos: album.photos.map(({ rating, favorite, ...photo }) => ({
    ...photo,
    ...(isRating(rating) ? { rating } : {}),
    ...(favorite === true ? { favorite: true } : {}),
  })),
});

export const parseStoredState = (raw: string): State | null => {
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || !Array.isArray(value.albums) || !value.albums.every(isAlbum)) return null;
    return { albums: value.albums.map(cleanRatings), openAlbumId: null };
  } catch {
    return null;
  }
};

const load = (): State => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = parseStoredState(raw);
      if (parsed) return parsed;
    }
  } catch {
    // Storage can be blocked; the app still works in memory.
  }
  return createInitialState();
};

const StoreContext = createContext<{ state: State; dispatch: React.Dispatch<Action> } | null>(null);

export const StoreProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, undefined, load);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ albums: state.albums }));
    } catch {
      // Text is tiny, so this only fails when storage is blocked.
    }
  }, [state.albums]);

  return <StoreContext.Provider value={{ state, dispatch }}>{children}</StoreContext.Provider>;
};

export const useStore = () => {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
};
