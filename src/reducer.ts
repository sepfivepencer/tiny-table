import { Action, Album, Photo, State } from './types';

export const makeId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const updateAlbum = (state: State, albumId: string, update: (album: Album) => Album): State => ({
  ...state,
  albums: state.albums.map((album) => (album.id === albumId ? update(album) : album)),
});

const updatePhoto = (state: State, albumId: string, photoId: string, update: (photo: Photo) => Photo): State =>
  updateAlbum(state, albumId, (album) => ({
    ...album,
    photos: album.photos.map((photo) => (photo.id === photoId ? update(photo) : photo)),
  }));

export const reducer = (state: State, action: Action): State => {
  switch (action.type) {
    case 'create_album': {
      const album: Album = {
        id: action.id ?? makeId('a'),
        title: action.title?.trim() || '未命名相册',
        place: '',
        date: '',
        createdAt: action.now ?? Date.now(),
        photos: [],
      };
      return { albums: [album, ...state.albums], openAlbumId: album.id };
    }

    case 'update_album':
      return updateAlbum(state, action.albumId, (album) => ({
        ...album,
        ...(action.patch.title !== undefined ? { title: action.patch.title.slice(0, 80) } : {}),
        ...(action.patch.place !== undefined ? { place: action.patch.place.slice(0, 80) } : {}),
        ...(action.patch.date !== undefined && /^(\d{4}-\d{2}-\d{2})?$/.test(action.patch.date) ? { date: action.patch.date } : {}),
      }));

    case 'delete_album':
      return {
        albums: state.albums.filter((album) => album.id !== action.albumId),
        openAlbumId: state.openAlbumId === action.albumId ? null : state.openAlbumId,
      };

    case 'open_album':
      return state.albums.some((album) => album.id === action.albumId) ? { ...state, openAlbumId: action.albumId } : state;

    case 'close_album':
      return { ...state, openAlbumId: null };

    case 'add_photos':
      if (action.photos.length === 0) return state;
      return updateAlbum(state, action.albumId, (album) => {
        const known = new Set(album.photos.map((photo) => photo.id));
        return { ...album, photos: [...album.photos, ...action.photos.filter((photo) => !known.has(photo.id))] };
      });

    case 'remove_photo':
      return updateAlbum(state, action.albumId, (album) => ({
        ...album,
        photos: album.photos.filter((photo) => photo.id !== action.photoId),
      }));

    case 'move_photo':
      return updateAlbum(state, action.albumId, (album) => {
        const from = album.photos.findIndex((photo) => photo.id === action.photoId);
        if (from < 0) return album;
        const to = Math.max(0, Math.min(album.photos.length - 1, action.to));
        if (to === from) return album;
        const photos = [...album.photos];
        const [moved] = photos.splice(from, 1);
        photos.splice(to, 0, moved);
        return { ...album, photos };
      });

    case 'set_caption':
      return updateAlbum(state, action.albumId, (album) => ({
        ...album,
        photos: album.photos.map((photo) =>
          photo.id === action.photoId ? { ...photo, caption: action.caption.slice(0, 120) } : photo,
        ),
      }));

    case 'rate_photo': {
      const rating = Math.round(action.rating);
      if (!(rating >= 0 && rating <= 5)) return state;
      return updatePhoto(state, action.albumId, action.photoId, (photo) => {
        const { rating: _old, ...rest } = photo;
        return rating === 0 ? rest : { ...rest, rating };
      });
    }

    case 'set_favorite':
      return updatePhoto(state, action.albumId, action.photoId, (photo) => {
        const { favorite: _old, ...rest } = photo;
        return action.favorite ? { ...rest, favorite: true } : rest;
      });

    default:
      return state;
  }
};
