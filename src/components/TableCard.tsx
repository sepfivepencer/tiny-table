import { kindLabel, personById } from '../data';
import { isFull, isSeated, seatsLeft } from '../reducer';
import { Table } from '../types';
import { TableArt } from './TableArt';

export function TableCard({ table, onOpen }: { table: Table; onOpen: () => void }) {
  const left = seatsLeft(table);
  const seated = isSeated(table);
  const host = personById(table.hostId);
  const photos = table.book?.length ?? 0;
  const status = table.past
    ? `Tiny book · ${photos} ${photos === 1 ? 'photo' : 'photos'}`
    : seated ? 'You’re sitting here' : isFull(table) ? 'Table’s full' : `${left} ${left === 1 ? 'seat' : 'seats'} left`;

  return (
    <article className="card" style={{ ['--tint' as string]: `var(--k-${table.kind})` }}>
      <button type="button" className="card-hit" onClick={onOpen} aria-label={`${table.title}, ${kindLabel(table.kind)}, ${table.day} ${table.time}, ${status}`} />
      <div className={table.past ? 'card-art card-art--book' : 'card-art'}>
        <span className="chip chip--on-art">
          {table.past ? `Last ${table.day}` : table.day} <span className="chip-dot">•</span> {table.time}
        </span>
        {table.past && table.book?.[0] ? (
          <div className="card-book" aria-hidden="true">
            {table.book.slice(0, 3).reverse().map((photo, i, list) => (
              <img key={photo.id} src={photo.src} alt="" style={{ ['--i' as string]: list.length - 1 - i }} />
            ))}
          </div>
        ) : (
          <TableArt kind={table.kind} seats={table.seats} seatedIds={table.seatedIds} />
        )}
      </div>
      <div className="card-body">
        <h3 className="card-title">{table.title}</h3>
        <p className="card-meta">{table.place}</p>
        <p className="card-foot">
          <span>Hosted by {host.id === 'me' ? 'you' : host.name}</span>
          <span className={table.past ? 'status' : seated ? 'status status--mine' : isFull(table) ? 'status status--full' : 'status'}>
            {status}
          </span>
        </p>
      </div>
    </article>
  );
}
