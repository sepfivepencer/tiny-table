import { createInitialState, ME } from './data';
import { Action, State, Table } from './types';

const makeId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const clockTime = () =>
  new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date());

export const isFull = (table: Table) => table.seatedIds.length >= table.seats;
export const isSeated = (table: Table, personId = ME.id) => table.seatedIds.includes(personId);
export const seatsLeft = (table: Table) => Math.max(0, table.seats - table.seatedIds.length);

const updateTable = (state: State, tableId: string, update: (table: Table) => Table | null): State => ({
  ...state,
  tables: state.tables.flatMap((table) => {
    if (table.id !== tableId) return [table];
    const next = update(table);
    return next ? [next] : [];
  }),
});

export const reducer = (state: State, action: Action): State => {
  switch (action.type) {
    case 'set_view':
      return { ...state, view: action.view, openTableId: null };

    case 'set_filter':
      return { ...state, filter: action.filter };

    case 'open_table':
      return state.tables.some((table) => table.id === action.tableId)
        ? { ...state, openTableId: action.tableId, hosting: false }
        : state;

    case 'close_table':
      return { ...state, openTableId: null };

    case 'open_host':
      return { ...state, hosting: true, openTableId: null };

    case 'close_host':
      return { ...state, hosting: false };

    case 'join':
      return updateTable(state, action.tableId, (table) =>
        table.past || isSeated(table) || isFull(table) ? table : { ...table, seatedIds: [...table.seatedIds, ME.id] },
      );

    case 'leave': {
      const target = state.tables.find((table) => table.id === action.tableId);
      if (target?.past) return state;
      // A host leaving their own table cancels it.
      if (target?.hostId === ME.id) {
        return { ...updateTable(state, action.tableId, () => null), openTableId: null };
      }
      return updateTable(state, action.tableId, (table) => ({
        ...table,
        seatedIds: table.seatedIds.filter((id) => id !== ME.id),
      }));
    }

    case 'host': {
      const title = action.table.title.trim();
      const place = action.table.place.trim();
      if (!title || !place) return state;
      const seats = Math.min(6, Math.max(3, Math.round(action.table.seats)));
      const table: Table = {
        ...action.table,
        id: action.id ?? makeId('t'),
        title,
        place,
        seats,
        note: action.table.note.trim(),
        hostId: ME.id,
        seatedIds: [ME.id],
        messages: [],
      };
      return { ...state, tables: [...state.tables, table], hosting: false, openTableId: table.id };
    }

    case 'send': {
      const text = action.text.trim();
      if (!text) return state;
      return updateTable(state, action.tableId, (table) =>
        isSeated(table)
          ? {
              ...table,
              messages: [
                ...table.messages,
                { id: makeId('m'), authorId: ME.id, text, time: action.time ?? clockTime() },
              ],
            }
          : table,
      );
    }

    case 'add_photos':
      if (action.photos.length === 0) return state;
      return updateTable(state, action.tableId, (table) =>
        table.past && isSeated(table)
          ? { ...table, book: [...(table.book ?? []), ...action.photos.map((photo) => ({ ...photo, byId: ME.id }))] }
          : table,
      );

    case 'remove_photo':
      return updateTable(state, action.tableId, (table) => ({
        ...table,
        book: (table.book ?? []).filter((photo) => !(photo.id === action.photoId && photo.byId === ME.id)),
      }));

    case 'reset':
      return createInitialState();

    default:
      return state;
  }
};
