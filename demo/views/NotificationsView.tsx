import React from 'react';
import { ArrowUpRight, Bell, Check } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { useDemo } from '../DemoContext';

export const NotificationsView: React.FC = () => {
  const { state, dispatch } = useDemo();
  const unreadCount = state.notifications.filter((notification) => notification.unread).length;

  const followAction = (notificationId: string, label?: string) => {
    dispatch({ type: 'mark_notification_read', notificationId });
    if (label === '查看讨论') dispatch({ type: 'select_group', groupId: 'open-source' });
    if (label === '查看邀请') dispatch({ type: 'navigate', view: 'discover' });
  };

  return (
    <section className="demo-notifications" aria-labelledby="notifications-heading">
      <header className="demo-notifications__header">
        <div>
          <p className="demo-kicker">与你有关的更新</p>
          <h1 id="notifications-heading">通知 <span>{unreadCount}</span></h1>
          <p>只保留需要你关注或采取行动的消息。</p>
        </div>
        <button type="button" onClick={() => dispatch({ type: 'clear_notifications' })} disabled={!unreadCount}>
          <Check size={16} aria-hidden="true" /> 全部设为已读
        </button>
      </header>

      <div className="demo-notification-list" aria-live="polite">
        {state.notifications.map((notification) => (
          <article className={notification.unread ? 'is-unread' : ''} key={notification.id}>
            <span className="demo-notification-list__dot" aria-label={notification.unread ? '未读' : '已读'} />
            <Avatar person={notification.person} />
            <div>
              <header><strong>{notification.person.name}</strong><time>{notification.time}</time></header>
              <h2>{notification.text}</h2>
              <p>{notification.detail}</p>
              {notification.actionLabel && (
                <button type="button" onClick={() => followAction(notification.id, notification.actionLabel)}>
                  {notification.actionLabel} <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          </article>
        ))}
      </div>

      {!state.notifications.length && (
        <div className="demo-empty-state demo-empty-state--wide"><Bell size={28} /><h2>目前没有新通知</h2><p>重要更新会出现在这里。</p></div>
      )}
    </section>
  );
};
