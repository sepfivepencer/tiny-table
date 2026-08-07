import { describe, expect, it } from 'vitest';
import { createInitialDemoState } from './data';
import { parseStoredDemoState } from './DemoContext';

describe('parseStoredDemoState', () => {
  it('accepts the current demo-state contract', () => {
    const state = createInitialDemoState();
    expect(parseStoredDemoState(JSON.stringify(state))).toEqual(state);
  });

  it('rejects corrupt or structurally stale persisted state', () => {
    expect(parseStoredDemoState('{broken')).toBeNull();
    expect(parseStoredDemoState(JSON.stringify({ view: 'feed', posts: [] }))).toBeNull();
  });
});
