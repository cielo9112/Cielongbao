import { Asset } from 'expo-asset';
import {
  setAudioModeAsync,
  setIsAudioActiveAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  type AudioSource,
} from 'expo-audio';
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

import { EQ_PRESETS, formatTime } from '@/constants/theme';
import { useLibraryActivity } from '@/context/LibraryContext';
import type {
  AbLoopState,
  EqPresetId,
  PlaybackSpeed,
  RepeatMode,
  Track,
} from '@/types/music';
import { preloadTrackAudio, resolveTrackAudioSource } from '@/utils/audioPreload';

type SleepTimerOption = number | 'endOfTrack' | null;

function buildShuffledList(list: Track[]): Track[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function pickNextRandomIndex(length: number, currentIdx: number): number {
  let candidate = Math.floor(Math.random() * length);
  if (candidate === currentIdx) {
    candidate = (currentIdx + 1) % length;
  }
  return candidate;
}

export type PlayerStateValue = {
  currentTrack: Track | null;
  currentTrackId: string | null;
  queue: Track[];
  currentIndex: number;
  sourceLabel: string;
  isPlaying: boolean;
  isBuffering: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  playbackRate: PlaybackSpeed;
  abLoop: AbLoopState;
  sleepTimerEndsAt: number | null;
  sleepAtEndOfTrack: boolean;
  eqPreset: EqPresetId;
  eqBands: [number, number, number, number, number];
};

export type PlayerProgressValue = {
  currentTime: number;
  duration: number;
};

export type PlayerUIValue = {
  toastMessage: string | null;
  isPlayerExpanded: boolean;
  isQueueOpen: boolean;
  isStudioOpen: boolean;
  trackMenuTrack: Track | null;
  addToPlaylistTrack: Track | null;
};

export type PlayerActionsValue = {
  playTrack: (track: Track, list?: Track[], sourceLabel?: string) => void;
  playShuffledList: (list: Track[], sourceLabel?: string) => void;
  togglePlayPause: () => void;
  playNext: (manual?: boolean) => void;
  playPrevious: () => void;
  seekTo: (seconds: number) => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  playNextInQueue: (track: Track) => void;
  addToQueue: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  moveQueueItem: (fromIndex: number, toIndex: number) => void;
  clearUpcomingQueue: () => void;
  setPlaybackRate: (rate: PlaybackSpeed) => void;
  setLoopPointA: () => void;
  setLoopPointB: () => void;
  clearAbLoop: () => void;
  setSleepTimer: (option: SleepTimerOption) => void;
  setEqPreset: (presetId: EqPresetId) => void;
  setEqBand: (bandIndex: number, dbValue: number) => void;
  showToast: (message: string) => void;
  openPlayer: () => void;
  closePlayer: () => void;
  openQueue: () => void;
  closeQueue: () => void;
  openStudio: () => void;
  closeStudio: () => void;
  openTrackMenu: (track: Track) => void;
  closeTrackMenu: () => void;
  openAddToPlaylist: (track: Track) => void;
  closeAddToPlaylist: () => void;
};

export type PlayerContextValue = PlayerStateValue &
  PlayerProgressValue &
  PlayerUIValue &
  PlayerActionsValue;

const PlayerStateContext = createContext<PlayerStateValue | null>(null);
const PlayerProgressContext = createContext<PlayerProgressValue | null>(null);
const PlayerUIContext = createContext<PlayerUIValue | null>(null);
const PlayerActionsContext = createContext<PlayerActionsValue | null>(null);

const NOOP = () => {};

const SSR_STATE: PlayerStateValue = {
  currentTrack: null,
  currentTrackId: null,
  queue: [],
  currentIndex: -1,
  sourceLabel: 'Cloudberry',
  isPlaying: false,
  isBuffering: false,
  shuffle: false,
  repeatMode: 'off',
  playbackRate: 1,
  abLoop: { a: null, b: null },
  sleepTimerEndsAt: null,
  sleepAtEndOfTrack: false,
  eqPreset: 'flat',
  eqBands: [0, 0, 0, 0, 0],
};

const SSR_PROGRESS: PlayerProgressValue = {
  currentTime: 0,
  duration: 0,
};

const SSR_UI: PlayerUIValue = {
  toastMessage: null,
  isPlayerExpanded: false,
  isQueueOpen: false,
  isStudioOpen: false,
  trackMenuTrack: null,
  addToPlaylistTrack: null,
};

const SSR_ACTIONS: PlayerActionsValue = {
  playTrack: NOOP,
  playShuffledList: NOOP,
  togglePlayPause: NOOP,
  playNext: NOOP,
  playPrevious: NOOP,
  seekTo: NOOP,
  toggleShuffle: NOOP,
  cycleRepeatMode: NOOP,
  playNextInQueue: NOOP,
  addToQueue: NOOP,
  removeFromQueue: NOOP,
  moveQueueItem: NOOP,
  clearUpcomingQueue: NOOP,
  setPlaybackRate: NOOP,
  setLoopPointA: NOOP,
  setLoopPointB: NOOP,
  clearAbLoop: NOOP,
  setSleepTimer: NOOP,
  setEqPreset: NOOP,
  setEqBand: NOOP,
  showToast: NOOP,
  openPlayer: NOOP,
  closePlayer: NOOP,
  openQueue: NOOP,
  closeQueue: NOOP,
  openStudio: NOOP,
  closeStudio: NOOP,
  openTrackMenu: NOOP,
  closeTrackMenu: NOOP,
  openAddToPlaylist: NOOP,
  closeAddToPlaylist: NOOP,
};

function AudioEnabledPlayerProvider({ children }: { children: ReactNode }) {
  const { recordPlayedTrack, addListenedSeconds } = useLibraryActivity();

  const player = useAudioPlayer(null, {
    updateInterval: 250,
    keepAudioSessionActive: true,
  });
  const status = useAudioPlayerStatus(player);

  const [queue, setQueue] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [sourceLabel, setSourceLabel] = useState('Cloudberry');
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [playbackRate, setPlaybackRateState] = useState<PlaybackSpeed>(1);
  const [abLoop, setAbLoop] = useState<AbLoopState>({ a: null, b: null });
  const [sleepTimerEndsAt, setSleepTimerEndsAt] = useState<number | null>(null);
  const [sleepAtEndOfTrack, setSleepAtEndOfTrack] = useState(false);
  const [eqPreset, setEqPresetState] = useState<EqPresetId>('flat');
  const [eqBands, setEqBands] = useState<[number, number, number, number, number]>([
    0, 0, 0, 0, 0,
  ]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [isPlayerExpanded, setIsPlayerExpanded] = useState(false);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isStudioOpen, setIsStudioOpen] = useState(false);
  const [trackMenuTrack, setTrackMenuTrack] = useState<Track | null>(null);
  const [addToPlaylistTrack, setAddToPlaylistTrack] = useState<Track | null>(null);
  const [localPlaying, setLocalPlaying] = useState(false);

  const queueRef = useRef<Track[]>([]);
  const currentIndexRef = useRef(-1);
  const shuffleRef = useRef(false);
  const repeatModeRef = useRef<RepeatMode>('off');
  const playbackRateRef = useRef<PlaybackSpeed>(1);
  const abLoopRef = useRef<AbLoopState>({ a: null, b: null });
  const sleepAtEndRef = useRef(false);
  const didFinishHandledRef = useRef(false);
  const lastLoopSeekAtRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nativePlayingRef = useRef(false);
  const wantPlayingRef = useRef(false);
  const lastPlayIntentAtRef = useRef(0);
  const currentSourceRef = useRef<AudioSource | null>(null);
  const didAssetFallbackRef = useRef(false);
  const currentTimeRef = useRef(0);
  const durationRef = useRef(0);

  const currentTrack =
    currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;
  const currentTrackId = currentTrack?.id ?? null;

  const effectiveCurrentTime = status.currentTime;
  const effectiveIsPlaying = Platform.OS === 'web' ? status.playing : localPlaying;
  const effectiveDuration =
    status.duration > 0 ? status.duration : currentTrack?.durationSec ?? 0;

  useEffect(() => {
    currentTimeRef.current = effectiveCurrentTime;
    durationRef.current = effectiveDuration;
    nativePlayingRef.current = effectiveIsPlaying;
  }, [effectiveCurrentTime, effectiveDuration, effectiveIsPlaying]);

  useEffect(() => {
    if (Platform.OS === 'web' || status.didJustFinish) return;
    if (status.playing && wantPlayingRef.current && !localPlaying) {
      nativePlayingRef.current = true;
      setLocalPlaying(true);
      return;
    }
    if (
      Date.now() - lastPlayIntentAtRef.current > 700 &&
      status.playing !== nativePlayingRef.current
    ) {
      wantPlayingRef.current = status.playing;
      nativePlayingRef.current = status.playing;
      setLocalPlaying(status.playing);
    }
  }, [localPlaying, status.didJustFinish, status.playing]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2300);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    shuffleRef.current = shuffle;
  }, [shuffle]);

  useEffect(() => {
    repeatModeRef.current = repeatMode;
  }, [repeatMode]);

  useEffect(() => {
    playbackRateRef.current = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    sleepAtEndRef.current = sleepAtEndOfTrack;
  }, [sleepAtEndOfTrack]);

  useEffect(() => {
    async function init() {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: true,
          interruptionMode: 'doNotMix',
          allowsRecording: false,
        });
        if (Platform.OS !== 'web') {
          await setIsAudioActiveAsync(true);
        }
      } catch {
        // Ignore on web
      }
    }
    init();
  }, []);

  const loadAndPlayAt = useCallback(
    (nextQueue: Track[], index: number) => {
      const target = nextQueue[index];
      if (!target) return;

      didFinishHandledRef.current = false;
      abLoopRef.current = { a: null, b: null };
      setAbLoop({ a: null, b: null });

      const playableSource = resolveTrackAudioSource(target);
      wantPlayingRef.current = true;
      nativePlayingRef.current = true;
      lastPlayIntentAtRef.current = Date.now();
      setLocalPlaying(true);
      didAssetFallbackRef.current = false;
      currentSourceRef.current = playableSource;

      if (playableSource) {
        try {
          player.replace(playableSource);
          if (playbackRateRef.current !== 1) {
            player.setPlaybackRate(playbackRateRef.current, 'high');
          }
          if (Platform.OS !== 'web' || !player.playing) {
            player.play();
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Unable to play audio';
          showToast(`Audio error: ${message}`);
        }

        if (Platform.OS !== 'web') {
          try {
            player.setActiveForLockScreen(
              true,
              {
                title: target.title,
                artist: target.artist,
                albumTitle: target.album,
                artworkUrl: target.artwork || undefined,
              },
              {
                showNextTrack: nextQueue.length > 1,
                showPreviousTrack: true,
                showSeekForward: false,
                showSeekBackward: false,
              },
            );
          } catch {
            // Ignore lock-screen metadata failures so audio playback still proceeds
          }
        }
      }

      if (nextQueue.length > 1) {
        const nextIdx = (index + 1) % nextQueue.length;
        const prevIdx = index - 1 < 0 ? nextQueue.length - 1 : index - 1;
        preloadTrackAudio(nextQueue[nextIdx]);
        if (prevIdx !== nextIdx) {
          preloadTrackAudio(nextQueue[prevIdx]);
        }
      }

      recordPlayedTrack(target);
    },
    [player, recordPlayedTrack, showToast],
  );

  const playTrack = useCallback(
    (track: Track, list?: Track[], nextSourceLabel?: string) => {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }

      const targetList = list && list.length > 0 ? list : [track];
      const existingIdx = targetList.findIndex((item) => item.id === track.id);
      const nextQueue = existingIdx >= 0 ? targetList : [track, ...targetList];
      const nextIndex = existingIdx >= 0 ? existingIdx : 0;

      queueRef.current = nextQueue;
      currentIndexRef.current = nextIndex;
      loadAndPlayAt(nextQueue, nextIndex);

      setQueue(nextQueue);
      setCurrentIndex(nextIndex);
      if (nextSourceLabel) {
        setSourceLabel(nextSourceLabel);
      }
    },
    [loadAndPlayAt],
  );

  const playShuffledList = useCallback(
    (list: Track[], nextSourceLabel?: string) => {
      if (list.length === 0) return;
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }
      const shuffled = buildShuffledList(list);
      shuffleRef.current = true;
      queueRef.current = shuffled;
      currentIndexRef.current = 0;
      loadAndPlayAt(shuffled, 0);

      setShuffle(true);
      setQueue(shuffled);
      setCurrentIndex(0);
      if (nextSourceLabel) {
        setSourceLabel(nextSourceLabel);
      }
      showToast(`Shuffling ${shuffled.length} songs`);
    },
    [loadAndPlayAt, showToast],
  );

  const togglePlayPause = useCallback(() => {
    const list = queueRef.current;
    const idx = currentIndexRef.current;
    if (idx < 0 || idx >= list.length) return;
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    if (nativePlayingRef.current) {
      wantPlayingRef.current = false;
      nativePlayingRef.current = false;
      lastPlayIntentAtRef.current = Date.now();
      setLocalPlaying(false);
      player.pause();
    } else {
      wantPlayingRef.current = true;
      nativePlayingRef.current = true;
      lastPlayIntentAtRef.current = Date.now();
      setLocalPlaying(true);
      player.play();
    }
  }, [player]);

  const playNext = useCallback(
    (manual = true) => {
      const list = queueRef.current;
      const idx = currentIndexRef.current;
      if (list.length === 0 || idx < 0) return;

      if (!manual && repeatModeRef.current === 'one') {
        wantPlayingRef.current = true;
        nativePlayingRef.current = true;
        lastPlayIntentAtRef.current = Date.now();
        setLocalPlaying(true);
        player.seekTo(0).catch(() => {});
        player.play();
        return;
      }

      let nextIdx = idx + 1;
      if (shuffleRef.current && list.length > 1) {
        nextIdx = pickNextRandomIndex(list.length, idx);
      } else if (nextIdx >= list.length) {
        if (repeatModeRef.current === 'all' || manual) {
          nextIdx = 0;
        } else {
          wantPlayingRef.current = false;
          nativePlayingRef.current = false;
          lastPlayIntentAtRef.current = Date.now();
          setLocalPlaying(false);
          player.pause();
          return;
        }
      }

      currentIndexRef.current = nextIdx;
      setCurrentIndex(nextIdx);
      loadAndPlayAt(list, nextIdx);
    },
    [loadAndPlayAt, player],
  );

  const playPrevious = useCallback(() => {
    const list = queueRef.current;
    const idx = currentIndexRef.current;
    if (list.length === 0 || idx < 0) return;

    if (currentTimeRef.current > 3) {
      player.seekTo(0).catch(() => {});
      return;
    }

    const prevIdx = idx - 1 < 0 ? list.length - 1 : idx - 1;
    currentIndexRef.current = prevIdx;
    setCurrentIndex(prevIdx);
    loadAndPlayAt(list, prevIdx);
  }, [loadAndPlayAt, player]);

  const seekTo = useCallback(
    (seconds: number) => {
      const maxDuration = durationRef.current;
      const clamped = Math.max(0, maxDuration > 0 ? Math.min(seconds, maxDuration) : seconds);
      player.seekTo(clamped).catch(() => {});
    },
    [player],
  );

  const toggleShuffle = useCallback(() => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    setShuffle((prev) => {
      const next = !prev;
      showToast(next ? 'Shuffle enabled' : 'Shuffle off');
      return next;
    });
  }, [showToast]);

  const cycleRepeatMode = useCallback(() => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    setRepeatMode((prev) => {
      const next = prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off';
      showToast(
        next === 'off'
          ? 'Repeat off'
          : next === 'all'
            ? 'Repeating queue'
            : 'Repeating current track',
      );
      return next;
    });
  }, [showToast]);

  const playNextInQueue = useCallback(
    (track: Track) => {
      if (currentIndexRef.current < 0 || queueRef.current.length === 0) {
        const single = [track];
        queueRef.current = single;
        currentIndexRef.current = 0;
        setQueue(single);
        setCurrentIndex(0);
        loadAndPlayAt(single, 0);
        return;
      }

      setQueue((prev) => {
        if (prev.length === 0 || currentIndexRef.current < 0) {
          return [track];
        }
        const copy = [...prev];
        copy.splice(currentIndexRef.current + 1, 0, track);
        queueRef.current = copy;
        return copy;
      });
      showToast(`Playing "${track.title}" next`);
    },
    [loadAndPlayAt, showToast],
  );

  const addToQueue = useCallback(
    (track: Track) => {
      if (currentIndexRef.current < 0 || queueRef.current.length === 0) {
        const single = [track];
        queueRef.current = single;
        currentIndexRef.current = 0;
        setQueue(single);
        setCurrentIndex(0);
        loadAndPlayAt(single, 0);
        return;
      }

      setQueue((prev) => {
        if (prev.length === 0 || currentIndexRef.current < 0) {
          return [track];
        }
        const copy = [...prev, track];
        queueRef.current = copy;
        return copy;
      });
      showToast(`Added "${track.title}" to queue`);
    },
    [loadAndPlayAt, showToast],
  );

  const removeFromQueue = useCallback((index: number) => {
    const prev = queueRef.current;
    const curIdx = currentIndexRef.current;
    if (index < 0 || index >= prev.length || index === curIdx) {
      return;
    }
    const next = prev.filter((_, i) => i !== index);
    const nextIdx = index < curIdx ? Math.max(0, curIdx - 1) : curIdx;
    queueRef.current = next;
    currentIndexRef.current = nextIdx;
    setQueue(next);
    if (nextIdx !== curIdx) {
      setCurrentIndex(nextIdx);
    }
  }, []);

  const moveQueueItem = useCallback((fromIndex: number, toIndex: number) => {
    setQueue((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length ||
        fromIndex === currentIndexRef.current ||
        toIndex === currentIndexRef.current
      ) {
        return prev;
      }
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  }, []);

  const clearUpcomingQueue = useCallback(() => {
    setQueue((prev) => {
      const idx = currentIndexRef.current;
      if (idx < 0 || idx >= prev.length) return prev;
      return prev.slice(0, idx + 1);
    });
    showToast('Cleared upcoming queue');
  }, [showToast]);

  const setPlaybackRate = useCallback(
    (rate: PlaybackSpeed) => {
      setPlaybackRateState(rate);
      playbackRateRef.current = rate;
      try {
        player.setPlaybackRate(rate, 'high');
      } catch {
        // Ignore if not loaded yet
      }
      showToast(`Speed set to ${rate}x`);
    },
    [player, showToast],
  );

  const setLoopPointA = useCallback(() => {
    const point = Math.max(0, currentTimeRef.current);
    const prev = abLoopRef.current;
    const next: AbLoopState = {
      a: point,
      b: prev.b !== null && prev.b > point + 0.5 ? prev.b : null,
    };
    abLoopRef.current = next;
    setAbLoop(next);
    showToast(`Loop Point A set (${formatTime(point)})`);
  }, [showToast]);

  const setLoopPointB = useCallback(() => {
    const point = Math.max(0, currentTimeRef.current);
    const start = abLoopRef.current.a ?? 0;
    if (point <= start + 0.5) return;
    const next: AbLoopState = { a: start, b: point };
    abLoopRef.current = next;
    setAbLoop(next);
    showToast(`Looping ${formatTime(start)} – ${formatTime(point)}`);
  }, [showToast]);

  const clearAbLoop = useCallback(() => {
    const next: AbLoopState = { a: null, b: null };
    abLoopRef.current = next;
    setAbLoop(next);
    showToast('A-B Loop cleared');
  }, [showToast]);

  const setSleepTimer = useCallback(
    (option: SleepTimerOption) => {
      if (option === null) {
        setSleepTimerEndsAt(null);
        setSleepAtEndOfTrack(false);
        showToast('Sleep timer cancelled');
      } else if (option === 'endOfTrack') {
        setSleepTimerEndsAt(null);
        setSleepAtEndOfTrack(true);
        showToast('Sleeping at end of track');
      } else {
        setSleepAtEndOfTrack(false);
        setSleepTimerEndsAt(Date.now() + option * 60 * 1000);
        showToast(`Sleep timer set for ${option}m`);
      }
    },
    [showToast],
  );

  const setEqPreset = useCallback(
    (presetId: EqPresetId) => {
      const found = EQ_PRESETS.find((p) => p.id === presetId);
      setEqPresetState(presetId);
      if (found) {
        setEqBands([...found.bands]);
        showToast(`EQ: ${found.label}`);
      }
    },
    [showToast],
  );

  const setEqBand = useCallback((bandIndex: number, dbValue: number) => {
    const clamped = Math.max(-8, Math.min(8, dbValue));
    setEqBands((prev) => {
      const copy = [...prev] as [number, number, number, number, number];
      copy[bandIndex] = clamped;
      return copy;
    });
  }, []);

  const openPlayer = useCallback(() => setIsPlayerExpanded(true), []);
  const closePlayer = useCallback(() => setIsPlayerExpanded(false), []);
  const openQueue = useCallback(() => setIsQueueOpen(true), []);
  const closeQueue = useCallback(() => setIsQueueOpen(false), []);
  const openStudio = useCallback(() => setIsStudioOpen(true), []);
  const closeStudio = useCallback(() => setIsStudioOpen(false), []);
  const openTrackMenu = useCallback((track: Track) => setTrackMenuTrack(track), []);
  const closeTrackMenu = useCallback(() => setTrackMenuTrack(null), []);
  const openAddToPlaylist = useCallback((track: Track) => setAddToPlaylistTrack(track), []);
  const closeAddToPlaylist = useCallback(() => setAddToPlaylistTrack(null), []);

  // Native audio track completion
  useEffect(() => {
    if (!status.didJustFinish) {
      didFinishHandledRef.current = false;
      return;
    }
    if (didFinishHandledRef.current) return;
    didFinishHandledRef.current = true;

    if (sleepAtEndRef.current) {
      wantPlayingRef.current = false;
      nativePlayingRef.current = false;
      lastPlayIntentAtRef.current = Date.now();
      setLocalPlaying(false);
      player.pause();
      setSleepAtEndOfTrack(false);
      return;
    }
    playNext(false);
  }, [playNext, player, status.didJustFinish]);

  // Ensure native playback starts once item transitions to readyToPlay
  useEffect(() => {
    if (
      Platform.OS !== 'web' &&
      wantPlayingRef.current &&
      status.isLoaded &&
      !status.playing &&
      !status.didJustFinish &&
      !status.error
    ) {
      try {
        player.play();
      } catch {
        // Ignore transient native player errors
      }
    }
  }, [player, status.didJustFinish, status.error, status.isLoaded, status.playing]);

  // Recover from native asset resolution errors and surface diagnostics if playback fails
  useEffect(() => {
    if (!status.error || !wantPlayingRef.current) return;
    const source = currentSourceRef.current;
    if (
      Platform.OS !== 'web' &&
      typeof source === 'number' &&
      !didAssetFallbackRef.current
    ) {
      didAssetFallbackRef.current = true;
      let active = true;
      Asset.fromModule(source)
        .downloadAsync()
        .then((asset) => {
          if (!active || !wantPlayingRef.current) return;
          const fallbackUri = asset.localUri ?? asset.uri;
          if (fallbackUri) {
            player.replace({ uri: fallbackUri });
            player.play();
          }
        })
        .catch(() => {
          if (active) {
            showToast(`Audio error: ${status.error}`);
          }
        });
      return () => {
        active = false;
      };
    }
    showToast(`Audio error: ${status.error}`);
    return undefined;
  }, [player, showToast, status.error]);

  // A-B chorus loop enforcement
  useEffect(() => {
    if (
      abLoop.a !== null &&
      abLoop.b !== null &&
      abLoop.b > abLoop.a &&
      effectiveIsPlaying &&
      effectiveCurrentTime >= abLoop.b
    ) {
      const now = Date.now();
      if (now - lastLoopSeekAtRef.current > 450) {
        lastLoopSeekAtRef.current = now;
        seekTo(abLoop.a);
      }
    }
  }, [abLoop.a, abLoop.b, effectiveCurrentTime, effectiveIsPlaying, seekTo]);

  // Sleep timer countdown & listening time tracker (runs only when actively needed)
  useEffect(() => {
    if (!effectiveIsPlaying && sleepTimerEndsAt === null) return;
    const timer = setInterval(() => {
      if (effectiveIsPlaying) {
        addListenedSeconds(1);
      }
      if (sleepTimerEndsAt !== null && Date.now() >= sleepTimerEndsAt) {
        wantPlayingRef.current = false;
        nativePlayingRef.current = false;
        lastPlayIntentAtRef.current = Date.now();
        setLocalPlaying(false);
        player.pause();
        setSleepTimerEndsAt(null);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [addListenedSeconds, effectiveIsPlaying, player, sleepTimerEndsAt]);

  const actionsValue = useMemo<PlayerActionsValue>(
    () => ({
      playTrack,
      playShuffledList,
      togglePlayPause,
      playNext,
      playPrevious,
      seekTo,
      toggleShuffle,
      cycleRepeatMode,
      playNextInQueue,
      addToQueue,
      removeFromQueue,
      moveQueueItem,
      clearUpcomingQueue,
      setPlaybackRate,
      setLoopPointA,
      setLoopPointB,
      clearAbLoop,
      setSleepTimer,
      setEqPreset,
      setEqBand,
      showToast,
      openPlayer,
      closePlayer,
      openQueue,
      closeQueue,
      openStudio,
      closeStudio,
      openTrackMenu,
      closeTrackMenu,
      openAddToPlaylist,
      closeAddToPlaylist,
    }),
    [
      addToQueue,
      clearAbLoop,
      clearUpcomingQueue,
      closeAddToPlaylist,
      closePlayer,
      closeQueue,
      closeStudio,
      closeTrackMenu,
      cycleRepeatMode,
      moveQueueItem,
      openAddToPlaylist,
      openPlayer,
      openQueue,
      openStudio,
      openTrackMenu,
      playNext,
      playNextInQueue,
      playPrevious,
      playShuffledList,
      playTrack,
      removeFromQueue,
      seekTo,
      setEqBand,
      setEqPreset,
      setLoopPointA,
      setLoopPointB,
      setPlaybackRate,
      setSleepTimer,
      showToast,
      togglePlayPause,
      toggleShuffle,
    ],
  );

  const bufferingNow = Boolean(
    !currentTrack?.localAudioKey && status.isBuffering && !effectiveIsPlaying,
  );

  const stateValue = useMemo<PlayerStateValue>(
    () => ({
      currentTrack,
      currentTrackId,
      queue,
      currentIndex,
      sourceLabel,
      isPlaying: effectiveIsPlaying,
      isBuffering: bufferingNow,
      shuffle,
      repeatMode,
      playbackRate,
      abLoop,
      sleepTimerEndsAt,
      sleepAtEndOfTrack,
      eqPreset,
      eqBands,
    }),
    [
      abLoop,
      bufferingNow,
      currentIndex,
      currentTrack,
      currentTrackId,
      effectiveIsPlaying,
      eqBands,
      eqPreset,
      playbackRate,
      queue,
      repeatMode,
      shuffle,
      sleepAtEndOfTrack,
      sleepTimerEndsAt,
      sourceLabel,
    ],
  );

  const progressValue = useMemo<PlayerProgressValue>(
    () => ({
      currentTime: effectiveCurrentTime,
      duration: effectiveDuration,
    }),
    [effectiveCurrentTime, effectiveDuration],
  );

  const uiValue = useMemo<PlayerUIValue>(
    () => ({
      toastMessage,
      isPlayerExpanded,
      isQueueOpen,
      isStudioOpen,
      trackMenuTrack,
      addToPlaylistTrack,
    }),
    [
      addToPlaylistTrack,
      isPlayerExpanded,
      isQueueOpen,
      isStudioOpen,
      toastMessage,
      trackMenuTrack,
    ],
  );

  return (
    <PlayerActionsContext.Provider value={actionsValue}>
      <PlayerStateContext.Provider value={stateValue}>
        <PlayerUIContext.Provider value={uiValue}>
          <PlayerProgressContext.Provider value={progressValue}>
            {children}
          </PlayerProgressContext.Provider>
        </PlayerUIContext.Provider>
      </PlayerStateContext.Provider>
    </PlayerActionsContext.Provider>
  );
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const canUseAudio =
    Platform.OS !== 'web' ||
    (typeof window !== 'undefined' && typeof globalThis.Audio !== 'undefined');

  if (!canUseAudio) {
    return (
      <PlayerActionsContext.Provider value={SSR_ACTIONS}>
        <PlayerStateContext.Provider value={SSR_STATE}>
          <PlayerUIContext.Provider value={SSR_UI}>
            <PlayerProgressContext.Provider value={SSR_PROGRESS}>
              {children}
            </PlayerProgressContext.Provider>
          </PlayerUIContext.Provider>
        </PlayerStateContext.Provider>
      </PlayerActionsContext.Provider>
    );
  }

  return <AudioEnabledPlayerProvider>{children}</AudioEnabledPlayerProvider>;
}

export function usePlayerActions(): PlayerActionsValue {
  const ctx = useContext(PlayerActionsContext);
  if (!ctx) {
    throw new Error('usePlayerActions must be used within a PlayerProvider');
  }
  return ctx;
}

export function usePlayerState(): PlayerStateValue {
  const ctx = useContext(PlayerStateContext);
  if (!ctx) {
    throw new Error('usePlayerState must be used within a PlayerProvider');
  }
  return ctx;
}

export function usePlayerProgress(): PlayerProgressValue {
  const ctx = useContext(PlayerProgressContext);
  if (!ctx) {
    throw new Error('usePlayerProgress must be used within a PlayerProvider');
  }
  return ctx;
}

export function usePlayerUI(): PlayerUIValue {
  const ctx = useContext(PlayerUIContext);
  if (!ctx) {
    throw new Error('usePlayerUI must be used within a PlayerProvider');
  }
  return ctx;
}

export function usePlayer(): PlayerContextValue {
  const actions = usePlayerActions();
  const state = usePlayerState();
  const ui = usePlayerUI();
  const progress = usePlayerProgress();
  return useMemo(
    () => ({ ...state, ...progress, ...ui, ...actions }),
    [actions, progress, state, ui],
  );
}
