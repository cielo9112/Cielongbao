export type AudioSourceType = 'spotify' | 'audius' | 'itunes' | 'local';

export type Track = {
  id: string;
  spotifyId?: string;
  title: string;
  artist: string;
  album: string;
  albumId?: string;
  artwork: string;
  audioUrl: string;
  localAudioKey?: string;
  durationSec: number;
  source: AudioSourceType;
  accentColor: string;
  genre?: string;
  explicit?: boolean;
  playCount?: number;
  isPreview?: boolean;
};

export type CollectionKind = 'playlist' | 'album' | 'mix' | 'liked' | 'genre' | 'local';

export type Collection = {
  id: string;
  spotifyPlaylistId?: string;
  title: string;
  subtitle: string;
  description?: string;
  artwork?: string;
  themeColor?: string;
  gradientColors: [string, string];
  kind: CollectionKind;
  tracks: Track[];
  isCustom?: boolean;
  createdAt?: number;
};

export type ArtistSummary = {
  id: string;
  name: string;
  artwork: string;
  genre?: string;
  followers?: number;
};

export type LyricLine = {
  timeSec: number;
  text: string;
};

export type LyricsResult = {
  synced: LyricLine[];
  plain: string | null;
  instrumental: boolean;
};

export type RepeatMode = 'off' | 'all' | 'one';

export type EqPresetId = 'flat' | 'bass' | 'vocal' | 'electronic' | 'acoustic' | 'latenight';

export type EqPreset = {
  id: EqPresetId;
  label: string;
  bands: [number, number, number, number, number];
};

export type ListeningStats = {
  totalPlays: number;
  totalSeconds: number;
  artistCounts: Record<string, number>;
  genreCounts: Record<string, number>;
};

export type PlaybackSpeed = 0.75 | 0.85 | 1 | 1.15 | 1.25 | 1.5;

export type AbLoopState = {
  a: number | null;
  b: number | null;
};
