const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

const pad = (n: number) => String(n).padStart(2, '0');

/** "przed chwilą", "5 min temu", "3 godz. temu", "wczoraj", "4 dni temu", a starsze jako dd.MM.yyyy. */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = Date.parse(iso);
  if (!iso || Number.isNaN(then)) return iso;
  const seconds = Math.floor((now.getTime() - then) / 1000);
  if (seconds < MINUTE) return 'przed chwilą';
  if (seconds < HOUR) return `${Math.floor(seconds / MINUTE)} min temu`;
  if (seconds < DAY) return `${Math.floor(seconds / HOUR)} godz. temu`;
  if (seconds < WEEK) {
    const days = Math.floor(seconds / DAY);
    return days === 1 ? 'wczoraj' : `${days} dni temu`;
  }
  return formatDate(iso);
}

/** dd.MM.yyyy w strefie urządzenia. */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

/** dd.MM.yyyy, HH:mm w strefie urządzenia. */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${formatDate(iso)}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
