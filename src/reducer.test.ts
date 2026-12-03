import { describe, expect, it } from 'vitest';
import { createInitialState, ME } from './data';
import { isFull, isSeated, reducer, seatsLeft } from './reducer';
import { State } from './types';

const table = (state: State, id: string) => {
  const found = state.tables.find((item) => item.id === id);
  if (!found) throw new Error(`missing table ${id}`);
  return found;
};

describe('reducer', () => {
  it('takes a seat at an open table and frees it again', () => {
    const start = createInitialState();
    const joined = reducer(start, { type: 'join', tableId: 't-lake' });
    expect(isSeated(table(joined, 't-lake'))).toBe(true);
    expect(seatsLeft(table(joined, 't-lake'))).toBe(seatsLeft(table(start, 't-lake')) - 1);

    const left = reducer(joined, { type: 'leave', tableId: 't-lake' });
    expect(isSeated(table(left, 't-lake'))).toBe(false);
  });

  it('never seats anyone at a full table, or twice at the same one', () => {
    const start = createInitialState();
    expect(isFull(table(start, 't-zines'))).toBe(true);
    expect(reducer(start, { type: 'join', tableId: 't-zines' })).toEqual(start);

    const once = reducer(start, { type: 'join', tableId: 't-lake' });
    const twice = reducer(once, { type: 'join', tableId: 't-lake' });
    expect(table(twice, 't-lake').seatedIds.filter((id) => id === ME.id)).toHaveLength(1);
  });

  it('hosts a new table with you in the first chair and clamps chairs to 3–6', () => {
    const next = reducer(createInitialState(), {
      type: 'host',
      id: 't-new',
      table: { title: '  Noodles  ', kind: 'dinner', day: 'Fri', time: '19:00', place: 'Union', seats: 12, note: '' },
    });
    const created = table(next, 't-new');
    expect(created.title).toBe('Noodles');
    expect(created.seats).toBe(6);
    expect(created.seatedIds).toEqual([ME.id]);
    expect(next.openTableId).toBe('t-new');
  });

  it('ignores a table without a title or place', () => {
    const start = createInitialState();
    const next = reducer(start, {
      type: 'host',
      table: { title: ' ', kind: 'walk', day: 'Mon', time: '10:00', place: 'Lake', seats: 4, note: '' },
    });
    expect(next).toBe(start);
  });

  it('cancels a table when its host leaves', () => {
    const hosted = reducer(createInitialState(), {
      type: 'host',
      id: 't-mine',
      table: { title: 'Chess', kind: 'make', day: 'Sun', time: '15:00', place: 'Cafe', seats: 3, note: '' },
    });
    const cancelled = reducer(hosted, { type: 'leave', tableId: 't-mine' });
    expect(cancelled.tables.some((item) => item.id === 't-mine')).toBe(false);
    expect(cancelled.openTableId).toBeNull();
  });

  it('only lets seated people talk in the table chat', () => {
    const start = createInitialState();
    const outsider = reducer(start, { type: 'send', tableId: 't-lake', text: 'hello' });
    expect(table(outsider, 't-lake').messages).toHaveLength(0);

    const seated = reducer(reducer(start, { type: 'join', tableId: 't-lake' }), {
      type: 'send',
      tableId: 't-lake',
      text: ' hello ',
      time: '12:00',
    });
    expect(table(seated, 't-lake').messages).toEqual([
      expect.objectContaining({ authorId: ME.id, text: 'hello', time: '12:00' }),
    ]);
  });
});

describe('tiny books', () => {
  const photo = { id: 'p-new', src: 'data:image/jpeg;base64,AAAA', caption: 'Bread' };

  it('lets people who sat at a past table add and remove their own photos', () => {
    const start = createInitialState();
    const before = table(start, 't-coast').book?.length ?? 0;
    const added = reducer(start, { type: 'add_photos', tableId: 't-coast', photos: [photo] });
    expect(table(added, 't-coast').book).toHaveLength(before + 1);
    expect(table(added, 't-coast').book?.at(-1)?.byId).toBe(ME.id);

    const removed = reducer(added, { type: 'remove_photo', tableId: 't-coast', photoId: 'p-new' });
    expect(table(removed, 't-coast').book).toHaveLength(before);
  });

  it('keeps books closed to upcoming tables and to people who weren’t there', () => {
    const start = createInitialState();
    const upcoming = reducer(start, { type: 'add_photos', tableId: 't-lake', photos: [photo] });
    expect(table(upcoming, 't-lake').book).toBeUndefined();

    const notMine = reducer(start, { type: 'remove_photo', tableId: 't-coast', photoId: 'p1' });
    expect(table(notMine, 't-coast').book).toHaveLength(table(start, 't-coast').book?.length ?? 0);
  });

  it('does not let anyone join or leave a table that already met', () => {
    const start = createInitialState();
    expect(reducer(start, { type: 'leave', tableId: 't-coast' })).toBe(start);
    expect(table(reducer(start, { type: 'join', tableId: 't-coast' }), 't-coast')).toEqual(table(start, 't-coast'));
  });
});
