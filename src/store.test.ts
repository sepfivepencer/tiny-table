import { describe, expect, it } from 'vitest';
import { createInitialState } from './data';
import { parseStoredState } from './store';

describe('parseStoredState', () => {
  it('restores saved tables', () => {
    const tables = createInitialState().tables.slice(0, 2);
    expect(parseStoredState(JSON.stringify({ tables }))?.tables).toEqual(tables);
  });

  it('rejects broken or foreign data', () => {
    expect(parseStoredState('not json')).toBeNull();
    expect(parseStoredState(JSON.stringify({ tables: [{ id: 1 }] }))).toBeNull();
    expect(parseStoredState(JSON.stringify({ posts: [] }))).toBeNull();
  });
});
