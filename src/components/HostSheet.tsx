import { Minus, Plus } from 'lucide-react';
import React, { useCallback, useState } from 'react';
import { DAY_NAMES, DAYS, KINDS } from '../data';
import { useStore } from '../store';
import { NewTable } from '../types';
import { KindIcon } from './KindIcon';
import { Sheet } from './Sheet';
import { TableArt } from './TableArt';

const EMPTY: NewTable = { title: '', kind: 'dinner', day: 'Fri', time: '19:00', place: '', seats: 4, note: '' };

export function HostSheet() {
  const { dispatch } = useStore();
  const [form, setForm] = useState<NewTable>(EMPTY);
  const set = <K extends keyof NewTable>(key: K, value: NewTable[K]) => setForm((prev) => ({ ...prev, [key]: value }));
  const ready = form.title.trim() && form.place.trim();
  const close = useCallback(() => dispatch({ type: 'close_host' }), [dispatch]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (ready) dispatch({ type: 'host', table: form });
  };

  return (
    <Sheet title="Host a table" onClose={close}>
      <div className="sheet-hero" style={{ ['--tint' as string]: `var(--k-${form.kind})` }}>
        <TableArt kind={form.kind} seats={form.seats} seatedIds={['me']} size="lg" label={`A table for ${form.seats}`} />
      </div>
      <form className="sheet-body host-form" onSubmit={submit}>
        <p className="eyebrow">New table</p>
        <h2 className="sheet-title">Set a small table.</h2>

        <label className="field">
          <span className="label">What’s the plan?</span>
          <input value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Noodles after the lecture" maxLength={60} />
        </label>

        <fieldset className="field">
          <legend className="label">Kind</legend>
          <div className="chips">
            {KINDS.map((kind) => (
              <button
                key={kind.id}
                type="button"
                className={form.kind === kind.id ? 'chip chip--toggle is-on' : 'chip chip--toggle'}
                aria-pressed={form.kind === kind.id}
                onClick={() => set('kind', kind.id)}
              >
                <KindIcon kind={kind.id} size={14} /> {kind.label}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="field-row">
          <label className="field">
            <span className="label">Day</span>
            <select value={form.day} onChange={(e) => set('day', e.target.value as NewTable['day'])}>
              {DAYS.map((day) => <option key={day} value={day}>{DAY_NAMES[day]}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="label">Time</span>
            <input type="time" value={form.time} onChange={(e) => set('time', e.target.value)} />
          </label>
        </div>

        <label className="field">
          <span className="label">Where</span>
          <input value={form.place} onChange={(e) => set('place', e.target.value)} placeholder="Student union, window table" maxLength={60} />
        </label>

        <div className="field">
          <span className="label" id="seats-label">Chairs</span>
          <div className="stepper" role="group" aria-labelledby="seats-label">
            <button type="button" className="icon-button" aria-label="Fewer chairs" disabled={form.seats <= 3} onClick={() => set('seats', form.seats - 1)}>
              <Minus size={14} />
            </button>
            <output aria-live="polite">{form.seats}</output>
            <button type="button" className="icon-button" aria-label="More chairs" disabled={form.seats >= 6} onClick={() => set('seats', form.seats + 1)}>
              <Plus size={14} />
            </button>
            <span className="hint">including you</span>
          </div>
        </div>

        <label className="field">
          <span className="label">A note for guests</span>
          <textarea rows={2} value={form.note} onChange={(e) => set('note', e.target.value)} placeholder="Optional" maxLength={140} />
        </label>

        <div className="actions">
          <button type="submit" className="button button--primary" disabled={!ready}>Set the table</button>
        </div>
      </form>
    </Sheet>
  );
}
