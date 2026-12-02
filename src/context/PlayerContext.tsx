import {
  setAudioModeAsync,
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
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';

import { EQ_PRESETS, formatTime } from '@/constants/theme';
import { useLibrary } from '@/context/LibraryContext';
import { LOCAL_AUDIO_REGISTRY } from '@/data/localAudioRegistry';
import {
  clearSpotifyAuth,
  ensureSpotifySdkReady,
  getSpotifySdkState,
  getStoredSpotifyAuth,
  handleSpotifyCallbackIfPresent,
  pauseSpotifySdk,
  playSpotifyTrackUri,
  resumeSpotifySdk,
  seekSpotifySdk,
  startSpotifyLogin,
} from '@/services/spotifyPlayback';
import type {
  AbLoopState,
  EqPresetId,
  PlaybackSpeed,
  RepeatMode,
  Track,
} from '@/types/music';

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

type PlayerContextValue = {
  currentTrack: Track | null;
  queue: Track[];
  currentIndex: number;
  sourceLabel: string;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  playbackRate: PlaybackSpeed;
  abLoop: AbLoopState;
  sleepTimerEndsAt: number | null;
  sleepAtEndOfTrack: boolean;
  eqPreset: EqPresetId;
  eqBands: [number, number, number, number, number];
  toastMessage: string | null;
  spotifyConnected: boolean;
  spotifyClientId: string;
  isPlayerExpanded: boolean;
  isQueueOpen: boolean;
  isStudioOpen: boolean;
  trackMenuTrack: Track | null;
  addToPlaylistTrack: Track | null;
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
  connectSpotify: (clientId: string) => Promise<void>;
  disconnectSpotify: () => Promise<void>;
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

const PlayerContext = createContext<PlayerContextValue | null>(null);

const NOOP = () => {};
const NOOP_ASYNC = async () => {};

const SSR_FALLBACK_VALUE: PlayerContextValue = {
  currentTrack: null,
  queue: [],
  currentIndex: -1,
  sourceLabel: 'Cloudberry',
  isPlaying: false,
  isBuffering: false,
  currentTime: 0,
  duration: 0,
  shuffle: false,
  repeatMode: 'off',
  playbackRate: 1,
  abLoop: { a: null, b: null },
  sleepTimerEndsAt: null,
  sleepAtEndOfTrack: false,
  eqPreset: 'flat',
  eqBands: [0, 0, 0, 0, 0],
  toastMessage: null,
  spotifyConnected: false,
  spotifyClientId: '',
  isPlayerExpanded: false,
  isQueueOpen: false,
  isStudioOpen: false,
  trackMenuTrack: null,
  addToPlaylistTrack: null,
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
  connectSpotify: NOOP_ASYNC,
  disconnectSpotify: NOOP_ASYNC,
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
  const { recordPlayedTrack, addListenedSeconds } = useLibrary();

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
  const [spotifyConnected, setSpotifyConnected] = useState(false);
  const [spotifyClientId, setSpotifyClientId] = useState('');
  const [usingSpotifySdk, setUsingSpotifySdk] = useState(false);
  const [sdkState, setSdkState] = useState({
    playing: false,
    currentTime: 0,
    duration: 0,
  });

  const [isPlayerExpanded, setIsPlayerExpanded] = useState(false);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isStudioOpen, setIsStudioOpen] = useState(false);
  const [trackMenuTrack, setTrackMenuTrack] = useState<Track | null>(null);
  const [addToPlaylistTrack, setAddToPlaylistTrack] = useState<Track | null>(null);

  const queueRef = useRef<Track[]>([]);
  const currentIndexRef = useRef(-1);
  const shuffleRef = useRef(false);
  const repeatModeRef = useRef<RepeatMode>('off');
  const playbackRateRef = useRef<PlaybackSpeed>(1);
  const sleepAtEndRef = useRef(false);
  const didFinishHandledRef = useRef(false);
  const lastLoopSeekAtRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const spotifyConnectedRef = useRef(false);
  const usingSpotifySdkRef = useRef(false);
  const sdkWasPlayingRef = useRef(false);

  const currentTrack =
    currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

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
    spotifyConnectedRef.current = spotifyConnected;
  }, [spotifyConnected]);

  useEffect(() => {
    usingSpotifySdkRef.current = usingSpotifySdk;
  }, [usingSpotifySdk]);

  useEffect(() => {
    async function init() {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: true,
          interruptionMode: 'doNotMix',
          allowsRecording: false,
        });
      } catch {
        // Ignore on web
      }

      const callbackAuth = await handleSpotifyCallbackIfPresent();
      const storedAuth = callbackAuth ?? (await getStoredSpotifyAuth());
      if (storedAuth) {
        setSpotifyConnected(true);
        setSpotifyClientId(storedAuth.clientId);
        if (Platform.OS === 'web') {
          ensureSpotifySdkReady().catch(() => {});
        }
        if (callbackAuth) {
          showToast('Spotify Premium connected for full songs');
        }
      }
    }
    init();
  }, [showToast]);

  const loadAndPlayAt = useCallback(
    (nextQueue: Track[], index: number) => {
      const target = nextQueue[index];
      if (!target) return;

      didFinishHandledRef.current = false;
      sdkWasPlayingRef.current = false;
      setAbLoop({ a: null, b: null });

      const bundledSource: AudioSource | undefined = target.localAudioKey
        ? LOCAL_AUDIO_REGISTRY[target.localAudioKey]
        : undefined;
      const playableSource: AudioSource | null = bundledSource ?? (target.audioUrl || null);

      const playFallbackNative = () => {
        setUsingSpotifySdk(false);
        usingSpotifySdkRef.current = false;
        pauseSpotifySdk().catch(() => {});
        if (!playableSource) return;
        try {
          player.replace(playableSource);
          if (playbackRateRef.current !== 1) {
            player.setPlaybackRate(playbackRateRef.current, 'high');
          }
          player.play();
          if (Platform.OS !== 'web') {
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
          }
        } catch {
          // Ignore transient native player errors
        }
      };

      if (
        Platform.OS === 'web' &&
        !bundledSource &&
        spotifyConnectedRef.current &&
        target.spotifyId &&
        target.source !== 'local'
      ) {
        try {
          player.pause();
        } catch {
          // Ignore
        }
        setUsingSpotifySdk(true);
        usingSpotifySdkRef.current = true;
        setSdkState({ playing: true, currentTime: 0, duration: target.durationSec });
        playSpotifyTrackUri(target.spotifyId).then((ok) => {
          if (!ok) {
            playFallbackNative();
          }
        });
      } else {
        playFallbackNative();
      }

      recordPlayedTrack(target);
    },
    [player, recordPlayedTrack],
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
      setQueue(nextQueue);
      setCurrentIndex(nextIndex);
      if (nextSourceLabel) {
        setSourceLabel(nextSourceLabel);
      }
      loadAndPlayAt(nextQueue, nextIndex);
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
      setShuffle(true);
      queueRef.current = shuffled;
      currentIndexRef.current = 0;
      setQueue(shuffled);
      setCurrentIndex(0);
      if (nextSourceLabel) {
        setSourceLabel(nextSourceLabel);
      }
      loadAndPlayAt(shuffled, 0);
      showToast(`Shuffling ${shuffled.length} songs`);
    },
    [loadAndPlayAt, showToast],
  );

  const togglePlayPause = useCallback(() => {
    if (!currentTrack) return;
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    if (usingSpotifySdkRef.current) {
      if (sdkState.playing) {
        pauseSpotifySdk().catch(() => {});
        setSdkState((s) => ({ ...s, playing: false }));
      } else {
        resumeSpotifySdk().catch(() => {});
        setSdkState((s) => ({ ...s, playing: true }));
      }
      return;
    }
    if (status.playing) {
      player.pause();
    } else {
      player.play();
    }
  }, [currentTrack, player, sdkState.playing, status.playing]);

  const playNext = useCallback(
    (manual = true) => {
      const list = queueRef.current;
      const idx = currentIndexRef.current;
      if (list.length === 0 || idx < 0) return;

      if (!manual && repeatModeRef.current === 'one') {
        if (usingSpotifySdkRef.current) {
          seekSpotifySdk(0).catch(() => {});
          resumeSpotifySdk().catch(() => {});
        } else {
          player.seekTo(0).catch(() => {});
          player.play();
        }
        return;
      }

      let nextIdx = idx + 1;
      if (shuffleRef.current && list.length > 1) {
        nextIdx = pickNextRandomIndex(list.length, idx);
      } else if (nextIdx >= list.length) {
        if (repeatModeRef.current === 'all' || manual) {
          nextIdx = 0;
        } else {
          if (usingSpotifySdkRef.current) {
            pauseSpotifySdk().catch(() => {});
          } else {
            player.pause();
          }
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

    const curTime = usingSpotifySdkRef.current ? sdkState.currentTime : status.currentTime;
    if (curTime > 3) {
      if (usingSpotifySdkRef.current) {
        seekSpotifySdk(0).catch(() => {});
      } else {
        player.seekTo(0).catch(() => {});
      }
      return;
    }

    const prevIdx = idx - 1 < 0 ? list.length - 1 : idx - 1;
    currentIndexRef.current = prevIdx;
    setCurrentIndex(prevIdx);
    loadAndPlayAt(list, prevIdx);
  }, [loadAndPlayAt, player, sdkState.currentTime, status.currentTime]);

  const seekTo = useCallback(
    (seconds: number) => {
      const maxDuration = usingSpotifySdkRef.current
        ? sdkState.duration || currentTrack?.durationSec || 0
        : status.duration > 0
          ? status.duration
          : currentTrack?.durationSec || 0;
      const clamped = Math.max(0, maxDuration > 0 ? Math.min(seconds, maxDuration) : seconds);
      if (usingSpotifySdkRef.current) {
        seekSpotifySdk(clamped).catch(() => {});
        setSdkState((s) => ({ ...s, currentTime: clamped }));
      } else {
        player.seekTo(clamped).catch(() => {});
      }
    },
    [currentTrack?.durationSec, player, sdkState.duration, status.duration],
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
      setQueue((prev) => {
        if (prev.length === 0 || currentIndexRef.current < 0) {
          return [track];
        }
        const copy = [...prev];
        copy.splice(currentIndexRef.current + 1, 0, track);
        return copy;
      });
      if (currentIndexRef.current < 0) {
        setCurrentIndex(0);
        loadAndPlayAt([track], 0);
      } else {
        showToast(`Playing "${track.title}" next`);
      }
    },
    [loadAndPlayAt, showToast],
  );

  const addToQueue = useCallback(
    (track: Track) => {
      setQueue((prev) => {
        if (prev.length === 0 || currentIndexRef.current < 0) {
          return [track];
        }
        return [...prev, track];
      });
      if (currentIndexRef.current < 0) {
        setCurrentIndex(0);
        loadAndPlayAt([track], 0);
      } else {
        showToast(`Added "${track.title}" to queue`);
      }
    },
    [loadAndPlayAt, showToast],
  );

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => {
      if (index < 0 || index >= prev.length || index === currentIndexRef.current) {
        return prev;
      }
      const next = prev.filter((_, i) => i !== index);
      if (index < currentIndexRef.current) {
        setCurrentIndex((c) => Math.max(0, c - 1));
      }
      return next;
    });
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

  const effectiveCurrentTime = usingSpotifySdk ? sdkState.currentTime : status.currentTime;
  const effectiveIsPlaying = usingSpotifySdk ? sdkState.playing : status.playing;
  const effectiveDuration = usingSpotifySdk
    ? sdkState.duration > 0
      ? sdkState.duration
      : currentTrack?.durationSec ?? 0
    : status.duration > 0
      ? status.duration
      : currentTrack?.durationSec ?? 0;

  const setLoopPointA = useCallback(() => {
    const point = Math.max(0, effectiveCurrentTime);
    setAbLoop((prev) => ({
      a: point,
      b: prev.b !== null && prev.b > point + 0.5 ? prev.b : null,
    }));
    showToast(`Loop Point A set (${formatTime(point)})`);
  }, [effectiveCurrentTime, showToast]);

  const setLoopPointB = useCallback(() => {
    const point = Math.max(0, effectiveCurrentTime);
    setAbLoop((prev) => {
      const start = prev.a ?? 0;
      if (point <= start + 0.5) return prev;
      showToast(`Looping ${formatTime(start)} – ${formatTime(point)}`);
      return { a: start, b: point };
    });
  }, [effectiveCurrentTime, showToast]);

  const clearAbLoop = useCallback(() => {
    setAbLoop({ a: null, b: null });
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

  const connectSpotify = useCallback(async (clientId: string) => {
    await startSpotifyLogin(clientId);
  }, []);

  const disconnectSpotify = useCallback(async () => {
    await clearSpotifyAuth();
    setSpotifyConnected(false);
    setUsingSpotifySdk(false);
    showToast('Disconnected Spotify Premium');
  }, [showToast]);

  // Native audio track completion
  useEffect(() => {
    if (usingSpotifySdk) return;
    if (!status.didJustFinish) {
      didFinishHandledRef.current = false;
      return;
    }
    if (didFinishHandledRef.current) return;
    didFinishHandledRef.current = true;

    if (sleepAtEndRef.current) {
      player.pause();
      setSleepAtEndOfTrack(false);
      return;
    }
    playNext(false);
  }, [playNext, player, status.didJustFinish, usingSpotifySdk]);

  // Poll Spotify Web Playback SDK state when active
  useEffect(() => {
    if (!usingSpotifySdk) return;
    const poller = setInterval(async () => {
      const st = await getSpotifySdkState();
      if (!st) return;
      setSdkState({
        playing: st.playing,
        currentTime: st.currentTime,
        duration: st.duration,
      });
      if (st.playing) {
        sdkWasPlayingRef.current = true;
      } else if (
        sdkWasPlayingRef.current &&
        st.duration > 0 &&
        st.currentTime === 0
      ) {
        sdkWasPlayingRef.current = false;
        if (sleepAtEndRef.current) {
          setSleepAtEndOfTrack(false);
        } else {
          playNext(false);
        }
      }
    }, 350);
    return () => clearInterval(poller);
  }, [playNext, usingSpotifySdk]);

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

  // Sleep timer countdown & listening time tracker
  useEffect(() => {
    const timer = setInterval(() => {
      if (effectiveIsPlaying) {
        addListenedSeconds(1);
      }
      if (sleepTimerEndsAt !== null && Date.now() >= sleepTimerEndsAt) {
        if (usingSpotifySdkRef.current) {
          pauseSpotifySdk().catch(() => {});
        } else {
          player.pause();
        }
        setSleepTimerEndsAt(null);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [addListenedSeconds, effectiveIsPlaying, player, sleepTimerEndsAt]);

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        queue,
        currentIndex,
        sourceLabel,
        isPlaying: effectiveIsPlaying,
        isBuffering: usingSpotifySdk ? false : status.isBuffering,
        currentTime: effectiveCurrentTime,
        duration: effectiveDuration,
        shuffle,
        repeatMode,
        playbackRate,
        abLoop,
        sleepTimerEndsAt,
        sleepAtEndOfTrack,
        eqPreset,
        eqBands,
        toastMessage,
        spotifyConnected,
        spotifyClientId,
        isPlayerExpanded,
        isQueueOpen,
        isStudioOpen,
        trackMenuTrack,
        addToPlaylistTrack,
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
        connectSpotify,
        disconnectSpotify,
        openPlayer: () => setIsPlayerExpanded(true),
        closePlayer: () => setIsPlayerExpanded(false),
        openQueue: () => setIsQueueOpen(true),
        closeQueue: () => setIsQueueOpen(false),
        openStudio: () => setIsStudioOpen(true),
        closeStudio: () => setIsStudioOpen(false),
        openTrackMenu: (track) => setTrackMenuTrack(track),
        closeTrackMenu: () => setTrackMenuTrack(null),
        openAddToPlaylist: (track) => setAddToPlaylistTrack(track),
        closeAddToPlaylist: () => setAddToPlaylistTrack(null),
      }}>
      {children}
    </PlayerContext.Provider>
  );
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const canUseAudio =
    Platform.OS !== 'web' ||
    (typeof window !== 'undefined' && typeof globalThis.Audio !== 'undefined');

  if (!canUseAudio) {
    return (
      <PlayerContext.Provider value={SSR_FALLBACK_VALUE}>
        {children}
      </PlayerContext.Provider>
    );
  }

  return <AudioEnabledPlayerProvider>{children}</AudioEnabledPlayerProvider>;
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer must be used within a PlayerProvider');
  }
  return ctx;
}
