import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Search, Send } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { DEMO_USER } from '../data';
import { useDemo } from '../DemoContext';

export const MessagesView: React.FC = () => {
  const { state, dispatch } = useDemo();
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [showChatOnMobile, setShowChatOnMobile] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const activeConversation = state.conversations.find((conversation) => conversation.id === state.activeConversationId) ?? state.conversations[0];
  const conversations = state.conversations.filter((conversation) => conversation.person.name.includes(query) || conversation.preview.includes(query));

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeConversation.messages.length]);

  const chooseConversation = (conversationId: string) => {
    dispatch({ type: 'select_conversation', conversationId });
    setShowChatOnMobile(true);
  };

  const send = (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) return;
    dispatch({ type: 'send_direct_message', content: draft });
    setDraft('');
  };

  return (
    <section className={`demo-messages ${showChatOnMobile ? 'is-chat-open' : ''}`} aria-labelledby="messages-heading">
      <aside className="demo-conversation-list">
        <header>
          <p className="demo-kicker">保持联系</p>
          <h1 id="messages-heading">消息</h1>
          <label className="demo-search-field demo-search-field--compact">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">搜索对话</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索对话" />
          </label>
        </header>

        <div className="demo-conversation-list__items">
          {conversations.map((conversation) => (
            <button
              key={conversation.id}
              type="button"
              className={conversation.id === activeConversation.id ? 'is-active' : ''}
              onClick={() => chooseConversation(conversation.id)}
            >
              <Avatar person={conversation.person} online={conversation.online} />
              <span>
                <strong>{conversation.person.name}</strong>
                <small>{conversation.preview}</small>
              </span>
              <time>{conversation.time}</time>
              {!!conversation.unread && <b aria-label={`${conversation.unread} 条未读消息`}>{conversation.unread}</b>}
            </button>
          ))}
        </div>
      </aside>

      <section className="demo-direct-chat" aria-label={`与 ${activeConversation.person.name} 的对话`}>
        <header>
          <button className="demo-mobile-back" type="button" onClick={() => setShowChatOnMobile(false)} aria-label="返回会话列表"><ArrowLeft size={20} /></button>
          <Avatar person={activeConversation.person} online={activeConversation.online} />
          <div>
            <h2>{activeConversation.person.name}</h2>
            <span>{activeConversation.online ? '在线' : activeConversation.person.role}</span>
          </div>
        </header>

        <div className="demo-direct-chat__messages" aria-live="polite">
          <div className="demo-chat-date">今天</div>
          {activeConversation.messages.map((message) => (
            <div className={`demo-bubble-row ${message.mine ? 'is-mine' : ''}`} key={message.id}>
              {!message.mine && <Avatar person={message.author} size="sm" />}
              <div className="demo-bubble"><p>{message.content}</p><time>{message.time}</time></div>
            </div>
          ))}
          <div ref={endRef} />
        </div>

        <form className="demo-message-form demo-message-form--direct" onSubmit={send}>
          <Avatar person={DEMO_USER} size="sm" />
          <label className="sr-only" htmlFor="demo-direct-message">发送私信</label>
          <input id="demo-direct-message" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={`发消息给 ${activeConversation.person.name}`} />
          <button type="submit" disabled={!draft.trim()} aria-label="发送消息"><Send size={17} aria-hidden="true" /></button>
        </form>
      </section>
    </section>
  );
};
