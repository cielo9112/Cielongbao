import type { LyricLine, LyricsResult, Track } from '@/types/music';

const LRCLIB_BASE = 'https://lrclib.net/api';
const USER_AGENT = 'Cloudberry/1.0 (https://cloudberry.app)';

type LrclibRecord = {
  id?: number;
  trackName?: string;
  artistName?: string;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
};

const lyricsCache = new Map<string, LyricsResult>();

export function parseLrcLines(lrcText?: string | null): LyricLine[] {
  if (!lrcText) return [];
  const lines: LyricLine[] = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/;

  for (const rawLine of lrcText.split('\n')) {
    const match = regex.exec(rawLine.trim());
    if (!match) continue;
    const minutes = Number(match[1]);
    const seconds = Number(match[2]);
    const fractionStr = match[3] || '0';
    const fraction = Number(fractionStr.padEnd(3, '0')) / 1000;
    const text = match[4].trim();
    if (!text) continue;

    lines.push({
      timeSec: minutes * 60 + seconds + fraction,
      text,
    });
  }

  lines.sort((a, b) => a.timeSec - b.timeSec);
  return lines;
}

async function fetchLrclib<T>(url: string): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchLyricsForTrack(track: Track): Promise<LyricsResult> {
  const cacheKey = `${track.artist.toLowerCase()}::${track.title.toLowerCase()}`;
  const cached = lyricsCache.get(cacheKey);
  if (cached) return cached;

  const exactParams = new URLSearchParams({
    track_name: track.title,
    artist_name: track.artist,
  });
  if (track.durationSec > 45) {
    exactParams.set('duration', String(Math.round(track.durationSec)));
  }

  let record = await fetchLrclib<LrclibRecord>(
    `${LRCLIB_BASE}/get?${exactParams.toString()}`,
  );

  if (!record || (!record.syncedLyrics && !record.plainLyrics)) {
    const searchParams = new URLSearchParams({
      q: `${track.title} ${track.artist}`,
    });
    const list = await fetchLrclib<LrclibRecord[]>(
      `${LRCLIB_BASE}/search?${searchParams.toString()}`,
    );
    if (Array.isArray(list) && list.length > 0) {
      record =
        list.find((item) => Boolean(item.syncedLyrics)) ??
        list.find((item) => Boolean(item.plainLyrics)) ??
        list[0];
    }
  }

  const result: LyricsResult = {
    synced: parseLrcLines(record?.syncedLyrics),
    plain: record?.plainLyrics?.trim() || null,
    instrumental: Boolean(record?.instrumental),
  };

  lyricsCache.set(cacheKey, result);
  return result;
}
