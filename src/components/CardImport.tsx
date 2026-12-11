import { Check, ChevronLeft, Star } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Card, CardFile, cardPhoto, cardThumb, scanCard } from '../desktop';
import { formatBytes } from '../export';
import { importPhotos, thumbnailOf } from '../photos/import';
import { makeId } from '../reducer';
import { useStore } from '../store';

const PICKER_EDGE = 320;

/** A RAW file is hidden when a JPEG with the same name sits next to it (cameras shooting RAW+JPEG). */
export function pairRawWithJpeg(files: CardFile[]): { shown: CardFile[]; paired: Set<string> } {
  const stem = (file: CardFile) => `${file.folder}/${file.name.replace(/\.[^.]+$/, '')}`.toLowerCase();
  const jpegs = new Set(files.filter((file) => file.kind === 'jpeg').map(stem));
  const rawStems = new Set(files.filter((file) => file.kind === 'raw').map(stem));
  return {
    shown: files.filter((file) => file.kind !== 'raw' || !jpegs.has(stem(file))),
    paired: new Set(files.filter((file) => file.kind === 'jpeg' && rawStems.has(stem(file))).map((file) => file.path)),
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** The day a photo belongs to: its capture date, or the file date when the camera left none. */
export function dayOf(file: CardFile): string {
  if (file.takenAt) return file.takenAt.slice(0, 10);
  if (file.modified) {
    const d = new Date(file.modified);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  return '';
}

export function groupByDay(files: CardFile[]): { day: string; files: CardFile[] }[] {
  const groups = new Map<string, CardFile[]>();
  for (const file of files) {
    const day = dayOf(file);
    groups.set(day, [...(groups.get(day) ?? []), file]);
  }
  return [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([day, list]) => ({ day, files: list }));
}

const dayTitle = (day: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  return match ? `${match[1]} 年 ${Number(match[2])} 月 ${Number(match[3])} 日` : '日期不明';
};

/* Thumbnails load as they scroll into view, a few at a time, so a card with thousands of photos stays smooth. */
const queue: (() => Promise<void>)[] = [];
let running = 0;
function schedule(task: () => Promise<void>) {
  queue.push(task);
  const next = () => {
    while (running < 4 && queue.length) {
      const job = queue.shift()!;
      running += 1;
      void job().finally(() => { running -= 1; next(); });
    }
  };
  next();
}

async function loadThumb(file: CardFile): Promise<Blob> {
  try {
    return new Blob([await cardThumb(file.path)], { type: 'image/jpeg' });
  } catch {
    // No embedded thumbnail (PNG, HEIC, some JPEGs): make one from the photo itself.
    const type = file.kind === 'png' ? 'image/png' : file.kind === 'webp' ? 'image/webp' : file.kind === 'heic' ? 'image/heic' : 'image/jpeg';
    return thumbnailOf(new Blob([await cardPhoto(file.path)], { type }), PICKER_EDGE);
  }
}

function Tile({ file, selected, paired, onPick }: { file: CardFile; selected: boolean; paired: boolean; onPick: (event: React.MouseEvent) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let made: string | undefined;
    let live = true;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      schedule(async () => {
        if (!live) return;
        try {
          made = URL.createObjectURL(await loadThumb(file));
          if (live) setUrl(made);
        } catch {
          // Leave the tile blank; the name is still shown.
        }
      });
    }, { rootMargin: '600px' });
    observer.observe(el);
    return () => {
      live = false;
      observer.disconnect();
      if (made) URL.revokeObjectURL(made);
    };
  }, [file]);

  return (
    <button ref={ref} type="button" className={selected ? 'tile is-on' : 'tile'} aria-pressed={selected} onClick={onPick} title={file.name}>
      {url ? <img src={url} alt="" draggable={false} onError={() => setUrl(undefined)} /> : <span className="tile-name">{file.name}</span>}
      {(file.kind === 'raw' || paired) && <span className="tile-badge">{paired ? 'RAW+JPEG' : 'RAW'}</span>}
      {file.rating ? <span className="tile-rating" aria-label={`${file.rating} 星`}>{Array.from({ length: file.rating }, (_, i) => <Star key={i} size={10} fill="currentColor" />)}</span> : null}
      <span className="tile-check" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
    </button>
  );
}

export function CardImport({ card, onClose }: { card: Card; onClose: () => void }) {
  const { dispatch } = useStore();
  const [files, setFiles] = useState<CardFile[] | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState<{ done: number; total: number; speed: number } | null>(null);
  const anchor = useRef<number | null>(null);

  useEffect(() => {
    let live = true;
    scanCard(card.path)
      .then((list) => {
        if (!live) return;
        setFiles(list);
        // Start with the most recent day picked: usually the event that was just shot.
        const newest = groupByDay(pairRawWithJpeg(list).shown)[0];
        setSelected(new Set(newest?.files.map((file) => file.path)));
      })
      .catch((reason) => live && setError(String(reason)));
    return () => { live = false; };
  }, [card.path]);

  const { shown, paired } = useMemo(() => pairRawWithJpeg(files ?? []), [files]);
  const groups = useMemo(() => groupByDay(shown), [shown]);
  const flat = useMemo(() => groups.flatMap((group) => group.files), [groups]);
  const picked = flat.filter((file) => selected.has(file.path));
  const pickedBytes = picked.reduce((sum, file) => sum + file.bytes, 0);

  const pick = (file: CardFile, event: React.MouseEvent) => {
    const index = flat.indexOf(file);
    const next = new Set(selected);
    if (event.shiftKey && anchor.current !== null) {
      const [from, to] = [Math.min(anchor.current, index), Math.max(anchor.current, index)];
      for (const item of flat.slice(from, to + 1)) next.add(item.path);
    } else if (next.has(file.path)) {
      next.delete(file.path);
    } else {
      next.add(file.path);
    }
    anchor.current = index;
    setSelected(next);
  };

  const toggleDay = (list: CardFile[]) => {
    const all = list.every((file) => selected.has(file.path));
    const next = new Set(selected);
    for (const file of list) {
      if (all) next.delete(file.path);
      else next.add(file.path);
    }
    setSelected(next);
  };

  const make = async () => {
    if (picked.length === 0) return;
    const day = dayOf(picked[0]);
    const albumId = makeId('a');
    dispatch({ type: 'create_album', id: albumId, title: day ? dayTitle(day).replace(/^\d{4} 年 /, '') : card.name });
    if (day) dispatch({ type: 'update_album', albumId, patch: { date: day } });
    const started = performance.now();
    let read = 0;
    const failed: string[] = [];
    setProgress({ done: 0, total: picked.length, speed: 0 });
    for (const [index, file] of picked.entries()) {
      try {
        const bytes = await cardPhoto(file.path);
        read += bytes.byteLength;
        const isJpeg = file.kind === 'jpeg' || file.kind === 'raw';
        const name = isJpeg ? file.name.replace(/\.[^.]+$/, '.jpg') : file.name;
        const type = isJpeg ? 'image/jpeg' : file.kind === 'heic' ? 'image/heic' : `image/${file.kind}`;
        const result = await importPhotos([new File([bytes], name, { type })], undefined, () => ({
          captionFromName: false,
          takenAt: file.takenAt ?? undefined,
        }));
        dispatch({ type: 'add_photos', albumId, photos: result.photos });
        failed.push(...result.rejected);
      } catch (reason) {
        failed.push(`${file.name}：${String(reason)}`);
      }
      const seconds = (performance.now() - started) / 1000;
      setProgress({ done: index + 1, total: picked.length, speed: seconds > 0 ? read / seconds : 0 });
    }
    if (failed.length) window.setTimeout(() => window.alert?.(`有 ${failed.length} 张没有导入：\n${failed.slice(0, 5).join('\n')}`), 0);
    onClose();
  };

  return (
    <article className="card-import">
      <button type="button" className="back" onClick={onClose} disabled={progress !== null}>
        <ChevronLeft size={18} aria-hidden="true" /> 相册
      </button>
      <header className="album-head">
        <h1>{card.name}</h1>
        <p className="sub">
          {files === null && !error ? '正在读取存储卡…' : error || `${shown.length} 张照片 · 照片直接从卡上读取，做成相册时才复制`}
        </p>
      </header>

      {groups.map((group) => {
        const all = group.files.every((file) => selected.has(file.path));
        return (
          <section key={group.day} className="day" aria-label={dayTitle(group.day)}>
            <div className="day-head">
              <h2>{dayTitle(group.day)}</h2>
              <span className="muted">{group.files.length} 张</span>
              <button type="button" className="text-button" onClick={() => toggleDay(group.files)}>{all ? '取消选择' : '选择这一天'}</button>
            </div>
            <div className="tiles">
              {group.files.map((file) => (
                <Tile key={file.path} file={file} selected={selected.has(file.path)} paired={paired.has(file.path)} onPick={(event) => pick(file, event)} />
              ))}
            </div>
          </section>
        );
      })}

      <div className="import-bar" role="region" aria-label="导入">
        {progress ? (
          <>
            <span>正在导入 {progress.done} / {progress.total}{progress.speed ? ` · ${formatBytes(progress.speed)}/s` : ''}</span>
            <progress max={progress.total} value={progress.done} />
          </>
        ) : (
          <>
            <span>已选 <b>{picked.length}</b> 张{picked.length ? ` · ${formatBytes(pickedBytes)}` : ''}</span>
            <button type="button" className="button" disabled={picked.length === 0} onClick={() => void make()}>做成相册</button>
          </>
        )}
      </div>
    </article>
  );
}
