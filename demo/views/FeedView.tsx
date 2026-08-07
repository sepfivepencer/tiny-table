import React, { useState } from 'react';
import { ArrowUpRight, CalendarDays, Heart, MessageCircle, Send, Users } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { DEMO_USER } from '../data';
import { useDemo } from '../DemoContext';

export const FeedView: React.FC = () => {
  const { state, dispatch } = useDemo();
  const [draft, setDraft] = useState('');
  const [topic, setTopic] = useState('产品开发');

  const publish = (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) return;
    dispatch({ type: 'create_post', content: draft, topic });
    setDraft('');
  };

  return (
    <div className="demo-feed-layout">
      <section className="demo-feed-column" aria-labelledby="feed-heading">
        <header className="demo-page-intro">
          <p className="demo-kicker">2026 秋季学期 · 第 2 周</p>
          <h1 id="feed-heading">你的校园，正在发生。</h1>
          <p>关注来自好友和共同社群的动态，不被无关内容淹没。</p>
        </header>

        <form className="demo-composer" onSubmit={publish}>
          <Avatar person={DEMO_USER} size="md" />
          <div className="demo-composer__body">
            <label htmlFor="demo-post-draft" className="sr-only">发布新动态</label>
            <textarea
              id="demo-post-draft"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="分享一个进展、问题或活动…"
              rows={2}
            />
            <div className="demo-composer__actions">
              <label>
                <span className="sr-only">动态分类</span>
                <select value={topic} onChange={(event) => setTopic(event.target.value)}>
                  <option>产品开发</option>
                  <option>校园生活</option>
                  <option>活动招募</option>
                  <option>学习笔记</option>
                </select>
              </label>
              <button className="demo-button demo-button--ink" type="submit" disabled={!draft.trim()}>
                发布 <Send size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        </form>

        <div className="demo-feed" aria-label="校园动态">
          {state.posts.map((post) => (
            <article className="demo-post" key={post.id}>
              <Avatar person={post.author} />
              <div className="demo-post__body">
                <header className="demo-post__meta">
                  <div>
                    <strong>{post.author.name}</strong>
                    <span>{post.author.handle}</span>
                  </div>
                  <time>{post.time}</time>
                </header>
                <p className="demo-post__topic">来自 {post.topic}</p>
                <p className="demo-post__copy">{post.content}</p>

                {post.attachment && (
                  <div className="demo-post-attachment">
                    <span>{post.attachment.eyebrow}</span>
                    <strong>{post.attachment.title}</strong>
                    <small>{post.attachment.detail}</small>
                    <CalendarDays size={26} aria-hidden="true" />
                  </div>
                )}

                <footer className="demo-post__actions">
                  <button
                    type="button"
                    className={post.liked ? 'is-active' : ''}
                    onClick={() => dispatch({ type: 'toggle_like', postId: post.id })}
                    aria-pressed={post.liked}
                    aria-label={`${post.liked ? '取消赞' : '赞'}，当前 ${post.likes} 个赞`}
                  >
                    <Heart size={17} fill={post.liked ? 'currentColor' : 'none'} aria-hidden="true" />
                    {post.likes}
                  </button>
                  <button type="button" aria-label={`${post.comments} 条评论`}>
                    <MessageCircle size={17} aria-hidden="true" />
                    {post.comments}
                  </button>
                  <span className="demo-post__spacer" />
                  <button type="button" className="demo-text-action" onClick={() => dispatch({ type: 'navigate', view: 'groups' })}>
                    进入讨论 <ArrowUpRight size={15} aria-hidden="true" />
                  </button>
                </footer>
              </div>
            </article>
          ))}
        </div>
      </section>

      <aside className="demo-feed-rail" aria-label="校园速览">
        <section className="demo-rail-block demo-rail-block--accent">
          <p className="demo-kicker">正在发生</p>
          <h2>Hack Night #14</h2>
          <p>今晚 19:30 · 图书馆 B204</p>
          <div className="demo-rail-stat">
            <Users size={17} aria-hidden="true" />
            <span><strong>23</strong> 人已参加</span>
          </div>
          <button type="button" onClick={() => dispatch({ type: 'select_group', groupId: 'open-source' })}>
            查看活动讨论 <ArrowUpRight size={15} aria-hidden="true" />
          </button>
        </section>

        <section className="demo-rail-block">
          <div className="demo-section-heading">
            <div>
              <p className="demo-kicker">本周脉搏</p>
              <h2>社区活跃度</h2>
            </div>
            <span className="demo-metric">+18.6%</span>
          </div>
          <div className="demo-activity-bars" aria-label="过去七天社区活跃度图表">
            {[42, 58, 49, 74, 63, 88, 71].map((height, index) => (
              <span key={index} style={{ height: `${height}%` }} aria-hidden="true" />
            ))}
          </div>
          <div className="demo-day-labels" aria-hidden="true"><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span></div>
        </section>

        <section className="demo-rail-block">
          <p className="demo-kicker">值得认识</p>
          <div className="demo-person-row">
            <Avatar person={state.posts[1].author} />
            <div>
              <strong>{state.posts[1].author.name}</strong>
              <span>{state.posts[1].author.role}</span>
            </div>
          </div>
          <p className="demo-rail-copy">你们都在「周末攀岩」和「原型实验室」附近活跃。</p>
        </section>
      </aside>
    </div>
  );
};
