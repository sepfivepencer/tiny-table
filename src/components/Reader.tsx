import { ChevronLeft, ChevronRight } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Photo } from '../types';
import { photoStamp } from './format';
import { Rating } from './Rating';
import { usePhotoUrl } from './usePhotoUrl';

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Only the current page and its neighbours load their full-size original. */
function Slide({ albumId, photo, index, total, near, albumDate }: { albumId: string; photo: Photo; index: number; total: number; near: boolean; albumDate: string }) {
  const original = usePhotoUrl(photo, 'original', near);
  const thumb = usePhotoUrl(photo, 'thumb');
  const src = original ?? thumb;
  const stamp = photoStamp(photo.takenAt, albumDate);
  return (
    <figure className="slide" data-index={index} style={{ ['--ar' as string]: (photo.width / photo.height).toFixed(4) }}>
      <div className="slide-photo" style={{ aspectRatio: `${photo.width} / ${photo.height}` }}>
        {src && <img src={src} alt={photo.caption || `第 ${index + 1} 张`} draggable={false} />}
      </div>
      <figcaption>
        <span className="caption">{photo.caption}</span>
        <Rating albumId={albumId} photo={photo} label={`第 ${index + 1} 张大图`} />
        <span className="muted side">
          {stamp && <time className="stamp" dateTime={stamp.replace(/\//g, '-')}>{stamp}</time>}
          <span>{index + 1} / {total}</span>
        </span>
      </figcaption>
    </figure>
  );
}

export function Reader({ albumId, photos, label, albumDate = '' }: { albumId: string; photos: Photo[]; label: string; albumDate?: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const centre = el.scrollLeft + el.clientWidth / 2;
    let best = 0;
    let distance = Infinity;
    Array.from(el.children).forEach((child, index) => {
      const node = child as HTMLElement;
      const d = Math.abs(node.offsetLeft + node.offsetWidth / 2 - centre);
      if (d < distance) { distance = d; best = index; }
    });
    setCurrent(best);
  }, []);

  useEffect(() => {
    if (current > photos.length - 1) setCurrent(Math.max(0, photos.length - 1));
  }, [current, photos.length]);

  const go = (index: number) => {
    const child = track.current?.children[index] as HTMLElement | undefined;
    if (!child) return;
    child.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
    setCurrent(index);
  };

  const onKey = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowRight') { event.preventDefault(); go(current + 1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); go(current - 1); }
  };

  if (photos.length === 0) return <p className="empty">还没有照片。把照片拖到下面，相册就有了第一页。</p>;

  return (
    <div className="reader">
      <div ref={track} className="track" tabIndex={0} role="group" aria-roledescription="相册" aria-label={label} onKeyDown={onKey} onScroll={measure}>
        {photos.map((photo, index) => (
          <Slide key={photo.id} albumId={albumId} photo={photo} index={index} total={photos.length} near={Math.abs(index - current) <= 1} albumDate={albumDate} />
        ))}
      </div>
      <div className="reader-nav">
        <button type="button" className="round" onClick={() => go(current - 1)} disabled={current === 0} aria-label="上一张">
          <ChevronLeft size={18} />
        </button>
        <span className="muted count" aria-live="polite">{current + 1} / {photos.length}</span>
        <button type="button" className="round" onClick={() => go(current + 1)} disabled={current >= photos.length - 1} aria-label="下一张">
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}
