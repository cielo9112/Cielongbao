import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';

import { getGradientForSeed } from '@/constants/theme';
import { USER_PLAYLISTS } from '@/data/userPlaylists';
import type { Collection, ListeningStats, Track } from '@/types/music';
import { buildPlaylistTheme, normalizeHex } from '@/utils/playlistTheme';

const STORAGE_KEYS = {
  liked: '@cloudberry/v3/liked',
  userPlaylists: '@cloudberry/v5/userPlaylists',
  artworkOverrides: '@cloudberry/v5/artworkOverrides',
  colorOverrides: '@cloudberry/v5/colorOverrides',
  titleOverrides: '@cloudberry/v5/titleOverrides',
  defaultAddedTracks: '@cloudberry/v5/defaultAddedTracks',
  defaultRemovedTrackIds: '@cloudberry/v5/defaultRemovedTrackIds',
  deletedDefaults: '@cloudberry/v4/deletedDefaults',
  legacyV4Playlists: '@cloudberry/v4/playlists',
  legacyV3Playlists: '@cloudberry/v3/playlists',
  local: '@cloudberry/v3/local',
  recent: '@cloudberry/v3/recent',
  searches: '@cloudberry/v3/searches',
  stats: '@cloudberry/v3/stats',
} as const;

const DEFAULT_PLAYLIST_IDS = new Set(USER_PLAYLISTS.map((p) => p.id));

const DEFAULT_STATS: ListeningStats = {
  totalPlays: 0,
  totalSeconds: 0,
  artistCounts: {},
  genreCounts: {},
};

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function persistJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors silently
  }
}

type LibraryActivityContextValue = {
  recordPlayedTrack: (track: Track) => void;
  addListenedSeconds: (seconds: number) => void;
};

type LikedTracksContextValue = {
  isLiked: (trackId: string) => boolean;
  toggleLike: (track: Track) => void;
};

type LibraryContextValue = {
  isHydrated: boolean;
  likedTracks: Track[];
  isLiked: (trackId: string) => boolean;
  toggleLike: (track: Track) => void;
  customPlaylists: Collection[];
  createPlaylist: (
    title: string,
    accentColor?: string,
    initialTrack?: Track,
    artwork?: string,
  ) => Collection;
  updatePlaylistArtwork: (playlistId: string, artwork?: string) => void;
  updatePlaylistColor: (playlistId: string, color?: string) => void;
  deletePlaylist: (playlistId: string) => void;
  renamePlaylist: (playlistId: string, title: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  localTracks: Track[];
  recentSearches: string[];
  addRecentSearch: (query: string) => void;
  removeRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;
  recordPlayedTrack: (track: Track) => void;
  addListenedSeconds: (seconds: number) => void;
  registerCollection: (collection: Collection) => void;
  registerCollections: (collections: Collection[]) => void;
  getCachedCollection: (id: string) => Collection | undefined;
};

const LibraryContext = createContext<LibraryContextValue | null>(null);
const LibraryActivityContext = createContext<LibraryActivityContextValue | null>(null);
const LikedTracksContext = createContext<LikedTracksContextValue | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [likedTracks, setLikedTracks] = useState<Track[]>([]);
  const [userPlaylists, setUserPlaylists] = useState<Collection[]>([]);
  const [deletedDefaults, setDeletedDefaults] = useState<string[]>([]);
  const [artworkOverrides, setArtworkOverrides] = useState<Record<string, string>>({});
  const [colorOverrides, setColorOverrides] = useState<Record<string, string>>({});
  const [defaultTitleOverrides, setDefaultTitleOverrides] = useState<Record<string, string>>({});
  const [defaultAddedTracks, setDefaultAddedTracks] = useState<Record<string, Track[]>>({});
  const [defaultRemovedTrackIds, setDefaultRemovedTrackIds] = useState<Record<string, string[]>>({});
  const [localTracks, setLocalTracks] = useState<Track[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  const collectionCacheRef = useRef<Map<string, Collection>>(new Map());
  const defaultRemovedRef = useRef<Record<string, string[]>>({});
  const recentlyPlayedRef = useRef<Track[]>([]);
  const statsRef = useRef<ListeningStats>(DEFAULT_STATS);
  const statsSecondsDirtyRef = useRef(0);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const entries = await AsyncStorage.multiGet(Object.values(STORAGE_KEYS));
        if (!active) return;
        const map = new Map(entries);

        setLikedTracks(safeParseJson<Track[]>(map.get(STORAGE_KEYS.liked) ?? null, []));
        setDeletedDefaults(
          safeParseJson<string[]>(map.get(STORAGE_KEYS.deletedDefaults) ?? null, []),
        );
        setColorOverrides(
          safeParseJson<Record<string, string>>(
            map.get(STORAGE_KEYS.colorOverrides) ?? null,
            {},
          ),
        );
        setDefaultTitleOverrides(
          safeParseJson<Record<string, string>>(
            map.get(STORAGE_KEYS.titleOverrides) ?? null,
            {},
          ),
        );

        const hydratedAdded = safeParseJson<Record<string, Track[]>>(
          map.get(STORAGE_KEYS.defaultAddedTracks) ?? null,
          {},
        );
        const hydratedRemoved = safeParseJson<Record<string, string[]>>(
          map.get(STORAGE_KEYS.defaultRemovedTrackIds) ?? null,
          {},
        );
        defaultRemovedRef.current = hydratedRemoved;
        setDefaultAddedTracks(hydratedAdded);
        setDefaultRemovedTrackIds(hydratedRemoved);

        const rawV5User = map.get(STORAGE_KEYS.userPlaylists) ?? null;
        const storedArtwork = safeParseJson<Record<string, string>>(
          map.get(STORAGE_KEYS.artworkOverrides) ?? null,
          {},
        );

        if (rawV5User !== null) {
          setUserPlaylists(safeParseJson<Collection[]>(rawV5User, []));
          setArtworkOverrides(storedArtwork);
        } else {
          // One-time lightweight migration from v4/v3 full-array storage
          const legacyRaw =
            map.get(STORAGE_KEYS.legacyV4Playlists) ??
            map.get(STORAGE_KEYS.legacyV3Playlists) ??
            null;
          const legacyAll = safeParseJson<Collection[]>(legacyRaw, []);
          const customOnly: Collection[] = [];
          const migratedArt: Record<string, string> = { ...storedArtwork };

          for (const item of legacyAll) {
            if (DEFAULT_PLAYLIST_IDS.has(item.id)) {
              if (
                typeof item.artwork === 'string' &&
                (item.artwork.startsWith('data:') ||
                  item.artwork.startsWith('file:') ||
                  item.artwork.startsWith('content:'))
              ) {
                migratedArt[item.id] = item.artwork;
              }
            } else {
              customOnly.push(item);
            }
          }

          setUserPlaylists(customOnly);
          setArtworkOverrides(migratedArt);
          persistJson(STORAGE_KEYS.userPlaylists, customOnly);
          persistJson(STORAGE_KEYS.artworkOverrides, migratedArt);
        }

        setLocalTracks(safeParseJson<Track[]>(map.get(STORAGE_KEYS.local) ?? null, []));
        setRecentSearches(safeParseJson<string[]>(map.get(STORAGE_KEYS.searches) ?? null, []));

        recentlyPlayedRef.current = safeParseJson<Track[]>(
          map.get(STORAGE_KEYS.recent) ?? null,
          [],
        );
        statsRef.current = safeParseJson<ListeningStats>(
          map.get(STORAGE_KEYS.stats) ?? null,
          DEFAULT_STATS,
        );
      } finally {
        if (active) setIsHydrated(true);
      }
    }
    hydrate();
    return () => {
      active = false;
    };
  }, []);

  const customPlaylists = useMemo<Collection[]>(() => {
    const deletedSet = new Set(deletedDefaults);

    const defaults = USER_PLAYLISTS.filter((p) => !deletedSet.has(p.id)).map((p) => {
      const art = artworkOverrides[p.id] ?? p.artwork;
      const title = defaultTitleOverrides[p.id] ?? p.title;
      const themeColor = colorOverrides[p.id];
      const added = defaultAddedTracks[p.id] ?? [];
      const removed = defaultRemovedTrackIds[p.id];
      const removedSet = removed ? new Set(removed) : null;

      let tracks = p.tracks;
      if (removedSet || added.length > 0) {
        const filtered = removedSet ? tracks.filter((t) => !removedSet.has(t.id)) : tracks;
        tracks = added.length > 0 ? [...filtered, ...added] : filtered;
      }

      if (
        art === p.artwork &&
        title === p.title &&
        themeColor === undefined &&
        tracks === p.tracks
      ) {
        return p;
      }

      const gradientColors = themeColor
        ? buildPlaylistTheme(themeColor).fallbackGradient
        : p.gradientColors;

      return {
        ...p,
        title,
        subtitle: `${tracks.length} song${tracks.length === 1 ? '' : 's'}`,
        artwork: art,
        themeColor,
        gradientColors,
        tracks,
      };
    });

    const mappedUser = userPlaylists.map((p) => {
      const tracks = p.tracks;
      const expectedSub = `${tracks.length} song${tracks.length === 1 ? '' : 's'} • Created by me`;
      if (p.subtitle === expectedSub) {
        return p;
      }
      return {
        ...p,
        subtitle: expectedSub,
        tracks,
      };
    });

    return [...mappedUser, ...defaults];
  }, [
    artworkOverrides,
    colorOverrides,
    defaultAddedTracks,
    defaultRemovedTrackIds,
    defaultTitleOverrides,
    deletedDefaults,
    userPlaylists,
  ]);

  const likedIdSet = useMemo(
    () => new Set(likedTracks.map((t) => t.id)),
    [likedTracks],
  );

  const isLiked = useCallback(
    (trackId: string) => likedIdSet.has(trackId),
    [likedIdSet],
  );

  const toggleLike = useCallback((track: Track) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setLikedTracks((prev) => {
      const exists = prev.some((t) => t.id === track.id);
      const next = exists ? prev.filter((t) => t.id !== track.id) : [track, ...prev];
      persistJson(STORAGE_KEYS.liked, next);
      return next;
    });
  }, []);

  const createPlaylist = useCallback(
    (title: string, accentColor?: string, initialTrack?: Track, artwork?: string): Collection => {
      const cleanTitle = title.trim() || 'My Playlist';
      const normalized = accentColor ? normalizeHex(accentColor) : null;
      const gradient = normalized
        ? buildPlaylistTheme(normalized).fallbackGradient
        : getGradientForSeed(`${cleanTitle}-${Date.now()}`);

      const newPlaylist: Collection = {
        id: `playlist-${Date.now()}`,
        title: cleanTitle,
        subtitle: initialTrack ? '1 song • Created by me' : '0 songs • Created by me',
        artwork: artwork || initialTrack?.artwork,
        themeColor: normalized ?? undefined,
        gradientColors: gradient,
        kind: 'playlist',
        tracks: initialTrack ? [initialTrack] : [],
        isCustom: true,
        createdAt: Date.now(),
      };

      setUserPlaylists((prev) => {
        const next = [newPlaylist, ...prev];
        persistJson(STORAGE_KEYS.userPlaylists, next);
        return next;
      });
      return newPlaylist;
    },
    [],
  );

  const updatePlaylistArtwork = useCallback((playlistId: string, artwork?: string) => {
    if (DEFAULT_PLAYLIST_IDS.has(playlistId)) {
      setArtworkOverrides((prev) => {
        const next = { ...prev };
        if (artwork) {
          next[playlistId] = artwork;
        } else {
          delete next[playlistId];
        }
        persistJson(STORAGE_KEYS.artworkOverrides, next);
        return next;
      });
      return;
    }

    setUserPlaylists((prev) => {
      const next = prev.map((p) => (p.id === playlistId ? { ...p, artwork } : p));
      persistJson(STORAGE_KEYS.userPlaylists, next);
      return next;
    });
  }, []);

  const updatePlaylistColor = useCallback((playlistId: string, color?: string) => {
    const normalized = color ? normalizeHex(color) : null;
    if (DEFAULT_PLAYLIST_IDS.has(playlistId)) {
      setColorOverrides((prev) => {
        const next = { ...prev };
        if (normalized) {
          next[playlistId] = normalized;
        } else {
          delete next[playlistId];
        }
        persistJson(STORAGE_KEYS.colorOverrides, next);
        return next;
      });
      return;
    }

    setUserPlaylists((prev) => {
      const next = prev.map((p) => {
        if (p.id !== playlistId) return p;
        return {
          ...p,
          themeColor: normalized ?? undefined,
          gradientColors: normalized
            ? buildPlaylistTheme(normalized).fallbackGradient
            : getGradientForSeed(p.title),
        };
      });
      persistJson(STORAGE_KEYS.userPlaylists, next);
      return next;
    });
  }, []);

  const deletePlaylist = useCallback((playlistId: string) => {
    if (DEFAULT_PLAYLIST_IDS.has(playlistId)) {
      setDeletedDefaults((prev) => {
        if (prev.includes(playlistId)) return prev;
        const next = [...prev, playlistId];
        persistJson(STORAGE_KEYS.deletedDefaults, next);
        return next;
      });
      return;
    }

    setUserPlaylists((prev) => {
      const next = prev.filter((p) => p.id !== playlistId);
      persistJson(STORAGE_KEYS.userPlaylists, next);
      return next;
    });
  }, []);

  const renamePlaylist = useCallback((playlistId: string, title: string) => {
    const clean = title.trim();
    if (!clean) return;
    if (DEFAULT_PLAYLIST_IDS.has(playlistId)) {
      setDefaultTitleOverrides((prev) => {
        const next = { ...prev, [playlistId]: clean };
        persistJson(STORAGE_KEYS.titleOverrides, next);
        return next;
      });
      return;
    }
    setUserPlaylists((prev) => {
      const next = prev.map((p) => (p.id === playlistId ? { ...p, title: clean } : p));
      persistJson(STORAGE_KEYS.userPlaylists, next);
      return next;
    });
  }, []);

  const addTrackToPlaylist = useCallback((playlistId: string, track: Track) => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    if (DEFAULT_PLAYLIST_IDS.has(playlistId)) {
      const currentlyRemoved = defaultRemovedRef.current[playlistId] ?? [];
      if (currentlyRemoved.includes(track.id)) {
        setDefaultRemovedTrackIds((prev) => {
          const prevList = prev[playlistId] ?? [];
          if (!prevList.includes(track.id)) return prev;
          const remaining = prevList.filter((id) => id !== track.id);
          const next = { ...prev };
          if (remaining.length > 0) {
            next[playlistId] = remaining;
          } else {
            delete next[playlistId];
          }
          defaultRemovedRef.current = next;
          persistJson(STORAGE_KEYS.defaultRemovedTrackIds, next);
          return next;
        });
        return;
      }

      setDefaultAddedTracks((prev) => {
        const existing = prev[playlistId] ?? [];
        const base = USER_PLAYLISTS.find((p) => p.id === playlistId)?.tracks ?? [];
        if (base.some((t) => t.id === track.id) || existing.some((t) => t.id === track.id)) {
          return prev;
        }
        const next = { ...prev, [playlistId]: [...existing, track] };
        persistJson(STORAGE_KEYS.defaultAddedTracks, next);
        return next;
      });
      return;
    }

    setUserPlaylists((prev) => {
      const next = prev.map((p) => {
        if (p.id !== playlistId) return p;
        if (p.tracks.some((t) => t.id === track.id)) return p;
        const tracks = [...p.tracks, track];
        return {
          ...p,
          tracks,
          artwork: p.artwork || track.artwork,
          subtitle: `${tracks.length} song${tracks.length === 1 ? '' : 's'} • Created by me`,
        };
      });
      persistJson(STORAGE_KEYS.userPlaylists, next);
      return next;
    });
  }, []);

  const removeTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    if (DEFAULT_PLAYLIST_IDS.has(playlistId)) {
      setDefaultAddedTracks((prev) => {
        const existing = prev[playlistId];
        if (!existing) return prev;
        const filtered = existing.filter((t) => t.id !== trackId);
        const next = { ...prev };
        if (filtered.length > 0) {
          next[playlistId] = filtered;
        } else {
          delete next[playlistId];
        }
        persistJson(STORAGE_KEYS.defaultAddedTracks, next);
        return next;
      });
      setDefaultRemovedTrackIds((prev) => {
        const existing = prev[playlistId] ?? [];
        if (existing.includes(trackId)) return prev;
        const next = { ...prev, [playlistId]: [...existing, trackId] };
        defaultRemovedRef.current = next;
        persistJson(STORAGE_KEYS.defaultRemovedTrackIds, next);
        return next;
      });
      return;
    }

    setUserPlaylists((prev) => {
      const next = prev.map((p) => {
        if (p.id !== playlistId) return p;
        const tracks = p.tracks.filter((t) => t.id !== trackId);
        return {
          ...p,
          tracks,
          artwork: p.artwork || tracks[0]?.artwork,
          subtitle: `${tracks.length} song${tracks.length === 1 ? '' : 's'} • Created by me`,
        };
      });
      persistJson(STORAGE_KEYS.userPlaylists, next);
      return next;
    });
  }, []);

  // Zero-state-update activity tracking: never triggers tree re-renders during playback!
  const recordPlayedTrack = useCallback((track: Track) => {
    const filtered = recentlyPlayedRef.current.filter((t) => t.id !== track.id);
    const nextRecent = [track, ...filtered].slice(0, 30);
    recentlyPlayedRef.current = nextRecent;
    persistJson(STORAGE_KEYS.recent, nextRecent);

    const prevStats = statsRef.current;
    const genreKey = track.genre || (track.source === 'local' ? 'Local' : 'Music');
    const nextStats: ListeningStats = {
      totalPlays: prevStats.totalPlays + 1,
      totalSeconds: prevStats.totalSeconds,
      artistCounts: {
        ...prevStats.artistCounts,
        [track.artist]: (prevStats.artistCounts[track.artist] ?? 0) + 1,
      },
      genreCounts: {
        ...prevStats.genreCounts,
        [genreKey]: (prevStats.genreCounts[genreKey] ?? 0) + 1,
      },
    };
    statsRef.current = nextStats;
    persistJson(STORAGE_KEYS.stats, nextStats);
  }, []);

  const addListenedSeconds = useCallback((seconds: number) => {
    if (seconds <= 0) return;
    statsRef.current = {
      ...statsRef.current,
      totalSeconds: statsRef.current.totalSeconds + seconds,
    };
    statsSecondsDirtyRef.current += seconds;
    if (statsSecondsDirtyRef.current >= 15) {
      statsSecondsDirtyRef.current = 0;
      persistJson(STORAGE_KEYS.stats, statsRef.current);
    }
  }, []);

  const addRecentSearch = useCallback((query: string) => {
    const clean = query.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const filtered = prev.filter((q) => q.toLowerCase() !== clean.toLowerCase());
      const next = [clean, ...filtered].slice(0, 10);
      persistJson(STORAGE_KEYS.searches, next);
      return next;
    });
  }, []);

  const removeRecentSearch = useCallback((query: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((q) => q !== query);
      persistJson(STORAGE_KEYS.searches, next);
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    persistJson(STORAGE_KEYS.searches, []);
  }, []);

  const registerCollection = useCallback((collection: Collection) => {
    collectionCacheRef.current.set(collection.id, collection);
  }, []);

  const registerCollections = useCallback((collections: Collection[]) => {
    for (const c of collections) {
      collectionCacheRef.current.set(c.id, c);
    }
  }, []);

  const getCachedCollection = useCallback(
    (id: string) => collectionCacheRef.current.get(id),
    [],
  );

  const activityValue = useMemo<LibraryActivityContextValue>(
    () => ({
      recordPlayedTrack,
      addListenedSeconds,
    }),
    [addListenedSeconds, recordPlayedTrack],
  );

  const likedValue = useMemo<LikedTracksContextValue>(
    () => ({
      isLiked,
      toggleLike,
    }),
    [isLiked, toggleLike],
  );

  const value = useMemo<LibraryContextValue>(
    () => ({
      isHydrated,
      likedTracks,
      isLiked,
      toggleLike,
      customPlaylists,
      createPlaylist,
      updatePlaylistArtwork,
      updatePlaylistColor,
      deletePlaylist,
      renamePlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      localTracks,
      recentSearches,
      addRecentSearch,
      removeRecentSearch,
      clearRecentSearches,
      recordPlayedTrack,
      addListenedSeconds,
      registerCollection,
      registerCollections,
      getCachedCollection,
    }),
    [
      addListenedSeconds,
      addRecentSearch,
      addTrackToPlaylist,
      clearRecentSearches,
      createPlaylist,
      customPlaylists,
      deletePlaylist,
      getCachedCollection,
      isHydrated,
      isLiked,
      likedTracks,
      localTracks,
      recentSearches,
      recordPlayedTrack,
      registerCollection,
      registerCollections,
      removeRecentSearch,
      removeTrackFromPlaylist,
      renamePlaylist,
      toggleLike,
      updatePlaylistArtwork,
      updatePlaylistColor,
    ],
  );

  return (
    <LibraryActivityContext.Provider value={activityValue}>
      <LikedTracksContext.Provider value={likedValue}>
        <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
      </LikedTracksContext.Provider>
    </LibraryActivityContext.Provider>
  );
}

export function useLibraryActivity(): LibraryActivityContextValue {
  const ctx = useContext(LibraryActivityContext);
  if (!ctx) {
    throw new Error('useLibraryActivity must be used within a LibraryProvider');
  }
  return ctx;
}

export function useLikedTracks(): LikedTracksContextValue {
  const ctx = useContext(LikedTracksContext);
  if (!ctx) {
    throw new Error('useLikedTracks must be used within a LibraryProvider');
  }
  return ctx;
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error('useLibrary must be used within a LibraryProvider');
  }
  return ctx;
}
