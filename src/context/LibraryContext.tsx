import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';

import { getAccentColorForSeed, getGradientForSeed } from '@/constants/theme';
import { USER_PLAYLISTS } from '@/data/userPlaylists';
import type { ArtistSummary, Collection, ListeningStats, Track } from '@/types/music';

const STORAGE_KEYS = {
  liked: '@cloudberry/v3/liked',
  playlists: '@cloudberry/v4/playlists',
  legacyPlaylists: '@cloudberry/v3/playlists',
  deletedDefaults: '@cloudberry/v4/deletedDefaults',
  local: '@cloudberry/v3/local',
  recent: '@cloudberry/v3/recent',
  searches: '@cloudberry/v3/searches',
  artists: '@cloudberry/v3/artists',
  stats: '@cloudberry/v3/stats',
} as const;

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
  deletePlaylist: (playlistId: string) => void;
  renamePlaylist: (playlistId: string, title: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  localTracks: Track[];
  importLocalAudio: () => Promise<Track[]>;
  attachLocalAudioToTrack: (trackId: string) => Promise<string | null>;
  removeLocalTrack: (trackId: string) => void;
  recentlyPlayed: Track[];
  recordPlayedTrack: (track: Track) => void;
  recentSearches: string[];
  addRecentSearch: (query: string) => void;
  removeRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;
  followedArtists: ArtistSummary[];
  isFollowingArtist: (artistName: string) => boolean;
  toggleFollowArtist: (artist: ArtistSummary) => void;
  stats: ListeningStats;
  addListenedSeconds: (seconds: number) => void;
  registerCollection: (collection: Collection) => void;
  registerCollections: (collections: Collection[]) => void;
  getCachedCollection: (id: string) => Collection | undefined;
};

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [likedTracks, setLikedTracks] = useState<Track[]>([]);
  const [customPlaylists, setCustomPlaylists] = useState<Collection[]>([]);
  const [localTracks, setLocalTracks] = useState<Track[]>([]);
  const [recentlyPlayed, setRecentlyPlayed] = useState<Track[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [followedArtists, setFollowedArtists] = useState<ArtistSummary[]>([]);
  const [stats, setStats] = useState<ListeningStats>(DEFAULT_STATS);

  const collectionCacheRef = useRef<Map<string, Collection>>(new Map());
  const deletedDefaultsRef = useRef<string[]>([]);
  const statsSecondsDirtyRef = useRef(0);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const entries = await AsyncStorage.multiGet(Object.values(STORAGE_KEYS));
        if (!active) return;
        const map = new Map(entries);
        setLikedTracks(safeParseJson<Track[]>(map.get(STORAGE_KEYS.liked) ?? null, []));

        const deletedDefaults = safeParseJson<string[]>(
          map.get(STORAGE_KEYS.deletedDefaults) ?? null,
          [],
        );
        deletedDefaultsRef.current = deletedDefaults;
        const deletedSet = new Set(deletedDefaults);

        const rawV4 = map.get(STORAGE_KEYS.playlists) ?? null;
        const rawV3 = map.get(STORAGE_KEYS.legacyPlaylists) ?? null;
        const storedPlaylists = safeParseJson<Collection[] | null>(rawV4 ?? rawV3, null);

        const defaultMap = new Map(USER_PLAYLISTS.map((p) => [p.id, p]));
        let mergedPlaylists: Collection[];

        if (storedPlaylists !== null) {
          const seenIds = new Set<string>();
          mergedPlaylists = [];
          for (const item of storedPlaylists) {
            const fresh = defaultMap.get(item.id);
            if (fresh) {
              if (deletedSet.has(item.id)) continue;
              const hasCustomArt =
                typeof item.artwork === 'string' &&
                (item.artwork.startsWith('data:') ||
                  item.artwork.startsWith('file:') ||
                  item.artwork.startsWith('content:'));
              mergedPlaylists.push(
                hasCustomArt ? { ...fresh, artwork: item.artwork } : fresh,
              );
              seenIds.add(item.id);
            } else {
              mergedPlaylists.push(item);
              seenIds.add(item.id);
            }
          }
          for (const def of USER_PLAYLISTS) {
            if (!seenIds.has(def.id) && !deletedSet.has(def.id)) {
              mergedPlaylists.push(def);
            }
          }
        } else {
          mergedPlaylists = USER_PLAYLISTS.filter((p) => !deletedSet.has(p.id));
        }

        setCustomPlaylists(mergedPlaylists);
        persistJson(STORAGE_KEYS.playlists, mergedPlaylists);
        setLocalTracks(safeParseJson<Track[]>(map.get(STORAGE_KEYS.local) ?? null, []));
        setRecentlyPlayed(safeParseJson<Track[]>(map.get(STORAGE_KEYS.recent) ?? null, []));
        setRecentSearches(safeParseJson<string[]>(map.get(STORAGE_KEYS.searches) ?? null, []));
        setFollowedArtists(
          safeParseJson<ArtistSummary[]>(map.get(STORAGE_KEYS.artists) ?? null, []),
        );
        setStats(
          safeParseJson<ListeningStats>(map.get(STORAGE_KEYS.stats) ?? null, DEFAULT_STATS),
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

  const isLiked = useCallback(
    (trackId: string) => likedTracks.some((t) => t.id === trackId),
    [likedTracks],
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
      const gradient = accentColor
        ? ([accentColor, '#BCE2FF'] as [string, string])
        : getGradientForSeed(`${cleanTitle}-${Date.now()}`);

      const newPlaylist: Collection = {
        id: `playlist-${Date.now()}`,
        title: cleanTitle,
        subtitle: initialTrack ? '1 song • Custom Playlist' : '0 songs • Custom Playlist',
        artwork: artwork || initialTrack?.artwork,
        gradientColors: gradient,
        kind: 'playlist',
        tracks: initialTrack ? [initialTrack] : [],
        isCustom: true,
        createdAt: Date.now(),
      };

      setCustomPlaylists((prev) => {
        const next = [newPlaylist, ...prev];
        persistJson(STORAGE_KEYS.playlists, next);
        return next;
      });
      return newPlaylist;
    },
    [],
  );

  const updatePlaylistArtwork = useCallback((playlistId: string, artwork?: string) => {
    setCustomPlaylists((prev) => {
      const next = prev.map((p) => (p.id === playlistId ? { ...p, artwork } : p));
      persistJson(STORAGE_KEYS.playlists, next);
      return next;
    });
  }, []);

  const deletePlaylist = useCallback((playlistId: string) => {
    if (USER_PLAYLISTS.some((p) => p.id === playlistId)) {
      if (!deletedDefaultsRef.current.includes(playlistId)) {
        deletedDefaultsRef.current = [...deletedDefaultsRef.current, playlistId];
        persistJson(STORAGE_KEYS.deletedDefaults, deletedDefaultsRef.current);
      }
    }
    setCustomPlaylists((prev) => {
      const next = prev.filter((p) => p.id !== playlistId);
      persistJson(STORAGE_KEYS.playlists, next);
      return next;
    });
  }, []);

  const renamePlaylist = useCallback((playlistId: string, title: string) => {
    const clean = title.trim();
    if (!clean) return;
    setCustomPlaylists((prev) => {
      const next = prev.map((p) => (p.id === playlistId ? { ...p, title: clean } : p));
      persistJson(STORAGE_KEYS.playlists, next);
      return next;
    });
  }, []);

  const addTrackToPlaylist = useCallback((playlistId: string, track: Track) => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    setCustomPlaylists((prev) => {
      const next = prev.map((p) => {
        if (p.id !== playlistId) return p;
        if (p.tracks.some((t) => t.id === track.id)) return p;
        const tracks = [...p.tracks, track];
        return {
          ...p,
          tracks,
          artwork: p.artwork || track.artwork,
          subtitle: `${tracks.length} track${tracks.length === 1 ? '' : 's'} • Custom Playlist`,
        };
      });
      persistJson(STORAGE_KEYS.playlists, next);
      return next;
    });
  }, []);

  const removeTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setCustomPlaylists((prev) => {
      const next = prev.map((p) => {
        if (p.id !== playlistId) return p;
        const tracks = p.tracks.filter((t) => t.id !== trackId);
        return {
          ...p,
          tracks,
          artwork: p.artwork || tracks[0]?.artwork,
          subtitle: `${tracks.length} song${tracks.length === 1 ? '' : 's'} • Custom Playlist`,
        };
      });
      persistJson(STORAGE_KEYS.playlists, next);
      return next;
    });
  }, []);

  const importLocalAudio = useCallback(async (): Promise<Track[]> => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets || result.assets.length === 0) {
        return [];
      }

      const imported: Track[] = result.assets.map((asset, index) => {
        const cleanName = asset.name.replace(/\.[^/.]+$/, '');
        return {
          id: `local-${Date.now()}-${index}`,
          title: cleanName || 'Local Audio Track',
          artist: 'Local Device',
          album: 'Imported Audio',
          artwork: '',
          audioUrl: asset.uri,
          durationSec: 0,
          source: 'local',
          accentColor: getAccentColorForSeed(cleanName || asset.uri),
          genre: 'Local',
          isPreview: false,
        };
      });

      setLocalTracks((prev) => {
        const next = [...imported, ...prev];
        persistJson(STORAGE_KEYS.local, next);
        return next;
      });

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      return imported;
    } catch {
      return [];
    }
  }, []);

  const removeLocalTrack = useCallback((trackId: string) => {
    setLocalTracks((prev) => {
      const next = prev.filter((t) => t.id !== trackId);
      persistJson(STORAGE_KEYS.local, next);
      return next;
    });
  }, []);

  const attachLocalAudioToTrack = useCallback(async (trackId: string): Promise<string | null> => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets || result.assets.length === 0) {
        return null;
      }
      const uri = result.assets[0].uri;
      setCustomPlaylists((prev) => {
        const next = prev.map((playlist) => ({
          ...playlist,
          tracks: playlist.tracks.map((t) =>
            t.id === trackId
              ? {
                  ...t,
                  audioUrl: uri,
                  localAudioKey: undefined,
                  source: 'local' as const,
                }
              : t,
          ),
        }));
        persistJson(STORAGE_KEYS.playlists, next);
        return next;
      });
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      return uri;
    } catch {
      return null;
    }
  }, []);

  const recordPlayedTrack = useCallback((track: Track) => {
    setRecentlyPlayed((prev) => {
      const filtered = prev.filter((t) => t.id !== track.id);
      const next = [track, ...filtered].slice(0, 30);
      persistJson(STORAGE_KEYS.recent, next);
      return next;
    });

    setStats((prev) => {
      const nextArtistCounts = {
        ...prev.artistCounts,
        [track.artist]: (prev.artistCounts[track.artist] ?? 0) + 1,
      };
      const genreKey = track.genre || (track.source === 'local' ? 'Local' : 'Music');
      const nextGenreCounts = {
        ...prev.genreCounts,
        [genreKey]: (prev.genreCounts[genreKey] ?? 0) + 1,
      };
      const next: ListeningStats = {
        totalPlays: prev.totalPlays + 1,
        totalSeconds: prev.totalSeconds,
        artistCounts: nextArtistCounts,
        genreCounts: nextGenreCounts,
      };
      persistJson(STORAGE_KEYS.stats, next);
      return next;
    });
  }, []);

  const addListenedSeconds = useCallback((seconds: number) => {
    if (seconds <= 0) return;
    setStats((prev) => {
      const next = {
        ...prev,
        totalSeconds: prev.totalSeconds + seconds,
      };
      statsSecondsDirtyRef.current += seconds;
      if (statsSecondsDirtyRef.current >= 10) {
        statsSecondsDirtyRef.current = 0;
        persistJson(STORAGE_KEYS.stats, next);
      }
      return next;
    });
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

  const isFollowingArtist = useCallback(
    (artistName: string) =>
      followedArtists.some((a) => a.name.toLowerCase() === artistName.toLowerCase()),
    [followedArtists],
  );

  const toggleFollowArtist = useCallback((artist: ArtistSummary) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setFollowedArtists((prev) => {
      const exists = prev.some((a) => a.name.toLowerCase() === artist.name.toLowerCase());
      const next = exists
        ? prev.filter((a) => a.name.toLowerCase() !== artist.name.toLowerCase())
        : [artist, ...prev];
      persistJson(STORAGE_KEYS.artists, next);
      return next;
    });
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

  return (
    <LibraryContext.Provider
      value={{
        isHydrated,
        likedTracks,
        isLiked,
        toggleLike,
        customPlaylists,
        createPlaylist,
        updatePlaylistArtwork,
        deletePlaylist,
        renamePlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
        localTracks,
        importLocalAudio,
        attachLocalAudioToTrack,
        removeLocalTrack,
        recentlyPlayed,
        recordPlayedTrack,
        recentSearches,
        addRecentSearch,
        removeRecentSearch,
        clearRecentSearches,
        followedArtists,
        isFollowingArtist,
        toggleFollowArtist,
        stats,
        addListenedSeconds,
        registerCollection,
        registerCollections,
        getCachedCollection,
      }}>
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error('useLibrary must be used within a LibraryProvider');
  }
  return ctx;
}
