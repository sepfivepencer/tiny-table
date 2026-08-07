import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Hash, Lock, Send, Users } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { DEMO_USER } from '../data';
import { useDemo } from '../DemoContext';

export const GroupsView: React.FC = () => {
  const { state, dispatch } = useDemo();
  const [draft, setDraft] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const joinedGroups = state.groups.filter((group) => group.joined);
  const activeGroup = state.groups.find((group) => group.id === state.activeGroupId) ?? joinedGroups[0];
  const activeChannel = activeGroup.channels.find((channel) => channel.id === state.activeChannelId) ?? activeGroup.channels[0];
  const messages = state.groupMessages[activeChannel?.id] ?? [];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, activeChannel?.id]);

  const send = (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) return;
    dispatch({ type: 'send_group_message', content: draft });
    setDraft('');
  };

  return (
    <section className="demo-groups" aria-labelledby="groups-heading">
      <aside className="demo-group-switcher">
        <header>
          <p className="demo-kicker">你的社群</p>
          <h1 id="groups-heading">一起做点事。</h1>
        </header>
        <div className="demo-group-switcher__list">
          {joinedGroups.map((group) => (
            <button
              key={group.id}
              type="button"
              onClick={() => dispatch({ type: 'select_group', groupId: group.id })}
              className={group.id === activeGroup.id ? 'is-active' : ''}
            >
              <span className="demo-group-mark" aria-hidden="true">{group.mark}</span>
              <span>
                <strong>{group.name}</strong>
                <small>{group.activeNow} 人在线</small>
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          ))}
        </div>
        <button className="demo-discover-link" type="button" onClick={() => dispatch({ type: 'navigate', view: 'discover' })}>
          发现更多社群 <ArrowRight size={15} aria-hidden="true" />
        </button>
      </aside>

      <div className="demo-group-workspace">
        <header className="demo-group-header">
          <div className="demo-group-mark demo-group-mark--large" aria-hidden="true">{activeGroup.mark}</div>
          <div>
            <div className="demo-group-title-row">
              <h2>{activeGroup.name}</h2>
              {activeGroup.private && <Lock size={14} aria-label="私密社群" />}
            </div>
            <p>{activeGroup.description}</p>
          </div>
          <div className="demo-group-count"><Users size={16} aria-hidden="true" /><strong>{activeGroup.memberCount}</strong><span>成员</span></div>
        </header>

        <div className="demo-group-body">
          <nav className="demo-channel-list" aria-label={`${activeGroup.name}频道`}>
            <p>频道</p>
            {activeGroup.channels.map((channel) => (
              <button
                key={channel.id}
                type="button"
                className={channel.id === activeChannel.id ? 'is-active' : ''}
                onClick={() => dispatch({ type: 'select_channel', channelId: channel.id })}
              >
                <Hash size={15} aria-hidden="true" />
                <span>{channel.name}</span>
                {!!channel.unread && <small aria-label={`${channel.unread} 条未读`}>{channel.unread}</small>}
              </button>
            ))}
          </nav>

          <section className="demo-chat" aria-labelledby="channel-heading">
            <header className="demo-chat__header">
              <Hash size={17} aria-hidden="true" />
              <div>
                <h3 id="channel-heading">{activeChannel.name}</h3>
                <span>{activeGroup.activeNow} 人在线 · 消息实时同步</span>
              </div>
            </header>

            <div className="demo-chat__messages" aria-live="polite">
              {messages.length ? messages.map((message) => (
                <article className={`demo-message ${message.mine ? 'is-mine' : ''}`} key={message.id}>
                  <Avatar person={message.author} size="sm" />
                  <div>
                    <header><strong>{message.mine ? '你' : message.author.name}</strong><time>{message.time}</time></header>
                    <p>{message.content}</p>
                    {message.code && <code>{message.code}</code>}
                  </div>
                </article>
              )) : (
                <div className="demo-empty-state">
                  <span className="demo-group-mark" aria-hidden="true">#</span>
                  <h3>这里还很安静</h3>
                  <p>发出第一条消息，开启这个频道的讨论。</p>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <form className="demo-message-form" onSubmit={send}>
              <Avatar person={DEMO_USER} size="sm" />
              <label className="sr-only" htmlFor="demo-group-message">发送群组消息</label>
              <input
                id="demo-group-message"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={`发消息到 #${activeChannel.name}`}
              />
              <button type="submit" disabled={!draft.trim()} aria-label="发送消息"><Send size={17} aria-hidden="true" /></button>
            </form>
          </section>
        </div>
      </div>
    </section>
  );
};
