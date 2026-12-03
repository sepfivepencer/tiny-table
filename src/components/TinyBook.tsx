import { ChevronLeft, ChevronRight } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { personById } from '../data';
import { Table } from '../types';

type Turn = { from: number; direction: 'forward' | 'back' } | null;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** A small hard-cover book: a cover page, then one photo per page, turned along the spine. */
export function TinyBook({ table }: { table: Table }) {
  const photos = table.book ?? [];
  const total = photos.length + 1;
  const [index, setIndex] = useState(0);
  const [turn, setTurn] = useState<Turn>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // New photos land at the end: keep the reader in range.
  useEffect(() => {
    if (index > total - 1) setIndex(total - 1);
  }, [index, total]);

  const go = (next: number) => {
    if (next < 0 || next >= total || next === index) return;
    if (!reducedMotion()) {
      setTurn({ from: index, direction: next > index ? 'forward' : 'back' });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setTurn(null), 720);
    }
    setIndex(next);
  };

  const onKey = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowRight') go(index + 1);
    if (event.key === 'ArrowLeft') go(index - 1);
  };

  const renderPage = (pageIndex: number) => {
    if (pageIndex === 0) {
      return (
        <div className="leaf leaf--cover">
          <span className="leaf-kicker">a tiny book</span>
          <span className="leaf-title">{table.title}</span>
          <span className="leaf-names">
            {table.seatedIds.map((id) => personById(id).name).join(' · ')}
          </span>
        </div>
      );
    }
    const photo = photos[pageIndex - 1];
    if (!photo) return <div className="leaf" />;
    return (
      <figure className="leaf">
        <img src={photo.src} alt={photo.caption} draggable={false} />
        <figcaption>
          <span className="leaf-caption">{photo.caption}</span>
          <span className="leaf-by">{personById(photo.byId).name}</span>
        </figcaption>
      </figure>
    );
  };

  // While turning forward, the old page lifts off the top; turning back, the new page lands on top.
  const under = turn?.direction === 'forward' ? index : turn ? turn.from : index;
  const over = turn?.direction === 'forward' ? turn.from : turn ? index : null;

  return (
    <div className="tiny-book" role="group" aria-roledescription="book" aria-label={`${table.title}, tiny book`} tabIndex={0} onKeyDown={onKey}>
      <div className="book-stage">
        <div className="book-edges" aria-hidden="true" />
        <div className="book-page" aria-live="polite">{renderPage(under)}</div>
        {over !== null && (
          <div key={`${turn?.from}-${index}`} className={`book-page book-page--turn is-${turn?.direction}`} aria-hidden="true">
            {renderPage(over)}
          </div>
        )}
      </div>
      <div className="book-controls">
        <button type="button" className="icon-button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous page">
          <ChevronLeft size={16} />
        </button>
        <span className="book-count">{index === 0 ? 'cover' : `${index} / ${photos.length}`}</span>
        <button type="button" className="icon-button" onClick={() => go(index + 1)} disabled={index >= total - 1} aria-label="Next page">
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
