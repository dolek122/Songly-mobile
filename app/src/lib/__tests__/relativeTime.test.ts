import { relativeTime } from '../relativeTime';

const now = new Date('2026-07-24T12:00:00Z');
const ago = (iso: string) => relativeTime(iso, now);

describe('relativeTime', () => {
  it('poniżej minuty i przesunięcie zegara to "przed chwilą"', () => {
    expect(ago('2026-07-24T11:59:30Z')).toBe('przed chwilą');
    expect(ago('2026-07-24T12:00:00Z')).toBe('przed chwilą');
    expect(ago('2026-07-24T12:05:00Z')).toBe('przed chwilą');
  });
  it('minuty, godziny, wczoraj, dni', () => {
    expect(ago('2026-07-24T11:55:00Z')).toBe('5 min temu');
    expect(ago('2026-07-24T11:01:00Z')).toBe('59 min temu');
    expect(ago('2026-07-24T11:00:00Z')).toBe('1 godz. temu');
    expect(ago('2026-07-23T13:00:00Z')).toBe('23 godz. temu');
    expect(ago('2026-07-23T12:00:00Z')).toBe('wczoraj');
    expect(ago('2026-07-20T12:00:00Z')).toBe('4 dni temu');
    expect(ago('2026-07-18T12:00:00Z')).toBe('6 dni temu');
  });
  it('starsze niż tydzień jako data', () => {
    expect(ago('2026-07-17T12:00:00Z')).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);
  });
  it('nieparsowalne wejście zwraca bez zmian', () => {
    expect(ago('nie-data')).toBe('nie-data');
    expect(ago('')).toBe('');
  });
});
