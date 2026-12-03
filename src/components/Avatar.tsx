import { Person } from '../types';

export function Avatar({ person, size = 28 }: { person: Person; size?: number }) {
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, fontSize: size * 0.4, background: `var(--k-${person.tint})` }}
      aria-hidden="true"
    >
      {person.initials}
    </span>
  );
}
