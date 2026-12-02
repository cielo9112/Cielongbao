/**
 * Cloudberry minimalist Snoopy White-to-Sky-Blue theme tokens, Spotify-grade typography, & helpers.
 */

import '@/global.css';

import type { SymbolViewProps } from 'expo-symbols';
import { Platform } from 'react-native';

import type { EqPreset } from '@/types/music';

export const FontFamily = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export const Typography = {
  display: {
    fontFamily: FontFamily.extrabold,
    letterSpacing: -0.7,
  },
  heading: {
    fontFamily: FontFamily.bold,
    letterSpacing: -0.35,
  },
  title: {
    fontFamily: FontFamily.bold,
    letterSpacing: -0.2,
  },
  bodyMedium: {
    fontFamily: FontFamily.medium,
  },
  body: {
    fontFamily: FontFamily.regular,
  },
  caption: {
    fontFamily: FontFamily.semibold,
    letterSpacing: 0.4,
  },
} as const;

export const CloudberryColors = {
  background: '#F4FAFF',
  surface: 'rgba(255, 255, 255, 0.80)',
  surfaceSolid: '#FFFFFF',
  surfaceGlass: 'rgba(255, 255, 255, 0.74)',
  surfaceElevated: 'rgba(255, 255, 255, 0.94)',
  surfaceHighlight: '#E4F3FF',
  tabBar: 'rgba(255, 255, 255, 0.92)',
  border: 'rgba(116, 179, 236, 0.28)',
  primary: '#3898EC',
  primaryBright: '#1C7ED6',
  primaryDeep: '#155FA8',
  ink: '#11223A',
  danger: '#E11D48',
  text: '#11223A',
  textSecondary: '#4F6D91',
  textMuted: '#84A0C0',
} as const;

export const SpotibaiColors = CloudberryColors;

export const CloudberryGradients = {
  appBackdrop: ['#FFFFFF', '#F3F9FF', '#DCF0FF', '#B7DEFF', '#8CC8FA'] as const,
  headerGlow: ['#FFFFFF', '#E6F4FF', '#C4E5FF'] as const,
  likedTile: ['#7CC4FA', '#3898EC', '#1D74D2'] as const,
  pulseCard: [
    'rgba(255, 255, 255, 0.92)',
    'rgba(220, 240, 255, 0.86)',
    'rgba(183, 222, 255, 0.78)',
  ] as const,
  fab: ['#4BA6F5', '#1C7ED6'] as const,
} as const;

export const Colors = {
  light: {
    text: CloudberryColors.text,
    background: CloudberryColors.background,
    backgroundElement: '#FFFFFF',
    backgroundSelected: CloudberryColors.surfaceHighlight,
    textSecondary: CloudberryColors.textSecondary,
  },
  dark: {
    text: CloudberryColors.text,
    background: CloudberryColors.background,
    backgroundElement: '#FFFFFF',
    backgroundSelected: CloudberryColors.surfaceHighlight,
    textSecondary: CloudberryColors.textSecondary,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: FontFamily.regular,
    serif: 'ui-serif',
    rounded: FontFamily.semibold,
    mono: 'ui-monospace',
  },
  default: {
    sans: FontFamily.regular,
    serif: 'serif',
    rounded: FontFamily.semibold,
    mono: 'monospace',
  },
  web: {
    sans: "'PlusJakartaSans_400Regular', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    serif: 'Georgia, serif',
    rounded: "'PlusJakartaSans_600SemiBold', 'Plus Jakarta Sans', sans-serif",
    mono: 'ui-monospace, monospace',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

export const TAB_BAR_HEIGHT = 60;
export const MINI_PLAYER_HEIGHT = 64;
export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

export type MoodVibe = {
  id: string;
  title: string;
  tagline: string;
  query: string;
  audiusGenre?: string;
  tintColor: string;
  symbol: SymbolViewProps['name'];
};

export const MOOD_VIBES: MoodVibe[] = [
  {
    id: 'chill',
    title: 'Chill',
    tagline: 'Floating through soft sky clouds',
    query: 'lofi chill beats',
    audiusGenre: 'Lo-Fi',
    tintColor: '#7CC4FA',
    symbol: { ios: 'headphones', android: 'headphones', web: 'headphones' },
  },
  {
    id: 'dreamy',
    title: 'Dreamy',
    tagline: 'Soft indie & warm breezes',
    query: 'dream pop indie',
    audiusGenre: 'Alternative',
    tintColor: '#60A5FA',
    symbol: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  },
];

export type BrowseGenre = {
  id: string;
  title: string;
  query: string;
  audiusGenre?: string;
  color: string;
  secondaryColor: string;
  symbol: SymbolViewProps['name'];
};

export const BROWSE_GENRES: BrowseGenre[] = [
  {
    id: 'pop',
    title: 'Pop',
    query: 'pop hits',
    audiusGenre: 'Pop',
    color: '#7CC4FA',
    secondaryColor: '#3898EC',
    symbol: { ios: 'music.note', android: 'music_note', web: 'music_note' },
  },
  {
    id: 'indie',
    title: 'Indie',
    query: 'indie alternative',
    audiusGenre: 'Alternative',
    color: '#93C5FD',
    secondaryColor: '#3B82F6',
    symbol: { ios: 'opticaldisc.fill', android: 'album', web: 'album' },
  },
  {
    id: 'rnb',
    title: 'R&B',
    query: 'rnb soul',
    audiusGenre: 'R&B/Soul',
    color: '#A5B4FC',
    secondaryColor: '#6366F1',
    symbol: { ios: 'heart.fill', android: 'favorite', web: 'favorite' },
  },
  {
    id: 'lofi',
    title: 'Lo-Fi Chill',
    query: 'lofi chill beats',
    audiusGenre: 'Lo-Fi',
    color: '#67E8F9',
    secondaryColor: '#0EA5E9',
    symbol: { ios: 'headphones', android: 'headphones', web: 'headphones' },
  },
  {
    id: 'kpop',
    title: 'K-Indie & Pop',
    query: 'wave to earth korean indie',
    color: '#BAE6FD',
    secondaryColor: '#0284C7',
    symbol: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  },
  {
    id: 'rock',
    title: 'Alt Rock',
    query: 'alternative rock',
    audiusGenre: 'Rock',
    color: '#60A5FA',
    secondaryColor: '#1D4ED8',
    symbol: { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' },
  },
];

export const EQ_BAND_LABELS = ['60Hz', '230Hz', '910Hz', '3.6kHz', '14kHz'] as const;

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', label: 'Flat', bands: [0, 0, 0, 0, 0] },
  { id: 'bass', label: 'Bass Boost', bands: [6, 4, 0, -1, 1] },
  { id: 'vocal', label: 'Vocal Clarity', bands: [-2, 0, 4, 5, 2] },
  { id: 'electronic', label: 'Electronic', bands: [5, 3, -1, 3, 5] },
  { id: 'acoustic', label: 'Acoustic', bands: [2, 1, 2, 3, 2] },
  { id: 'latenight', label: 'Late Night', bands: [-3, 2, 3, 1, -2] },
];

const ACCENT_PALETTE: [string, string][] = [
  ['#3898EC', '#D6EEFF'],
  ['#60A5FA', '#E5F3FF'],
  ['#1C7ED6', '#CBE7FF'],
  ['#74C0FC', '#ECF7FF'],
  ['#4DABF7', '#DFF1FF'],
  ['#228BE6', '#D0EBFF'],
];

function hashSeed(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function getAccentColorForSeed(seed: string): string {
  return ACCENT_PALETTE[hashSeed(seed) % ACCENT_PALETTE.length][0];
}

export function getGradientForSeed(seed: string): [string, string] {
  return ACCENT_PALETTE[hashSeed(seed) % ACCENT_PALETTE.length];
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}
