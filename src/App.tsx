import { Github, Plus, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DAYS, KINDS, ME } from './data';
import { isSeated, seatsLeft } from './reducer';
import { StoreProvider, useStore } from './store';
import { isDesktop, openExternal } from './desktop';
import { HostSheet } from './components/HostSheet';
import { KindIcon } from './components/KindIcon';
import { TableArt } from './components/TableArt';
import { TableCard } from './components/TableCard';
import { TableSheet } from './components/TableSheet';

const HERO_GUESTS = ['mei', 'arjun', 'sofia', 'kai', 'noor'];

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** The one playful moment: chairs fill up one by one, then the table resets. */
function HeroTable() {
  const [count, setCount] = useState(() => (prefersReducedMotion() ? HERO_GUESTS.length : 1));

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      setCount((value) => (value >= HERO_GUESTS.length + 2 ? 1 : value + 1));
    }, 1100);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="hero-table">
      <TableArt kind="dinner" seats={5} seatedIds={HERO_GUESTS.slice(0, Math.min(count, HERO_GUESTS.length))} size="lg" />
    </div>
  );
}

function Header() {
  const { state, dispatch } = useStore();
  return (
    <header className="topbar" data-tauri-drag-region>
      <button type="button" className="pill pill--brand" onClick={() => dispatch({ type: 'set_view', view: 'week' })}>
        tiny table
      </button>
      <nav className="pill pill--nav" aria-label="Views">
        {(['week', 'mine'] as const).map((view) => (
          <button
            key={view}
            type="button"
            className={state.view === view ? 'nav-item is-active' : 'nav-item'}
            aria-current={state.view === view ? 'page' : undefined}
            onClick={() => dispatch({ type: 'set_view', view })}
          >
            {view === 'week' ? 'this week' : 'my tables'}
          </button>
        ))}
      </nav>
      <button type="button" className="pill pill--action" onClick={() => dispatch({ type: 'open_host' })}>
        <Plus size={14} strokeWidth={2.25} aria-hidden="true" /> <span>host</span>
      </button>
    </header>
  );
}

function WeekView() {
  const { state, dispatch } = useStore();
  const upcoming = state.tables.filter((table) => !table.past);
  const kept = state.tables.filter((table) => table.past);
  const open = upcoming.filter((table) => seatsLeft(table) > 0).length;
  const chairs = upcoming.reduce((sum, table) => sum + seatsLeft(table), 0);
  const visible = upcoming.filter((table) => state.filter === 'all' || table.kind === state.filter);
  const sorted = [...visible].sort(
    (a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.time.localeCompare(b.time),
  );

  return (
    <>
      <section className="hero">
        <HeroTable />
        <div className="hero-copy">
          <h1>Pull up a chair.</h1>
          <p className="lede">Small plans for three to six people on campus. Take a seat, meet in real life, and that’s it. No feed, no followers.</p>
          <p className="meta">
            <span>{open} tables open</span> · <span>{chairs} chairs left</span> this week
          </p>
        </div>
      </section>

      <div className="filters" role="group" aria-label="Filter by kind">
        <button
          type="button"
          className={state.filter === 'all' ? 'chip chip--toggle is-on' : 'chip chip--toggle'}
          aria-pressed={state.filter === 'all'}
          onClick={() => dispatch({ type: 'set_filter', filter: 'all' })}
        >
          Everything
        </button>
        {KINDS.map((kind) => (
          <button
            key={kind.id}
            type="button"
            className={state.filter === kind.id ? 'chip chip--toggle is-on' : 'chip chip--toggle'}
            aria-pressed={state.filter === kind.id}
            onClick={() => dispatch({ type: 'set_filter', filter: kind.id })}
          >
            <KindIcon kind={kind.id} size={14} /> {kind.label}
          </button>
        ))}
      </div>

      {sorted.length === 0 ? (
        <p className="empty">Nothing like that this week. Why not host one?</p>
      ) : (
        <section aria-label="This week’s tables" className="grid">
          {sorted.map((table) => (
            <TableCard key={table.id} table={table} onOpen={() => dispatch({ type: 'open_table', tableId: table.id })} />
          ))}
        </section>
      )}

      {kept.length > 0 && (
        <section className="kept" aria-labelledby="kept-title">
          <div className="kept-head">
            <h2 id="kept-title" className="section-title">After the table.</h2>
            <p className="lede">When a table has met, everyone drops in their photos and it turns into a tiny book you can flip through and keep.</p>
          </div>
          <div className="grid">
            {kept.map((table) => (
              <TableCard key={table.id} table={table} onOpen={() => dispatch({ type: 'open_table', tableId: table.id })} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function MineView() {
  const { state, dispatch } = useStore();
  const mine = state.tables
    .filter((table) => isSeated(table) && !table.past)
    .sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.time.localeCompare(b.time));
  const hosting = mine.filter((table) => table.hostId === ME.id).length;
  const books = state.tables.filter((table) => table.past && isSeated(table));

  return (
    <>
      <section className="page-head">
        <h1>Your week.</h1>
        <p className="lede">
          {mine.length === 0
            ? 'No chairs yet. Find a table that sounds fun, or set one yourself.'
            : `${mine.length} ${mine.length === 1 ? 'table' : 'tables'}${hosting ? `, hosting ${hosting}` : ''}.`}
        </p>
      </section>
      {mine.length === 0 ? (
        <div className="empty-actions">
          <button type="button" className="button button--primary" onClick={() => dispatch({ type: 'set_view', view: 'week' })}>
            Browse this week
          </button>
          <button type="button" className="button button--quiet" onClick={() => dispatch({ type: 'open_host' })}>
            Host a table
          </button>
        </div>
      ) : (
        <div className="grid">
          {mine.map((table) => (
            <TableCard key={table.id} table={table} onOpen={() => dispatch({ type: 'open_table', tableId: table.id })} />
          ))}
        </div>
      )}
      {books.length > 0 && (
        <section className="kept" aria-labelledby="books-title">
          <h2 id="books-title" className="label kept-label">Your tiny books</h2>
          <div className="grid">
            {books.map((table) => (
              <TableCard key={table.id} table={table} onOpen={() => dispatch({ type: 'open_table', tableId: table.id })} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function Shell() {
  const { state, dispatch } = useStore();
  const openTable = useMemo(
    () => state.tables.find((table) => table.id === state.openTableId) ?? null,
    [state.tables, state.openTableId],
  );

  return (
    <>
      <Header />
      <main className="page" id="main">
        {state.view === 'week' ? <WeekView /> : <MineView />}
      </main>
      <footer className="footer">
        <span>tiny table · a small campus demo. Data stays in your browser.</span>
        <span className="footer-links">
          <button type="button" className="text-button" onClick={() => dispatch({ type: 'reset' })}>
            <RotateCcw size={12} aria-hidden="true" /> reset demo
          </button>
          <a
            className="text-button"
            href="https://github.com/sepfivepencer/tiny-table"
            onClick={(event) => {
              if (!isDesktop) return;
              event.preventDefault();
              void openExternal(event.currentTarget.href);
            }}
          >
            <Github size={12} aria-hidden="true" /> source
          </a>
        </span>
      </footer>
      {openTable && <TableSheet table={openTable} />}
      {state.hosting && <HostSheet />}
    </>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
