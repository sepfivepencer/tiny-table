export interface Photo {
  id: string;
  caption: string;
  /** MIME type of the stored original. */
  type: string;
  /** Size of the stored original in bytes. */
  bytes: number;
  /** Pixel size as displayed (after EXIF orientation). */
  width: number;
  height: number;
  /** Built-in sample photos live at a public path; photos the person adds live in IndexedDB. */
  src?: string;
  /** Capture time from the camera, "2026-11-08T07:12:30", when known. */
  takenAt?: string;
}

export interface Album {
  id: string;
  title: string;
  place: string;
  /** YYYY-MM-DD, or empty. */
  date: string;
  createdAt: number;
  photos: Photo[];
}

export interface State {
  albums: Album[];
  openAlbumId: string | null;
}

export type AlbumPatch = Partial<Pick<Album, 'title' | 'place' | 'date'>>;

export type Action =
  | { type: 'create_album'; id?: string; title?: string; now?: number }
  | { type: 'update_album'; albumId: string; patch: AlbumPatch }
  | { type: 'delete_album'; albumId: string }
  | { type: 'open_album'; albumId: string }
  | { type: 'close_album' }
  | { type: 'add_photos'; albumId: string; photos: Photo[] }
  | { type: 'remove_photo'; albumId: string; photoId: string }
  | { type: 'move_photo'; albumId: string; photoId: string; to: number }
  | { type: 'set_caption'; albumId: string; photoId: string; caption: string };
