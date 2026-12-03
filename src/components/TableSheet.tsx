import { ArrowUp, Clock, Download, ImagePlus, MapPin } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { DAY_NAMES, kindLabel, ME, personById } from '../data';
import { isFull, isSeated, seatsLeft } from '../reducer';
import { useStore } from '../store';
import { Table } from '../types';
import { Avatar } from './Avatar';
import { Sheet } from './Sheet';
import { TableArt } from './TableArt';
import { TinyBook } from './TinyBook';
import { exportBookHtml, importPhotos } from '../photos';

export function TableSheet({ table }: { table: Table }) {
  const { dispatch } = useStore();
  const [draft, setDraft] = useState('');
  const [bookNote, setBookNote] = useState('');
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const seated = isSeated(table);
  const full = isFull(table);
  const hosting = table.hostId === ME.id;
  const left = seatsLeft(table);

  const messageCount = useRef(table.messages.length);
  useEffect(() => {
    // Follow new messages, but open the sheet at the top.
    if (table.messages.length > messageCount.current) end.current?.scrollIntoView({ block: 'nearest' });
    messageCount.current = table.messages.length;
  }, [table.messages.length]);

  const send = (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) return;
    dispatch({ type: 'send', tableId: table.id, text: draft });
    setDraft('');
  };

  const addPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setBookNote('Adding photos…');
    const result = await importPhotos(Array.from(files));
    dispatch({ type: 'add_photos', tableId: table.id, photos: result.photos });
    setBusy(false);
    const added = result.photos.length;
    setBookNote(
      [
        added ? `Added ${added} ${added === 1 ? 'photo' : 'photos'}. They stay on this device.` : '',
        result.rejected.length ? `Skipped ${result.rejected.join('; ')}.` : '',
      ].filter(Boolean).join(' '),
    );
    if (fileInput.current) fileInput.current.value = '';
  };

  const download = async () => {
    setBusy(true);
    setBookNote('Binding your book…');
    try {
      const html = await exportBookHtml(table);
      const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${table.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tiny-book'}.html`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setBookNote('Downloaded. It opens offline in any browser.');
    } catch {
      setBookNote('Couldn’t make the file. Your photos are still here.');
    }
    setBusy(false);
  };

  const close = React.useCallback(() => dispatch({ type: 'close_table' }), [dispatch]);

  return (
    <Sheet title={table.title} onClose={close}>
      <div className={table.past ? 'sheet-hero sheet-hero--book' : 'sheet-hero'} style={{ ['--tint' as string]: `var(--k-${table.kind})` }}>
        {table.past ? <TinyBook table={table} /> : <TableArt
          kind={table.kind}
          seats={table.seats}
          seatedIds={table.seatedIds}
          size="lg"
          label={`${table.seatedIds.length} of ${table.seats} chairs taken`}
        />}
      </div>

      <div className="sheet-body">
        <p className="eyebrow">
          {kindLabel(table.kind)} · {table.past ? `Last ${DAY_NAMES[table.day]}` : DAY_NAMES[table.day]}
        </p>
        <h2 className="sheet-title">{table.title}</h2>
        <ul className="facts">
          <li><Clock size={15} strokeWidth={1.75} aria-hidden="true" /> {table.past ? 'Last ' : ''}{DAY_NAMES[table.day]}, {table.time}</li>
          <li><MapPin size={15} strokeWidth={1.75} aria-hidden="true" /> {table.place}</li>
        </ul>
        {table.note && <p className="note">{table.note}</p>}

        <section aria-label="At this table" className="guests">
          <h3 className="label">At this table · {table.seatedIds.length} of {table.seats}</h3>
          <ul>
            {table.seatedIds.map((id) => {
              const person = personById(id);
              return (
                <li key={id}>
                  <Avatar person={person} size={26} />
                  <span>{person.name}</span>
                  {id === table.hostId && <span className="tag">host</span>}
                </li>
              );
            })}
          </ul>
        </section>

        {table.past ? (
          <div className="actions actions--book">
            {seated && (
              <>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  hidden
                  aria-label="Choose photos"
                  onChange={(event) => void addPhotos(event.target.files)}
                />
                <button type="button" className="button button--primary" disabled={busy} onClick={() => fileInput.current?.click()}>
                  <ImagePlus size={16} aria-hidden="true" /> Add photos
                </button>
              </>
            )}
            <button type="button" className="button button--quiet" disabled={busy || !table.book?.length} onClick={() => void download()}>
              <Download size={16} aria-hidden="true" /> Download book
            </button>
            <p className="hint" role="status">
              {bookNote || 'This table already met. Everyone adds photos, and it becomes a tiny book.'}
            </p>
          </div>
        ) : (
          <div className="actions">
            {seated ? (
              <button type="button" className="button button--quiet" onClick={() => dispatch({ type: 'leave', tableId: table.id })}>
                {hosting ? 'Cancel this table' : 'Give up my seat'}
              </button>
            ) : (
              <button
                type="button"
                className="button button--primary"
                disabled={full}
                onClick={() => dispatch({ type: 'join', tableId: table.id })}
              >
                {full ? 'Table’s full' : 'Take a seat'}
              </button>
            )}
            <p className="hint">
              {seated
                ? full ? 'Everyone’s here. See you there.' : `Waiting for ${left} more.`
                : full ? 'Try another table this week.' : `${left} ${left === 1 ? 'chair' : 'chairs'} still open.`}
            </p>
          </div>
        )}

        <section aria-label="Table chat" className="chat">
          <h3 className="label">Table chat</h3>
          {seated ? (
            <>
              <div className="messages">
                {table.messages.length === 0 && <p className="hint">Say hi. Only people at this table can see this.</p>}
                {table.messages.map((message) => {
                  const author = personById(message.authorId);
                  const mine = author.id === ME.id;
                  return (
                    <div key={message.id} className={mine ? 'bubble-row is-mine' : 'bubble-row'}>
                      {!mine && <Avatar person={author} size={22} />}
                      <div className="bubble">
                        {!mine && <span className="bubble-name">{author.name}</span>}
                        {message.text}
                      </div>
                    </div>
                  );
                })}
                <div ref={end} />
              </div>
              <form className="composer" onSubmit={send}>
                <input
                  aria-label="Message the table"
                  placeholder="Message the table"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                />
                <button type="submit" className="icon-button icon-button--ink" aria-label="Send" disabled={!draft.trim()}>
                  <ArrowUp size={16} strokeWidth={2.25} />
                </button>
              </form>
            </>
          ) : (
            <p className="hint">The chat opens when you sit down.</p>
          )}
        </section>
      </div>
    </Sheet>
  );
}
