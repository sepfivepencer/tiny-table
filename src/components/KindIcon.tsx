import { BookOpen, Footprints, Mountain, Music, Scissors, UtensilsCrossed } from 'lucide-react';
import { Kind } from '../types';

const ICONS = {
  dinner: UtensilsCrossed,
  move: Mountain,
  study: BookOpen,
  walk: Footprints,
  make: Scissors,
  music: Music,
} satisfies Record<Kind, unknown>;

export function KindIcon({ kind, size = 16 }: { kind: Kind; size?: number }) {
  const Icon = ICONS[kind];
  return <Icon size={size} strokeWidth={1.75} aria-hidden="true" />;
}
