/** "2026 年 11 月 8 日", or "2026 年 11 月" when short. Empty for a missing or malformed date. */
export function dateLabel(date: string, short = false): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return '';
  const month = `${match[1]} 年 ${Number(match[2])} 月`;
  return short ? month : `${month} ${Number(match[3])} 日`;
}
