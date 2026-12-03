import { personById } from '../data';
import { Kind } from '../types';
import { KindIcon } from './KindIcon';

interface TableArtProps {
  kind: Kind;
  seats: number;
  seatedIds: string[];
  /** Larger art shows initials on every chair. */
  size?: 'sm' | 'lg';
  label?: string;
}

const CENTER = 100;
const CHAIR_RADIUS = 76;
const PLATE_RADIUS = 36;

const point = (index: number, total: number, radius: number) => {
  const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
  return { x: CENTER + Math.cos(angle) * radius, y: CENTER + Math.sin(angle) * radius };
};

/** A round table seen from above: one chair per seat, filled chairs carry an avatar. */
export function TableArt({ kind, seats, seatedIds, size = 'sm', label }: TableArtProps) {
  const full = seatedIds.length >= seats;
  const chairs = Array.from({ length: seats }, (_, index) => seatedIds[index] ?? null);

  return (
    <div className={`table-art table-art--${size}${full ? ' is-full' : ''}`} role="img" aria-label={label}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle className="table-halo" cx={CENTER} cy={CENTER} r={66} style={{ fill: `var(--k-${kind})` }} />
        <circle className="table-top" cx={CENTER} cy={CENTER} r={52} />
        <circle className="table-rim" cx={CENTER} cy={CENTER} r={46} />
        {chairs.map((personId, index) => {
          const plate = point(index, seats, PLATE_RADIUS);
          return (
            <circle
              key={`plate-${index}`}
              className={personId ? 'plate is-set' : 'plate'}
              cx={plate.x}
              cy={plate.y}
              r={5.5}
            />
          );
        })}
        {chairs.map((personId, index) => {
          const chair = point(index, seats, CHAIR_RADIUS);
          if (!personId) {
            return <circle key={`empty-${index}`} className="chair-empty" cx={chair.x} cy={chair.y} r={15} />;
          }
          const person = personById(personId);
          return (
            <g key={personId} className="chair">
              <circle cx={chair.x} cy={chair.y} r={17} style={{ fill: `var(--k-${person.tint})` }} />
              <text x={chair.x} y={chair.y} dy="0.36em" textAnchor="middle">
                {person.initials}
              </text>
            </g>
          );
        })}
      </svg>
      <span className="table-icon" aria-hidden="true">
        <KindIcon kind={kind} size={size === 'lg' ? 22 : 18} />
      </span>
    </div>
  );
}
