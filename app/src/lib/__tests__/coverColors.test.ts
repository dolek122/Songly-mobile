import { blurhashSamples, contrast, defaultCoverPalette, paletteFromBlurhash, readableOn, withAlpha } from '../coverColors';

// Przykłady z dokumentacji blurhasha oraz jednolite kolory (same składowe DC).
const PHOTOS = ['LEHV6nWB2yk8pyo0adR*.7kCMdnj', 'LGF5]+Yk^6#M@-5c,1J5@[or[Q6.', 'L6PZfSi_.AyE_3t7t7R**0o#DgR4'];
const WHITE = '00TSUA';
const BLACK = '000000';

const expectReadable = (p: typeof defaultCoverPalette) => {
  expect(contrast(p.text, p.ground)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(p.text, p.panel)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(p.muted, p.ground)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(p.muted, p.bar)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(p.accent, p.ground)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(p.accent, p.bar)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(p.onAccent, p.accent)).toBeGreaterThanOrEqual(4.5);
};

describe('kolory z okładki', () => {
  it('liczy kontrast jak WCAG', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(contrast('#777777', '#777777')).toBe(1);
  });

  it('odczytuje kolor jednolitego blurhasha', () => {
    expect(blurhashSamples(WHITE, 1)[0]!.map(Math.round)).toEqual([255, 255, 255]);
    expect(blurhashSamples(BLACK, 1)[0]!.map(Math.round)).toEqual([0, 0, 0]);
  });

  it.each([...PHOTOS, WHITE, BLACK])('paleta z %s jest czytelna', (hash) => {
    expectReadable(paletteFromBlurhash(hash));
  });

  it('domyślna paleta jest czytelna', () => expectReadable(defaultCoverPalette));

  it('odrzuca uszkodzony blurhash', () => {
    expect(() => paletteFromBlurhash('LEHV6')).toThrow();
    expect(() => paletteFromBlurhash('LEHV6nWB2yk8')).toThrow();
  });

  it('dobiera kolor tekstu do tła', () => {
    expect(readableOn('#F4A259')).toBe('#101820');
    expect(readableOn('#101820')).toBe('#FFFFFF');
    expect(withAlpha('#0B3C49', 0.5)).toBe('rgba(11,60,73,0.5)');
  });
});
