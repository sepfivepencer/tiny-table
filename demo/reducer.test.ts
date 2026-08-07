import { describe, expect, it, vi } from 'vitest';
import { createInitialDemoState } from './data';
import { demoReducer } from './reducer';

describe('demoReducer', () => {
  it('creates a post at the top of the feed', () => {
    const state = createInitialDemoState();
    const next = demoReducer(state, {
      type: 'create_post',
      content: '  今天完成了第一轮可用性测试。  ',
      topic: '产品开发',
    });

    expect(next.posts).toHaveLength(state.posts.length + 1);
    expect(next.posts[0]).toMatchObject({
      content: '今天完成了第一轮可用性测试。',
      topic: '产品开发',
      likes: 0,
    });
  });

  it('toggles a like without mutating the previous state', () => {
    const state = createInitialDemoState();
    const target = state.posts[0];
    const next = demoReducer(state, { type: 'toggle_like', postId: target.id });

    expect(next.posts[0].liked).toBe(true);
    expect(next.posts[0].likes).toBe(target.likes + 1);
    expect(state.posts[0].liked).toBe(false);
  });

  it('joins a group and increments the member count once', () => {
    const state = createInitialDemoState();
    const target = state.groups.find((group) => group.id === 'maker-lab');
    expect(target?.joined).toBe(false);

    const next = demoReducer(state, { type: 'join_group', groupId: 'maker-lab' });
    const joined = next.groups.find((group) => group.id === 'maker-lab');

    expect(joined?.joined).toBe(true);
    expect(joined?.memberCount).toBe((target?.memberCount ?? 0) + 1);
  });

  it('appends a group message to the active channel', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-06T19:30:00-05:00'));
    const state = createInitialDemoState();
    const before = state.groupMessages[state.activeChannelId].length;
    const next = demoReducer(state, { type: 'send_group_message', content: '我来负责移动端走查。' });

    expect(next.groupMessages[state.activeChannelId]).toHaveLength(before + 1);
    expect(next.groupMessages[state.activeChannelId].at(-1)).toMatchObject({
      content: '我来负责移动端走查。',
      mine: true,
    });
    vi.useRealTimers();
  });

  it('marks every notification as read', () => {
    const state = createInitialDemoState();
    const next = demoReducer(state, { type: 'clear_notifications' });
    expect(next.notifications.every((notification) => !notification.unread)).toBe(true);
  });
});
