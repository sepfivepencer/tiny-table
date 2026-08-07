import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Lock, Search, Users } from 'lucide-react';
import { useDemo } from '../DemoContext';

const FILTERS = ['全部', '技术与创造', '学习小组', '运动与户外', '媒体与表达'];

export const DiscoverView: React.FC = () => {
  const { state, dispatch } = useDemo();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('全部');

  const groups = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return state.groups.filter((group) => {
      const matchesFilter = filter === '全部' || group.category === filter;
      const matchesQuery = !normalizedQuery || `${group.name} ${group.description} ${group.category}`.toLowerCase().includes(normalizedQuery);
      return matchesFilter && matchesQuery;
    });
  }, [filter, query, state.groups]);

  return (
    <section className="demo-discover" aria-labelledby="discover-heading">
      <header className="demo-discover__hero">
        <div>
          <p className="demo-kicker">不靠随机推荐</p>
          <h1 id="discover-heading">找到你愿意持续出现的地方。</h1>
          <p>按共同兴趣、真实活动和朋友关系发现校园社群。</p>
        </div>
        <div className="demo-discover__metric" aria-label="本周新活动数量">
          <strong>42</strong>
          <span>个活动<br />本周开放</span>
        </div>
      </header>

      <div className="demo-discover__tools">
        <label className="demo-search-field">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">搜索社群</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索社群、活动或兴趣" />
        </label>
        <div className="demo-filter-row" aria-label="按类别筛选">
          {FILTERS.map((item) => (
            <button key={item} type="button" className={item === filter ? 'is-active' : ''} onClick={() => setFilter(item)}>{item}</button>
          ))}
        </div>
      </div>

      <div className="demo-discovery-grid" aria-live="polite">
        {groups.map((group, index) => (
          <article className={`demo-discovery-card ${index === 0 ? 'demo-discovery-card--featured' : ''}`} key={group.id}>
            <header>
              <span className="demo-group-mark demo-group-mark--large" aria-hidden="true">{group.mark}</span>
              <span className="demo-discovery-card__type">{group.private && <Lock size={12} aria-hidden="true" />}{group.private ? '需审核' : '公开加入'}</span>
            </header>
            <p className="demo-kicker">{group.category}</p>
            <h2>{group.name}</h2>
            <p>{group.description}</p>
            <footer>
              <span><Users size={15} aria-hidden="true" /> {group.memberCount} 成员 · {group.activeNow} 在线</span>
              {group.joined ? (
                <button type="button" className="demo-button demo-button--quiet" onClick={() => dispatch({ type: 'select_group', groupId: group.id })}>
                  <Check size={15} aria-hidden="true" /> 已加入
                </button>
              ) : (
                <button type="button" className="demo-button demo-button--ink" onClick={() => dispatch({ type: 'join_group', groupId: group.id })}>
                  {group.private ? '申请加入' : '加入社群'} <ArrowUpRight size={15} aria-hidden="true" />
                </button>
              )}
            </footer>
          </article>
        ))}
      </div>

      {!groups.length && (
        <div className="demo-empty-state demo-empty-state--wide">
          <Search size={26} aria-hidden="true" />
          <h2>没有找到匹配社群</h2>
          <p>换一个关键词，或清除筛选条件。</p>
          <button type="button" onClick={() => { setQuery(''); setFilter('全部'); }}>查看全部社群</button>
        </div>
      )}
    </section>
  );
};
