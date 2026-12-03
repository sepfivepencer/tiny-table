export type Kind = 'dinner' | 'move' | 'study' | 'walk' | 'make' | 'music';

export type Day = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export type View = 'week' | 'mine';

export interface Person {
  id: string;
  name: string;
  initials: string;
  /** One of the kind palettes, used for the avatar fill. */
  tint: Kind;
}

export interface Message {
  id: string;
  authorId: string;
  text: string;
  time: string;
}

export interface Photo {
  id: string;
  /** A public path for sample photos, or a data URL for photos added in the browser. */
  src: string;
  caption: string;
  byId: string;
}

export interface Table {
  id: string;
  title: string;
  kind: Kind;
  day: Day;
  time: string;
  place: string;
  seats: number;
  hostId: string;
  /** Everyone sitting at the table, host first. */
  seatedIds: string[];
  note: string;
  messages: Message[];
  /** Tables that already met. Their page turns into a tiny photobook. */
  past?: boolean;
  book?: Photo[];
}

export interface State {
  view: View;
  filter: Kind | 'all';
  openTableId: string | null;
  hosting: boolean;
  tables: Table[];
}

export interface NewTable {
  title: string;
  kind: Kind;
  day: Day;
  time: string;
  place: string;
  seats: number;
  note: string;
}

export type Action =
  | { type: 'set_view'; view: View }
  | { type: 'set_filter'; filter: Kind | 'all' }
  | { type: 'open_table'; tableId: string }
  | { type: 'close_table' }
  | { type: 'open_host' }
  | { type: 'close_host' }
  | { type: 'join'; tableId: string }
  | { type: 'leave'; tableId: string }
  | { type: 'host'; table: NewTable; id?: string }
  | { type: 'send'; tableId: string; text: string; time?: string }
  | { type: 'add_photos'; tableId: string; photos: Omit<Photo, 'byId'>[] }
  | { type: 'remove_photo'; tableId: string; photoId: string }
  | { type: 'reset' };
