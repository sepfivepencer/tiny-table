import { createInitialDemoState, DEMO_USER } from './data';
import { DemoAction, DemoMessage, DemoState } from './types';

const makeId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export const demoReducer = (state: DemoState, action: DemoAction): DemoState => {
  switch (action.type) {
    case 'navigate':
      return { ...state, view: action.view };

    case 'create_post':
      return {
        ...state,
        posts: [
          {
            id: makeId('post'),
            author: DEMO_USER,
            content: action.content.trim(),
            topic: action.topic,
            time: '刚刚',
            likes: 0,
            comments: 0,
            liked: false,
          },
          ...state.posts,
        ],
      };

    case 'toggle_like':
      return {
        ...state,
        posts: state.posts.map((post) =>
          post.id === action.postId
            ? { ...post, liked: !post.liked, likes: post.likes + (post.liked ? -1 : 1) }
            : post,
        ),
      };

    case 'join_group':
      return {
        ...state,
        groups: state.groups.map((group) =>
          group.id === action.groupId
            ? { ...group, joined: true, memberCount: group.memberCount + 1 }
            : group,
        ),
      };

    case 'select_group': {
      const group = state.groups.find((item) => item.id === action.groupId);
      return {
        ...state,
        view: 'groups',
        activeGroupId: action.groupId,
        activeChannelId: group?.channels[0]?.id ?? state.activeChannelId,
      };
    }

    case 'select_channel':
      return { ...state, activeChannelId: action.channelId };

    case 'send_group_message': {
      const message: DemoMessage = {
        id: makeId('group-message'),
        author: DEMO_USER,
        content: action.content.trim(),
        time: new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' }).format(new Date()),
        mine: true,
      };

      return {
        ...state,
        groupMessages: {
          ...state.groupMessages,
          [state.activeChannelId]: [...(state.groupMessages[state.activeChannelId] ?? []), message],
        },
      };
    }

    case 'select_conversation':
      return {
        ...state,
        activeConversationId: action.conversationId,
        conversations: state.conversations.map((conversation) =>
          conversation.id === action.conversationId ? { ...conversation, unread: 0 } : conversation,
        ),
      };

    case 'send_direct_message':
      return {
        ...state,
        conversations: state.conversations.map((conversation) => {
          if (conversation.id !== state.activeConversationId) return conversation;
          const message: DemoMessage = {
            id: makeId('direct-message'),
            author: DEMO_USER,
            content: action.content.trim(),
            time: new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' }).format(new Date()),
            mine: true,
          };
          return {
            ...conversation,
            preview: message.content,
            time: message.time,
            messages: [...conversation.messages, message],
          };
        }),
      };

    case 'mark_notification_read':
      return {
        ...state,
        notifications: state.notifications.map((notification) =>
          notification.id === action.notificationId ? { ...notification, unread: false } : notification,
        ),
      };

    case 'clear_notifications':
      return {
        ...state,
        notifications: state.notifications.map((notification) => ({ ...notification, unread: false })),
      };

    case 'reset':
      return createInitialDemoState();

    default:
      return state;
  }
};
