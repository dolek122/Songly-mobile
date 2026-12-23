import { contrast } from '../../lib/coverColors';
import { colors, tintFor, tints } from '../theme';

const surfaces = [colors.background, colors.surfaceCard, colors.surfaceHigh, colors.accentSoft, ...tints];

describe('motyw', () => {
  it.each(surfaces)('teksty na %s mają kontrast co najmniej 4,5:1', (surface) => {
    for (const color of [colors.text, colors.textSecondary, colors.active, colors.error]) {
      expect(contrast(color, surface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('teksty na przyciskach i plakietkach są czytelne', () => {
    expect(contrast(colors.onAccent, colors.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.onAccent, colors.badge)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.onAccent, colors.error)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.onErrorContainer, colors.errorContainer)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.outline, colors.surfaceHigh)).toBeGreaterThanOrEqual(4.5);
  });

  it('autor ma zawsze ten sam kolor', () => {
    expect(tintFor('user-1')).toBe(tintFor('user-1'));
    expect(tints).toContain(tintFor(''));
  });
});
