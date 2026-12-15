import type { FriendNowPlaying } from '../../api/models';
import { matchConfidenceLevel } from '../../api/models';
import { applyPresenceChange, presenceProblemFor, reconnectDelayMs } from '../presence';
import { initials, plusDistinct } from '../lists';

const friend = (userId: string, displayName: string | null, title: string | null = 'Utwór'): FriendNowPlaying => ({
  userId,
  displayName,
  status: title ? { provider: 'spotify', title, playing: true } : null,
});

describe('applyPresenceChange', () => {
  it('dodaje znajomego, który zaczął słuchać', () => {
    const result = applyPresenceChange([friend('1', 'Ada')], friend('2', 'Bartek'));
    expect(result.map((f) => f.displayName)).toEqual(['Ada', 'Bartek']);
  });
  it('podmienia status znajomego z listy', () => {
    const result = applyPresenceChange([friend('1', 'Ada', 'Stary utwór')], friend('1', 'Ada', 'Nowy utwór'));
    expect(result).toHaveLength(1);
    expect(result[0].status?.title).toBe('Nowy utwór');
  });
  it('usuwa znajomego, który przestał słuchać', () => {
    const result = applyPresenceChange([friend('1', 'Ada'), friend('2', 'Bartek')], friend('2', 'Bartek', null));
    expect(result.map((f) => f.displayName)).toEqual(['Ada']);
  });
  it('usunięcie kogoś spoza listy niczego nie zmienia', () => {
    const start = [friend('1', 'Ada')];
    expect(applyPresenceChange(start, friend('9', 'Ktoś', null))).toEqual(start);
  });
  it('sortuje po nazwie, bezimienni na końcu', () => {
    const result = applyPresenceChange([friend('1', 'Zenek'), friend('2', null)], friend('3', 'ala'));
    expect(result.map((f) => f.displayName)).toEqual(['ala', 'Zenek', null]);
  });
});

describe('ponowne łączenie strumienia', () => {
  it('wydłuża przerwę i zatrzymuje się na pół minuty', () => {
    expect(reconnectDelayMs(0)).toBe(1_000);
    expect(reconnectDelayMs(1)).toBe(2_000);
    expect(reconnectDelayMs(2)).toBe(4_000);
    expect(reconnectDelayMs(5)).toBe(30_000);
    expect(reconnectDelayMs(50)).toBe(30_000);
    expect(reconnectDelayMs(-1)).toBeGreaterThan(0);
  });
  it('odróżnia limit strumieni od problemów z siecią', () => {
    expect(presenceProblemFor(429)).toBe('TOO_MANY_STREAMS');
    expect(presenceProblemFor(null)).toBe('CONNECTION');
    expect(presenceProblemFor(500)).toBe('CONNECTION');
    expect(presenceProblemFor(401)).toBe('CONNECTION');
  });
});

describe('pomocnicze', () => {
  it('pewność dopasowania ma trzy poziomy', () => {
    const match = (confidence: number) => ({ userId: 'u', displayName: 'Ola', score: 0.4, sharedGenreIds: [], confidence });
    expect(matchConfidenceLevel(match(0.35))).toBe('LOW');
    expect(matchConfidenceLevel(match(0.6))).toBe('MEDIUM');
    expect(matchConfidenceLevel(match(0.9))).toBe('HIGH');
  });
  it('plusDistinct pomija duplikaty', () => {
    expect(plusDistinct([{ id: 1 }, { id: 2 }], [{ id: 2 }, { id: 3 }, { id: 3 }], (x) => x.id)).toEqual([
      { id: 1 },
      { id: 2 },
      { id: 3 },
    ]);
  });
  it('inicjały', () => {
    expect(initials('Ada Lovelace King')).toBe('AL');
    expect(initials('  ')).toBe('?');
  });
});
