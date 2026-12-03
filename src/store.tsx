import React, { createContext, useContext, useEffect, useReducer } from 'react';
import { createInitialState, DAYS, KINDS } from './data';
import { reducer } from './reducer';
import { Action, State } from './types';

export const STORAGE_KEY = 'tiny_table_v1';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const kindIds: string[] = KINDS.map((kind) => kind.id);
const dayIds: string[] = DAYS;

export const parseStoredState = (raw: string): State | null => {
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || !Array.isArray(value.tables)) return null;
    const tablesOk = value.tables.every(
      (table) =>
        isRecord(table)
        && typeof table.id === 'string'
        && typeof table.title === 'string'
        && kindIds.includes(table.kind as string)
        && dayIds.includes(table.day as string)
        && typeof table.seats === 'number'
        && Array.isArray(table.seatedIds)
        && Array.isArray(table.messages),
    );
    if (!tablesOk) return null;
    // Only the tables persist; the UI always opens on a calm, closed state.
    return { ...createInitialState(), tables: value.tables as State['tables'] };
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
      window.localStorage.removeItem(STORAGE_KEY);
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
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ tables: state.tables }));
    } catch {
      // Added photos can outgrow localStorage. Keep everything else; the photos stay until refresh.
      try {
        const light = state.tables.map((table) => ({
          ...table,
          book: table.book?.filter((photo) => !photo.src.startsWith('data:')),
        }));
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ tables: light }));
      } catch {
        // Persistence is a convenience.
      }
    }
  }, [state.tables]);

  return <StoreContext.Provider value={{ state, dispatch }}>{children}</StoreContext.Provider>;
};

export const useStore = () => {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
};
