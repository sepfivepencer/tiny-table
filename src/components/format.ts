const DAY = /^(\d{4})-(\d{2})-(\d{2})/;

/** "2026/11/08", or "2026/11" when short. Empty for a missing or malformed date. */
export function dateLabel(date: string, short = false): string {
  const match = DAY.exec(date);
  if (!match) return '';
  return short ? `${match[1]}/${match[2]}` : `${match[1]}/${match[2]}/${match[3]}`;
}

/** The camera-style stamp under a photo: when it was taken, else the album's date. */
export function photoStamp(takenAt: string | undefined, albumDate: string): string {
  return dateLabel(takenAt ?? '') || dateLabel(albumDate);
}
