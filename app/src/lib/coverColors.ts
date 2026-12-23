/** Kolory ekranu „Muzyka” wyliczone z okładki (a dokładniej z jej blurhasha). */
export type CoverPalette = {
  ground: string;
  panel: string;
  bar: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
};

type Rgb = [number, number, number];

/** Paleta do zastępczej okładki „fale” i na czas, gdy kolorów okładki jeszcze nie znamy. */
export const defaultCoverPalette: CoverPalette = {
  ground: '#0B3C49',
  panel: '#1D5361',
  bar: '#072C36',
  text: '#FFF1CF',
  muted: '#B9D3D6',
  accent: '#F4A259',
  onAccent: '#101820',
};

const INK = '#101820';
const WHITE = '#FFFFFF';

const toHex = (rgb: Rgb) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`.toUpperCase();

const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;

const toLinear = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);

const toSrgb = (v: number) => {
  const c = Math.min(1, Math.max(0, v));
  return 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
};

const luminance = (hex: string) => {
  const [r, g, b] = toRgb(hex).map(toLinear) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Kontrast WCAG dwóch kolorów #RRGGBB (1–21). */
export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

/** Atrament albo biel — to, co na danym tle lepiej widać. */
export const readableOn = (background: string) =>
  contrast(INK, background) >= contrast(WHITE, background) ? INK : WHITE;

/** Kolor #RRGGBB z przezroczystością, do gradientów. */
export const withAlpha = (hex: string, alpha: number) => `rgba(${toRgb(hex).join(',')},${alpha})`;

function toHsl([r, g, b]: Rgb): [number, number, number] {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const h = max === rn ? ((gn - bn) / d + 6) % 6 : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
  return [h * 60, Math.min(1, s), l];
}

function hsl(h: number, s: number, l: number): string {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return toHex([f(0), f(8), f(4)]);
}

const BASE83 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~';

const decode83 = (text: string) => {
  let value = 0;
  for (const char of text) {
    const digit = BASE83.indexOf(char);
    if (digit < 0) throw new Error('Nieprawidłowy blurhash');
    value = value * 83 + digit;
  }
  return value;
};

/** Próbki kolorów z blurhasha (algorytm z https://github.com/woltapp/blurhash), siatka size × size. */
export function blurhashSamples(blurhash: string, size = 6): Rgb[] {
  if (blurhash.length < 6) throw new Error('Nieprawidłowy blurhash');
  const flag = decode83(blurhash[0]!);
  const nx = (flag % 9) + 1;
  const ny = Math.floor(flag / 9) + 1;
  if (blurhash.length !== 4 + 2 * nx * ny) throw new Error('Nieprawidłowy blurhash');
  const maxAc = (decode83(blurhash[1]!) + 1) / 166;
  const dc = decode83(blurhash.slice(2, 6));
  const factors: Rgb[] = [[toLinear(dc >> 16), toLinear((dc >> 8) & 255), toLinear(dc & 255)]];
  const ac = (v: number) => Math.sign(v - 9) * ((v - 9) / 9) ** 2 * maxAc;
  for (let i = 1; i < nx * ny; i++) {
    const value = decode83(blurhash.slice(4 + i * 2, 6 + i * 2));
    factors.push([ac(Math.floor(value / 361)), ac(Math.floor(value / 19) % 19), ac(value % 19)]);
  }
  const samples: Rgb[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum: Rgb = [0, 0, 0];
      factors.forEach((factor, i) => {
        const basis =
          Math.cos((Math.PI * (x + 0.5) * (i % nx)) / size) * Math.cos((Math.PI * (y + 0.5) * Math.floor(i / nx)) / size);
        for (let c = 0; c < 3; c++) sum[c]! += factor[c]! * basis;
      });
      samples.push(sum.map(toSrgb) as Rgb);
    }
  }
  return samples;
}

/** Ciemne tło w odcieniu dołu okładki i jasny akcent z jej najżywszego miejsca; teksty zawsze czytelne. */
export function paletteFromBlurhash(blurhash: string): CoverPalette {
  const samples = blurhashSamples(blurhash);
  const bottom = samples.slice(-12);
  const average = [0, 1, 2].map((c) => bottom.reduce((sum, rgb) => sum + rgb[c]!, 0) / bottom.length) as Rgb;
  const chroma = (rgb: Rgb) => Math.max(...rgb) - Math.min(...rgb);
  const vivid = samples.reduce((best, rgb) => (chroma(rgb) > chroma(best) ? rgb : best));

  const [groundHue, groundSat] = toHsl(average);
  const s = Math.min(groundSat, 0.6);
  const ground = hsl(groundHue, s, 0.16);
  const panel = hsl(groundHue, s * 0.8, 0.25);

  const [accentHue, accentSat] = toHsl(vivid);
  // Okładka czarno-biała nie ma odcienia: akcent zostaje wtedy jasnoszary.
  const vividSat = chroma(vivid) < 16 ? 0 : Math.min(0.85, Math.max(accentSat, 0.6));
  let lightness = 0.65;
  let accent = hsl(accentHue, vividSat, lightness);
  while (contrast(accent, ground) < 5 && lightness < 0.95) {
    lightness += 0.03;
    accent = hsl(accentHue, vividSat, lightness);
  }
  return {
    ground,
    panel,
    bar: hsl(groundHue, s, 0.11),
    text: WHITE,
    muted: hsl(groundHue, Math.min(s, 0.25), 0.82),
    accent,
    onAccent: readableOn(accent),
  };
}
