import React from 'react';
import { DemoPerson } from '../types';

interface AvatarProps {
  person: DemoPerson;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  online?: boolean;
}

export const Avatar: React.FC<AvatarProps> = ({ person, size = 'md', online = false }) => (
  <span className={`demo-avatar demo-avatar--${size} demo-avatar--${person.tone}`} aria-label={person.name}>
    <span aria-hidden="true">{person.initials}</span>
    {online && <span className="demo-avatar__status" aria-label="在线" />}
  </span>
);
