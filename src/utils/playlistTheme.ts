export const CURATED_PLAYLIST_COLORS = [
  '#3898EC',
  '#1D4ED8',
  '#6366F1',
  '#8B5CF6',
  '#C026D3',
  '#EC4899',
  '#F43F5E',
  '#FB7185',
  '#F97316',
  '#F59E0B',
  '#EAB308',
  '#22C55E',
  '#10B981',
  '#06B6D4',
  '#A16207',
  '#334155',
] as const;

export const DEFAULT_PLAYLIST_THEME_HEX = '#3898EC';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function normalizeHex(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  if (/^#[0-9A-F]{3}$/i.test(withHash)) {
    const r = withHash[1];
    const g = withHash[2];
    const b = withHash[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  if (/^#[0-9A-F]{6}$/i.test(withHash)) {
    return withHash.toUpperCase();
  }
  return null;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const normalized = normalizeHex(hex) ?? DEFAULT_PLAYLIST_THEME_HEX;
  return {
    r: parseInt(normalized.slice(1, 3), 16),
    g: parseInt(normalized.slice(3, 5), 16),
    b: parseInt(normalized.slice(5, 7), 16),
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const { r: r255, g: g255, b: b255 } = hexToRgb(hex);
  const r = r255 / 255;
  const g = g255 / 255;
  const b = b255 / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;

  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    switch (max) {
      case r:
        h = (g - b) / delta + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / delta + 2;
        break;
      case b:
        h = (r - g) / delta + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToHex(h: number, s: number, l: number): string {
  const hNorm = (((h % 360) + 360) % 360) / 360;
  const sNorm = clamp(s, 0, 100) / 100;
  const lNorm = clamp(l, 0, 100) / 100;

  if (sNorm === 0) {
    const val = lNorm * 255;
    return rgbToHex(val, val, val);
  }

  const hueToRgb = (p: number, q: number, tInput: number): number => {
    let t = tInput;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };

  const q = lNorm < 0.5 ? lNorm * (1 + sNorm) : lNorm + sNorm - lNorm * sNorm;
  const p = 2 * lNorm - q;

  const r = hueToRgb(p, q, hNorm + 1 / 3) * 255;
  const g = hueToRgb(p, q, hNorm) * 255;
  const b = hueToRgb(p, q, hNorm - 1 / 3) * 255;

  return rgbToHex(r, g, b);
}

export function mixWithWhite(hex: string, whiteRatio: number): string {
  const ratio = clamp(whiteRatio, 0, 1);
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(
    r + (255 - r) * ratio,
    g + (255 - g) * ratio,
    b + (255 - b) * ratio,
  );
}

function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const linearize = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

export type PlaylistTheme = {
  accent: string;
  onAccent: string;
  readableAccent: string;
  backdropGradient: readonly [string, string, string, string, string];
  heroFadeMid: string;
  heroFadeBottom: string;
  fallbackGradient: [string, string];
  border: string;
  surfaceTint: string;
};

const THEME_CACHE = new Map<string, PlaylistTheme>();

export function buildPlaylistTheme(baseHex: string): PlaylistTheme {
  const accent = normalizeHex(baseHex) ?? DEFAULT_PLAYLIST_THEME_HEX;
  const cached = THEME_CACHE.get(accent);
  if (cached) return cached;

  const { r, g, b } = hexToRgb(accent);
  const luminance = getRelativeLuminance(accent);

  const onAccent = luminance > 0.56 ? '#11223A' : '#FFFFFF';

  const hsl = hexToHsl(accent);
  let readableAccent = accent;
  if (hsl.l > 44) {
    const nextL = hsl.s <= 8 ? Math.min(hsl.l, 32) : Math.min(hsl.l, 42);
    const nextS = hsl.s <= 8 ? hsl.s : Math.min(100, Math.max(hsl.s, 52));
    readableAccent = hslToHex(hsl.h, nextS, nextL);
  }

  const backdropGradient: readonly [string, string, string, string, string] =
    luminance > 0.95
      ? ['#FFFFFF', '#F8FAFC', '#F1F5F9', '#E2E8F0', '#CBD5E1']
      : [
          '#FFFFFF',
          mixWithWhite(accent, 0.93),
          mixWithWhite(accent, 0.84),
          mixWithWhite(accent, 0.68),
          mixWithWhite(accent, 0.5),
        ];

  const heroFadeBottom = backdropGradient[1];
  const { r: rMid, g: gMid, b: bMid } = hexToRgb(heroFadeBottom);
  const heroFadeMid = `rgba(${rMid}, ${gMid}, ${bMid}, 0.74)`;

  const fallbackGradient: [string, string] = [accent, mixWithWhite(accent, 0.45)];
  const border =
    luminance > 0.92
      ? 'rgba(100, 116, 139, 0.30)'
      : `rgba(${r}, ${g}, ${b}, 0.30)`;
  const surfaceTint = `rgba(${r}, ${g}, ${b}, 0.14)`;

  const theme: PlaylistTheme = {
    accent,
    onAccent,
    readableAccent,
    backdropGradient,
    heroFadeMid,
    heroFadeBottom,
    fallbackGradient,
    border,
    surfaceTint,
  };

  if (THEME_CACHE.size >= 64) {
    THEME_CACHE.clear();
  }
  THEME_CACHE.set(accent, theme);
  return theme;
}
