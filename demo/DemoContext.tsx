import React, { createContext, useContext, useEffect, useReducer } from 'react';
import { createInitialDemoState } from './data';
import { demoReducer } from './reducer';
import { DemoAction, DemoState } from './types';

const STORAGE_KEY = 'together_demo_state_v2';

interface DemoContextValue {
  state: DemoState;
  dispatch: React.Dispatch<DemoAction>;
}

const DemoContext = createContext<DemoContextValue | null>(null);

const DEMO_VIEWS: DemoState['view'][] = ['feed', 'groups', 'discover', 'messages', 'notifications', 'profile'];

const isRecord = (value: unknown): value is Record<string, unknown> => (
  typeof value === 'object' && value !== null && !Array.isArray(value)
);

export const parseStoredDemoState = (value: string): DemoState | null => {
  try {
    const candidate: unknown = JSON.parse(value);
    if (!isRecord(candidate)) return null;

    const groups = candidate.groups;
    const conversations = candidate.conversations;
    const groupMessages = candidate.groupMessages;
    const isValid = (
      typeof candidate.view === 'string'
      && DEMO_VIEWS.includes(candidate.view as DemoState['view'])
      && Array.isArray(candidate.posts)
      && Array.isArray(groups)
      && groups.every(group => isRecord(group) && typeof group.id === 'string' && Array.isArray(group.channels))
      && typeof candidate.activeGroupId === 'string'
      && groups.some(group => group.id === candidate.activeGroupId)
      && typeof candidate.activeChannelId === 'string'
      && isRecord(groupMessages)
      && Object.values(groupMessages).every(Array.isArray)
      && Array.isArray(conversations)
      && conversations.every(conversation => isRecord(conversation) && typeof conversation.id === 'string' && Array.isArray(conversation.messages))
      && typeof candidate.activeConversationId === 'string'
      && conversations.some(conversation => conversation.id === candidate.activeConversationId)
      && Array.isArray(candidate.notifications)
    );

    return isValid ? candidate as unknown as DemoState : null;
  } catch {
    return null;
  }
};

const loadInitialState = (): DemoState => {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = parseStoredDemoState(stored);
      if (parsed) return parsed;
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Private browsing and strict storage policies can reject localStorage.
  }
  return createInitialDemoState();
};

export const DemoProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [state, dispatch] = useReducer(demoReducer, undefined, loadInitialState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // The demo remains fully usable without persistence.
    }
  }, [state]);

  return <DemoContext.Provider value={{ state, dispatch }}>{children}</DemoContext.Provider>;
};

export const useDemo = () => {
  const context = useContext(DemoContext);
  if (!context) throw new Error('useDemo must be used inside DemoProvider');
  return context;
};
