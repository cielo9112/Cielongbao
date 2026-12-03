import { clearPreloadedSource, preload, type AudioSource } from 'expo-audio';
import { Platform } from 'react-native';

import { LOCAL_AUDIO_REGISTRY } from '@/data/localAudioRegistry';
import type { Track } from '@/types/music';

const MAX_PRELOADED = 8;
const preloadedOrder: { key: string; source: AudioSource }[] = [];
const preloadedKeys = new Set<string>();

export function resolveTrackAudioSource(track: Track | null | undefined): AudioSource | null {
  if (!track) return null;
  const bundled = track.localAudioKey ? LOCAL_AUDIO_REGISTRY[track.localAudioKey] : undefined;
  return bundled ?? (track.audioUrl || null);
}

export function preloadTrackAudio(track: Track | null | undefined): void {
  if (Platform.OS !== 'web' || !track) return;
  const source = resolveTrackAudioSource(track);
  if (!source) return;

  const key = track.localAudioKey ?? track.audioUrl ?? track.id;
  if (!key || preloadedKeys.has(key)) return;

  preloadedKeys.add(key);
  preloadedOrder.push({ key, source });
  try {
    Promise.resolve(preload(source, { preferredForwardBufferDuration: 6 })).catch(() => {});
  } catch {}

  while (preloadedOrder.length > MAX_PRELOADED) {
    const oldest = preloadedOrder.shift();
    if (oldest) {
      preloadedKeys.delete(oldest.key);
      try {
        Promise.resolve(clearPreloadedSource(oldest.source)).catch(() => {});
      } catch {}
    }
  }
}

export function preloadTracksBatch(tracks: Track[], count = 2): void {
  const limit = Math.min(count, tracks.length);
  for (let i = 0; i < limit; i++) {
    preloadTrackAudio(tracks[i]);
  }
}
