import React, { useState } from 'react';
import { Check, Copy, MapPin, Users } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { DEMO_USER } from '../data';
import { useDemo } from '../DemoContext';

export const ProfileView: React.FC = () => {
  const { state } = useDemo();
  const [copied, setCopied] = useState(false);
  const ownPosts = state.posts.filter((post) => post.author.id === DEMO_USER.id);

  const copyProfile = async () => {
    await navigator.clipboard?.writeText('https://together.social/u/linzhou');
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section className="demo-profile" aria-labelledby="profile-heading">
      <header className="demo-profile__masthead">
        <div className="demo-profile__pattern" aria-hidden="true"><span>TOGETHER / CAMPUS COMMONS / 2026</span></div>
        <div className="demo-profile__identity">
          <Avatar person={DEMO_USER} size="xl" />
          <div>
            <p className="demo-kicker">成员档案</p>
            <h1 id="profile-heading">{DEMO_USER.name}</h1>
            <p>{DEMO_USER.handle} · {DEMO_USER.role}</p>
          </div>
          <button className="demo-button demo-button--paper" type="button" onClick={copyProfile}>
            {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? '已复制' : '分享主页'}
          </button>
        </div>
      </header>

      <div className="demo-profile__grid">
        <div className="demo-profile__main">
          <section className="demo-profile__about">
            <p className="demo-kicker">关于我</p>
            <h2>把模糊的问题，做成能被真实用户检验的产品。</h2>
            <p>关注前端工程、实时系统和无障碍体验。最近在做 Together：让校园社群既能即时讨论，也能沉淀可被发现的关系与内容。</p>
            <span><MapPin size={15} aria-hidden="true" /> Chicago · 可远程协作</span>
          </section>

          <section className="demo-profile__posts">
            <div className="demo-section-heading"><div><p className="demo-kicker">最近动态</p><h2>正在做的事</h2></div></div>
            {ownPosts.map((post) => (
              <article key={post.id}>
                <span>{post.topic}</span>
                <p>{post.content}</p>
                <footer>{post.time} · {post.likes} 个赞 · {post.comments} 条评论</footer>
              </article>
            ))}
          </section>
        </div>

        <aside className="demo-profile__aside">
          <div className="demo-profile-stats">
            <div><strong>{state.groups.filter((group) => group.joined).length}</strong><span>加入的社群</span></div>
            <div><strong>24</strong><span>共同好友</span></div>
            <div><strong>12</strong><span>连续活跃周</span></div>
          </div>
          <section>
            <p className="demo-kicker">活跃社群</p>
            {state.groups.filter((group) => group.joined).map((group) => (
              <div className="demo-profile-group" key={group.id}>
                <span className="demo-group-mark" aria-hidden="true">{group.mark}</span>
                <div><strong>{group.name}</strong><small><Users size={12} /> {group.memberCount} 成员</small></div>
              </div>
            ))}
          </section>
          <section>
            <p className="demo-kicker">兴趣标签</p>
            <div className="demo-tag-cloud"><span>Frontend</span><span>Realtime</span><span>Accessibility</span><span>Product craft</span></div>
          </section>
        </aside>
      </div>
    </section>
  );
};
