export type DemoView = 'feed' | 'groups' | 'discover' | 'messages' | 'notifications' | 'profile';

export interface DemoPerson {
  id: string;
  name: string;
  handle: string;
  initials: string;
  role: string;
  tone: 'ink' | 'lime' | 'sand' | 'sky' | 'coral';
}

export interface DemoPost {
  id: string;
  author: DemoPerson;
  content: string;
  topic: string;
  time: string;
  likes: number;
  comments: number;
  liked: boolean;
  attachment?: {
    eyebrow: string;
    title: string;
    detail: string;
  };
}

export interface DemoChannel {
  id: string;
  name: string;
  unread?: number;
}

export interface DemoGroup {
  id: string;
  name: string;
  mark: string;
  category: string;
  description: string;
  memberCount: number;
  activeNow: number;
  joined: boolean;
  private?: boolean;
  channels: DemoChannel[];
}

export interface DemoMessage {
  id: string;
  author: DemoPerson;
  content: string;
  time: string;
  mine?: boolean;
  code?: string;
}

export interface DemoConversation {
  id: string;
  person: DemoPerson;
  preview: string;
  time: string;
  unread: number;
  online: boolean;
  messages: DemoMessage[];
}

export interface DemoNotification {
  id: string;
  person: DemoPerson;
  text: string;
  detail: string;
  time: string;
  unread: boolean;
  actionLabel?: string;
}

export interface DemoState {
  view: DemoView;
  posts: DemoPost[];
  groups: DemoGroup[];
  activeGroupId: string;
  activeChannelId: string;
  groupMessages: Record<string, DemoMessage[]>;
  conversations: DemoConversation[];
  activeConversationId: string;
  notifications: DemoNotification[];
}

export type DemoAction =
  | { type: 'navigate'; view: DemoView }
  | { type: 'create_post'; content: string; topic: string }
  | { type: 'toggle_like'; postId: string }
  | { type: 'join_group'; groupId: string }
  | { type: 'select_group'; groupId: string }
  | { type: 'select_channel'; channelId: string }
  | { type: 'send_group_message'; content: string }
  | { type: 'select_conversation'; conversationId: string }
  | { type: 'send_direct_message'; content: string }
  | { type: 'mark_notification_read'; notificationId: string }
  | { type: 'clear_notifications' }
  | { type: 'reset' };
