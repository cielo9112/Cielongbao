import {
  BROWSE_GENRES,
  getAccentColorForSeed,
  getGradientForSeed,
  MOOD_VIBES,
} from '@/constants/theme';
import type { ArtistSummary, Collection, Track } from '@/types/music';

const AUDIUS_BASE = 'https://api.audius.co/v1';
const ITUNES_BASE = 'https://itunes.apple.com';
const APP_NAME = 'Cloudberry';

type AudiusTrackRaw = {
  id: string;
  title?: string;
  duration?: number;
  genre?: string;
  play_count?: number;
  artwork?: {
    '150x150'?: string;
    '480x480'?: string;
    '1000x1000'?: string;
  } | null;
  user?: {
    id?: string;
    name?: string;
    handle?: string;
    profile_picture?: {
      '150x150'?: string;
      '480x480'?: string;
    } | null;
  };
};

type AudiusResponse<T> = {
  data?: T[];
};

type ItunesItemRaw = {
  wrapperType?: string;
  kind?: string;
  trackId?: number;
  collectionId?: number;
  artistId?: number;
  trackName?: string;
  collectionName?: string;
  artistName?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  previewUrl?: string;
  trackTimeMillis?: number;
  primaryGenreName?: string;
  trackExplicitness?: string;
};

type ItunesSearchResponse = {
  resultCount?: number;
  results?: ItunesItemRaw[];
};

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = 9000,
  headers?: Record<string, string>,
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...headers,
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

function upgradeArtworkUrl(url?: string): string {
  if (!url) return '';
  return url.replace('100x100bb', '600x600bb').replace('60x60bb', '600x600bb');
}

function mapAudiusTrack(item: AudiusTrackRaw): Track | null {
  if (!item?.id || !item.title) return null;
  const artistName = item.user?.name || item.user?.handle || 'Independent Artist';
  const artwork =
    item.artwork?.['480x480'] ||
    item.artwork?.['1000x1000'] ||
    item.artwork?.['150x150'] ||
    item.user?.profile_picture?.['480x480'] ||
    item.user?.profile_picture?.['150x150'] ||
    '';

  return {
    id: `audius-${item.id}`,
    title: item.title,
    artist: artistName,
    album: item.genre ? `${item.genre} • Audius` : 'Audius Stream',
    artwork,
    audioUrl: `${AUDIUS_BASE}/tracks/${item.id}/stream?app_name=${APP_NAME}`,
    durationSec: Math.max(0, item.duration ?? 0),
    source: 'audius',
    accentColor: getAccentColorForSeed(`${item.title}-${artistName}`),
    genre: item.genre,
    playCount: item.play_count,
    isPreview: false,
  };
}

function mapItunesTrack(item: ItunesItemRaw): Track | null {
  if (!item.trackId || !item.trackName || !item.previewUrl) return null;
  const artistName = item.artistName || 'Unknown Artist';
  const artwork = upgradeArtworkUrl(item.artworkUrl100 || item.artworkUrl60);

  return {
    id: `itunes-${item.trackId}`,
    title: item.trackName,
    artist: artistName,
    album: item.collectionName || 'Single',
    albumId: item.collectionId ? String(item.collectionId) : undefined,
    artwork,
    audioUrl: item.previewUrl,
    durationSec: item.trackTimeMillis ? Math.round(item.trackTimeMillis / 1000) : 30,
    source: 'itunes',
    accentColor: getAccentColorForSeed(`${item.trackName}-${artistName}`),
    genre: item.primaryGenreName,
    explicit: item.trackExplicitness === 'explicit',
    isPreview: true,
  };
}

function mapItunesAlbum(item: ItunesItemRaw): Collection | null {
  if (!item.collectionId || !item.collectionName) return null;
  const artistName = item.artistName || 'Various Artists';
  const artwork = upgradeArtworkUrl(item.artworkUrl100 || item.artworkUrl60);

  return {
    id: `album-${item.collectionId}`,
    title: item.collectionName,
    subtitle: `${artistName}${item.primaryGenreName ? ` • ${item.primaryGenreName}` : ''}`,
    artwork,
    gradientColors: getGradientForSeed(item.collectionName),
    kind: 'album',
    tracks: [],
  };
}

export async function fetchAudiusTrending(genre?: string, limit = 15): Promise<Track[]> {
  const params = new URLSearchParams({
    app_name: APP_NAME,
    time: 'week',
    limit: String(limit),
  });
  if (genre) params.set('genre', genre);

  const data = await fetchJsonWithTimeout<AudiusResponse<AudiusTrackRaw>>(
    `${AUDIUS_BASE}/tracks/trending?${params.toString()}`,
  );
  if (!data?.data) return [];
  return data.data.map(mapAudiusTrack).filter((t): t is Track => t !== null);
}

export async function searchAudiusTracks(query: string, limit = 15): Promise<Track[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const params = new URLSearchParams({
    query: trimmed,
    app_name: APP_NAME,
    limit: String(limit),
  });
  const data = await fetchJsonWithTimeout<AudiusResponse<AudiusTrackRaw>>(
    `${AUDIUS_BASE}/tracks/search?${params.toString()}`,
  );
  if (!data?.data) return [];
  return data.data.map(mapAudiusTrack).filter((t): t is Track => t !== null);
}

export async function searchItunesTracks(query: string, limit = 20): Promise<Track[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const params = new URLSearchParams({
    term: trimmed,
    media: 'music',
    entity: 'song',
    limit: String(limit),
  });
  const data = await fetchJsonWithTimeout<ItunesSearchResponse>(
    `${ITUNES_BASE}/search?${params.toString()}`,
  );
  if (!data?.results) return [];
  return data.results.map(mapItunesTrack).filter((t): t is Track => t !== null);
}

export async function searchItunesAlbums(query: string, limit = 10): Promise<Collection[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const params = new URLSearchParams({
    term: trimmed,
    media: 'music',
    entity: 'album',
    limit: String(limit),
  });
  const data = await fetchJsonWithTimeout<ItunesSearchResponse>(
    `${ITUNES_BASE}/search?${params.toString()}`,
  );
  if (!data?.results) return [];
  return data.results.map(mapItunesAlbum).filter((c): c is Collection => c !== null);
}

export async function fetchItunesAlbumTracks(
  albumId: string,
): Promise<{ collection: Collection | null; tracks: Track[] }> {
  const cleanId = albumId.replace(/^album-/, '');
  const data = await fetchJsonWithTimeout<ItunesSearchResponse>(
    `${ITUNES_BASE}/lookup?id=${encodeURIComponent(cleanId)}&entity=song`,
  );
  if (!data?.results || data.results.length === 0) {
    return { collection: null, tracks: [] };
  }

  const albumMeta = data.results.find((r) => r.wrapperType === 'collection');
  const tracks = data.results
    .filter((r) => r.wrapperType === 'track')
    .map(mapItunesTrack)
    .filter((t): t is Track => t !== null);

  const collection = albumMeta
    ? mapItunesAlbum(albumMeta)
    : tracks[0]
      ? {
          id: `album-${cleanId}`,
          title: tracks[0].album,
          subtitle: tracks[0].artist,
          artwork: tracks[0].artwork,
          gradientColors: getGradientForSeed(tracks[0].album),
          kind: 'album' as const,
          tracks,
        }
      : null;

  if (collection) {
    collection.tracks = tracks;
  }

  return { collection, tracks };
}

function buildArtistList(tracks: Track[]): ArtistSummary[] {
  const seen = new Map<string, ArtistSummary>();
  for (const track of tracks) {
    const key = track.artist.toLowerCase().trim();
    if (!key || seen.has(key)) continue;
    seen.set(key, {
      id: `artist-${key}`,
      name: track.artist,
      artwork: track.artwork,
      genre: track.genre,
    });
  }
  return Array.from(seen.values());
}

export type HomeFeedResult = {
  trendingFull: Track[];
  globalHits: Track[];
  dailyMixes: Collection[];
  featuredArtists: ArtistSummary[];
};

export async function fetchHomeFeed(): Promise<HomeFeedResult> {
  const [audiusRes, hitsRes, chillRes, energyRes] = await Promise.allSettled([
    fetchAudiusTrending(undefined, 18),
    searchItunesTracks('top hits 2026', 18),
    fetchAudiusTrending('Lo-Fi', 12),
    fetchAudiusTrending('Electronic', 12),
  ]);

  const trendingFull = audiusRes.status === 'fulfilled' ? audiusRes.value : [];
  const globalHits = hitsRes.status === 'fulfilled' ? hitsRes.value : [];
  const chillTracks = chillRes.status === 'fulfilled' ? chillRes.value : [];
  const energyTracks = energyRes.status === 'fulfilled' ? energyRes.value : [];

  const dailyMixes: Collection[] = [
    {
      id: 'mix-trending-full',
      title: 'Full-Length Trending',
      subtitle: 'Uninterrupted streams on Audius',
      description: 'Top full-length independent tracks trending this week.',
      artwork: trendingFull[0]?.artwork,
      gradientColors: ['#38BDF8', '#1E3A8A'],
      kind: 'mix',
      tracks: trendingFull,
    },
    {
      id: 'mix-global-charts',
      title: 'Global Chart Hits',
      subtitle: 'Worldwide top 30s previews & radio',
      description: 'Biggest global chart-toppers and viral hits.',
      artwork: globalHits[0]?.artwork,
      gradientColors: ['#2563EB', '#0F172A'],
      kind: 'mix',
      tracks: globalHits,
    },
    {
      id: 'mix-late-night',
      title: 'Late Night Clouds',
      subtitle: 'Lo-Fi, ambient & midnight focus',
      description: 'Smooth full-length lo-fi beats for deep focus or wind-down.',
      artwork: chillTracks[0]?.artwork || trendingFull[1]?.artwork,
      gradientColors: ['#0EA5E9', '#082F49'],
      kind: 'mix',
      tracks: chillTracks.length > 0 ? chillTracks : trendingFull.slice(4, 12),
    },
    {
      id: 'mix-high-energy',
      title: 'Electric Sky Mix',
      subtitle: 'Electronic, bass & workout fuel',
      description: 'Pulse-raising electronic rhythms to keep your momentum high.',
      artwork: energyTracks[0]?.artwork || globalHits[1]?.artwork,
      gradientColors: ['#6366F1', '#1E1B4B'],
      kind: 'mix',
      tracks: energyTracks.length > 0 ? energyTracks : globalHits.slice(4, 12),
    },
  ];

  const featuredArtists = buildArtistList([...globalHits, ...trendingFull]).slice(0, 12);

  return {
    trendingFull,
    globalHits,
    dailyMixes,
    featuredArtists,
  };
}

export type SearchAllResult = {
  topResult:
    | { kind: 'track'; track: Track }
    | { kind: 'artist'; artist: ArtistSummary }
    | null;
  audiusTracks: Track[];
  itunesTracks: Track[];
  albums: Collection[];
  artists: ArtistSummary[];
};

export async function searchAllMusic(query: string): Promise<SearchAllResult> {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      topResult: null,
      audiusTracks: [],
      itunesTracks: [],
      albums: [],
      artists: [],
    };
  }

  const [audiusRes, itunesRes, albumsRes] = await Promise.allSettled([
    searchAudiusTracks(trimmed, 15),
    searchItunesTracks(trimmed, 20),
    searchItunesAlbums(trimmed, 10),
  ]);

  const audiusTracks = audiusRes.status === 'fulfilled' ? audiusRes.value : [];
  const itunesTracks = itunesRes.status === 'fulfilled' ? itunesRes.value : [];
  const albums = albumsRes.status === 'fulfilled' ? albumsRes.value : [];
  const artists = buildArtistList([...itunesTracks, ...audiusTracks]).slice(0, 10);

  const lower = trimmed.toLowerCase();
  const exactArtist = artists.find((a) => a.name.toLowerCase() === lower);
  const topTrack = audiusTracks[0] ?? itunesTracks[0] ?? null;

  const topResult = exactArtist
    ? ({ kind: 'artist', artist: exactArtist } as const)
    : topTrack
      ? ({ kind: 'track', track: topTrack } as const)
      : artists[0]
        ? ({ kind: 'artist', artist: artists[0] } as const)
        : null;

  return {
    topResult,
    audiusTracks,
    itunesTracks,
    albums,
    artists,
  };
}

export async function fetchGenreCollection(genreId: string): Promise<Collection> {
  const cleanId = genreId.replace(/^genre-/, '');
  const matched = BROWSE_GENRES.find((g) => g.id === cleanId);
  const genre: {
    id: string;
    title: string;
    query: string;
    audiusGenre?: string;
    color: string;
    secondaryColor: string;
  } = matched ?? {
    id: cleanId,
    title: cleanId.toUpperCase(),
    query: cleanId,
    color: '#1DB954',
    secondaryColor: '#0B3B1E',
  };

  const [audiusRes, itunesRes] = await Promise.allSettled([
    genre.audiusGenre ? fetchAudiusTrending(genre.audiusGenre, 15) : searchAudiusTracks(genre.query, 12),
    searchItunesTracks(genre.query, 18),
  ]);

  const audiusTracks = audiusRes.status === 'fulfilled' ? audiusRes.value : [];
  const itunesTracks = itunesRes.status === 'fulfilled' ? itunesRes.value : [];
  const tracks = [...audiusTracks, ...itunesTracks];

  return {
    id: `genre-${genre.id}`,
    title: genre.title,
    subtitle: `${tracks.length} tracks • Full & Global Previews`,
    description: `Curated ${genre.title} essentials across Audius full tracks and global charts.`,
    artwork: tracks[0]?.artwork,
    gradientColors: [genre.color, genre.secondaryColor],
    kind: 'genre',
    tracks,
  };
}

export type ArtistProfileData = {
  name: string;
  artwork: string;
  genre?: string;
  topTracks: Track[];
  albums: Collection[];
};

export async function fetchArtistProfile(artistName: string): Promise<ArtistProfileData> {
  const decoded = decodeURIComponent(artistName).trim();
  const [itunesSongsRes, itunesAlbumsRes, audiusRes] = await Promise.allSettled([
    searchItunesTracks(decoded, 18),
    searchItunesAlbums(decoded, 10),
    searchAudiusTracks(decoded, 10),
  ]);

  const itunesSongs = itunesSongsRes.status === 'fulfilled' ? itunesSongsRes.value : [];
  const audiusSongs = audiusRes.status === 'fulfilled' ? audiusRes.value : [];
  const albums = itunesAlbumsRes.status === 'fulfilled' ? itunesAlbumsRes.value : [];

  const lower = decoded.toLowerCase();
  const matchingAudius = audiusSongs.filter(
    (t) => t.artist.toLowerCase().includes(lower) || lower.includes(t.artist.toLowerCase()),
  );
  const matchingItunes = itunesSongs.filter(
    (t) => t.artist.toLowerCase().includes(lower) || lower.includes(t.artist.toLowerCase()),
  );

  const topTracks = [
    ...(matchingAudius.length > 0 ? matchingAudius : []),
    ...(matchingItunes.length > 0 ? matchingItunes : itunesSongs),
  ].slice(0, 15);

  const artwork = topTracks[0]?.artwork || albums[0]?.artwork || '';
  const genre = topTracks[0]?.genre;

  return {
    name: decoded,
    artwork,
    genre,
    topTracks,
    albums,
  };
}

export async function fetchMoodTracks(moodId: string): Promise<Track[]> {
  const mood = MOOD_VIBES.find((m) => m.id === moodId) ?? MOOD_VIBES[0];
  const [audiusRes, itunesRes] = await Promise.allSettled([
    mood.audiusGenre
      ? fetchAudiusTrending(mood.audiusGenre, 12)
      : searchAudiusTracks(mood.query, 12),
    searchItunesTracks(mood.query, 12),
  ]);

  const audius = audiusRes.status === 'fulfilled' ? audiusRes.value : [];
  const itunes = itunesRes.status === 'fulfilled' ? itunesRes.value : [];
  return [...audius, ...itunes];
}
