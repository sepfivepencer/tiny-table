import React, { useEffect } from 'react';
import {
  Bell,
  Compass,
  Github,
  Home,
  MessageSquare,
  RotateCcw,
  Users,
  UserRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Avatar } from './components/Avatar';
import { DEMO_USER } from './data';
import { DemoProvider, useDemo } from './DemoContext';
import { DemoView } from './types';
import { DiscoverView } from './views/DiscoverView';
import { FeedView } from './views/FeedView';
import { GroupsView } from './views/GroupsView';
import { MessagesView } from './views/MessagesView';
import { NotificationsView } from './views/NotificationsView';
import { ProfileView } from './views/ProfileView';

interface DemoAppProps {
  backendAvailable?: boolean;
  onOpenBackend?: () => void;
}

const NAV_ITEMS: Array<{ view: DemoView; label: string; icon: LucideIcon }> = [
  { view: 'feed', label: '动态', icon: Home },
  { view: 'discover', label: '发现', icon: Compass },
  { view: 'groups', label: '社群', icon: Users },
  { view: 'messages', label: '消息', icon: MessageSquare },
  { view: 'notifications', label: '通知', icon: Bell },
  { view: 'profile', label: '我的', icon: UserRound },
];

const MOBILE_VIEWS = new Set<DemoView>(['feed', 'discover', 'groups', 'messages', 'profile']);

const viewTitles: Record<DemoView, string> = {
  feed: '校园动态',
  discover: '发现社群',
  groups: '社群空间',
  messages: '私信',
  notifications: '通知',
  profile: '个人主页',
};

const DemoShell: React.FC<DemoAppProps> = ({ backendAvailable = false, onOpenBackend }) => {
  const { state, dispatch } = useDemo();
  const unreadCount = state.notifications.filter((notification) => notification.unread).length;

  useEffect(() => {
    document.body.dataset.experience = 'demo';
    return () => { delete document.body.dataset.experience; };
  }, []);

  const content = {
    feed: <FeedView />,
    discover: <DiscoverView />,
    groups: <GroupsView />,
    messages: <MessagesView />,
    notifications: <NotificationsView />,
    profile: <ProfileView />,
  }[state.view];

  return (
    <div className="demo-app">
      <a className="demo-skip-link" href="#demo-main">跳到主要内容</a>

      <aside className="demo-sidebar" aria-label="应用侧栏">
        <div className="demo-brand">
          <span className="demo-brand__mark" aria-hidden="true"><i /><i /></span>
          <span><strong>Together</strong><small>campus commons</small></span>
        </div>

        <nav className="demo-sidebar__nav" aria-label="主导航">
          <p>空间</p>
          {NAV_ITEMS.map(({ view, label, icon: Icon }) => (
            <button
              key={view}
              type="button"
              className={state.view === view ? 'is-active' : ''}
              onClick={() => dispatch({ type: 'navigate', view })}
              aria-current={state.view === view ? 'page' : undefined}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
              {view === 'notifications' && unreadCount > 0 && <b aria-label={`${unreadCount} 条未读通知`}>{unreadCount}</b>}
            </button>
          ))}
        </nav>

        <div className="demo-sidebar__groups">
          <p>常去的社群</p>
          {state.groups.filter((group) => group.joined).map((group) => (
            <button key={group.id} type="button" onClick={() => dispatch({ type: 'select_group', groupId: group.id })}>
              <span className="demo-group-dot" aria-hidden="true">{group.mark}</span>
              <span>{group.name}</span>
              {group.activeNow > 0 && <i aria-label={`${group.activeNow} 人在线`} />}
            </button>
          ))}
        </div>

        <footer className="demo-sidebar__footer">
          <button type="button" className="demo-user-chip" onClick={() => dispatch({ type: 'navigate', view: 'profile' })}>
            <Avatar person={DEMO_USER} size="sm" online />
            <span><strong>{DEMO_USER.name}</strong><small>{DEMO_USER.handle}</small></span>
          </button>
          <p><span /> 交互演示 · 本地数据</p>
        </footer>
      </aside>

      <div className="demo-workspace">
        <header className="demo-topbar">
          <div className="demo-topbar__mobile-brand">
            <span className="demo-brand__mark" aria-hidden="true"><i /><i /></span>
            <strong>Together</strong>
          </div>
          <p>{viewTitles[state.view]}</p>
          <div className="demo-topbar__actions">
            <span className="demo-mode-label">LIVE DEMO</span>
            <button type="button" onClick={() => dispatch({ type: 'reset' })} title="重置演示数据" aria-label="重置演示数据">
              <RotateCcw size={16} aria-hidden="true" />
            </button>
            {backendAvailable && (
              <button type="button" className="demo-backend-link" onClick={onOpenBackend}>真实后端</button>
            )}
            <a href="https://github.com/sepfivepencer/together-social" target="_blank" rel="noreferrer" aria-label="在 GitHub 查看源码">
              <Github size={17} aria-hidden="true" />
              <span>源码</span>
            </a>
            <button
              type="button"
              className="demo-mobile-notifications"
              onClick={() => dispatch({ type: 'navigate', view: 'notifications' })}
              aria-label={`${unreadCount} 条未读通知`}
            >
              <Bell size={18} aria-hidden="true" />
              {unreadCount > 0 && <b>{unreadCount}</b>}
            </button>
          </div>
        </header>

        <main className="demo-main" id="demo-main" tabIndex={-1}>{content}</main>
      </div>

      <nav className="demo-mobile-nav" aria-label="移动端主导航">
        {NAV_ITEMS.filter(({ view }) => MOBILE_VIEWS.has(view)).map(({ view, label, icon: Icon }) => (
          <button
            key={view}
            type="button"
            className={state.view === view ? 'is-active' : ''}
            onClick={() => dispatch({ type: 'navigate', view })}
            aria-current={state.view === view ? 'page' : undefined}
          >
            <Icon size={19} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
};

export const DemoApp: React.FC<DemoAppProps> = (props) => (
  <DemoProvider>
    <DemoShell {...props} />
  </DemoProvider>
);
