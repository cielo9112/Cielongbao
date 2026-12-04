import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  FadeInDown,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { DoubleTapHeartBurst } from '@/components/DoubleTapHeartBurst';
import { EqualizerBars } from '@/components/EqualizerBars';
import { HeartButton } from '@/components/HeartButton';
import { SpringPressable } from '@/components/SpringPressable';
import { SyncedLyricsView } from '@/components/SyncedLyricsView';
import {
  CloudberryColors,
  CloudberryGradients,
  FontFamily,
  formatTime,
  Radius,
  Spacing,
} from '@/constants/theme';
import { useLikedTracks } from '@/context/LibraryContext';
import {
  usePlayerActions,
  usePlayerProgress,
  usePlayerState,
  usePlayerUI,
} from '@/context/PlayerContext';
import { fetchLyricsForTrack } from '@/services/lyricsApi';
import type { AbLoopState, LyricsResult, Track } from '@/types/music';
import { resolveArtworkSource } from '@/utils/artworkSource';

const SNOOPY_DANCE_GIF = require('@/assets/images/snoopy-dance-gif.gif');
const SNOOPY_DANCE = require('@/assets/images/snoopy-dance.png');
const SNOOPY_HEADPHONES = require('@/assets/images/snoopy-headphones.png');
const SNOOPY_HEART = require('@/assets/images/snoopy-heart.png');
const SNOOPY_CLOUD = require('@/assets/images/snoopy-cloud.png');
const VISUALIZER_BAR_COUNT = 16;

type VisualMode = 'cover' | 'vinyl' | 'snoopy';
type SnoopyPose = 'dance' | 'happy' | 'vibe' | 'love' | 'cloud';

const SNOOPY_STAGE_POSES: {
  id: SnoopyPose;
  label: string;
  source: number;
  isGif?: boolean;
}[] = [
  { id: 'dance', label: 'Dance', source: SNOOPY_DANCE_GIF, isGif: true },
  { id: 'happy', label: 'Happy', source: SNOOPY_DANCE },
  { id: 'vibe', label: 'Vibe', source: SNOOPY_HEADPHONES },
  { id: 'love', label: 'Love', source: SNOOPY_HEART },
  { id: 'cloud', label: 'Cloud', source: SNOOPY_CLOUD },
];

const VisualizerBar = memo(function VisualizerBar({
  index,
  isPlaying,
  boostDb,
  color,
}: {
  index: number;
  isPlaying: boolean;
  boostDb: number;
  color: string;
}) {
  const scaleY = useSharedValue(0.14);
  const centerBias =
    1 - Math.abs(index - VISUALIZER_BAR_COUNT / 2) / (VISUALIZER_BAR_COUNT / 1.4);
  const maxHeight = Math.max(14, Math.min(46, 20 + centerBias * 18 + boostDb * 1.4));
  const maxScale = Math.min(1, maxHeight / 46);
  const minScale = Math.max(0.12, (6 + (index % 3) * 3) / 46);
  const duration = 240 + (index % 5) * 70;

  useEffect(() => {
    if (isPlaying) {
      scaleY.set(
        withDelay(
          (index % 6) * 55,
          withRepeat(
            withSequence(
              withTiming(maxScale, { duration, easing: Easing.inOut(Easing.ease) }),
              withTiming(minScale, {
                duration,
                easing: Easing.inOut(Easing.ease),
              }),
            ),
            -1,
            false,
          ),
        ),
      );
    } else {
      cancelAnimation(scaleY);
      scaleY.set(withTiming(0.14, { duration: 200 }));
    }
    return () => cancelAnimation(scaleY);
  }, [duration, index, isPlaying, maxScale, minScale, scaleY]);

  const barStyle = useAnimatedStyle(() => {
    const s = scaleY.value;
    return {
      transform: [
        { translateY: ((1 - s) * 46) / 2 },
        { scaleY: s },
      ],
    };
  });

  return <Animated.View style={[styles.vizBar, { backgroundColor: color }, barStyle]} />;
});

const NowPlayingScrubber = memo(function NowPlayingScrubber({
  abLoop,
  windowWidth,
  onSeek,
}: {
  abLoop: AbLoopState;
  windowWidth: number;
  onSeek: (sec: number) => void;
}) {
  const { currentTime, duration } = usePlayerProgress();
  const [scrubWidth, setScrubWidth] = useState(Math.max(240, windowWidth - 48));
  const [scrubPreviewSec, setScrubPreviewSec] = useState<number | null>(null);

  const scrubberScaleY = useSharedValue(1);
  const thumbScale = useSharedValue(1);

  const scrubberBarAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: scrubberScaleY.value }],
  }));

  const scrubberThumbAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: thumbScale.value }],
  }));

  const displayedTime = scrubPreviewSec !== null ? scrubPreviewSec : currentTime;
  const progress = duration > 0 ? Math.min(1, Math.max(0, displayedTime / duration)) : 0;

  const updateScrub = (xPos: number) => {
    if (duration <= 0 || scrubWidth <= 0) return;
    const ratio = Math.max(0, Math.min(1, xPos / scrubWidth));
    setScrubPreviewSec(ratio * duration);
  };

  const commitScrub = (xPos: number) => {
    if (duration <= 0 || scrubWidth <= 0) {
      setScrubPreviewSec(null);
      return;
    }
    const ratio = Math.max(0, Math.min(1, xPos / scrubWidth));
    setScrubPreviewSec(null);
    onSeek(ratio * duration);
  };

  const panScrub = Gesture.Pan()
    .hitSlop({ top: 14, bottom: 14 })
    .onBegin((e) => {
      scrubberScaleY.set(withSpring(1.65, { damping: 14, stiffness: 280 }));
      thumbScale.set(withSpring(1.35, { damping: 14, stiffness: 280 }));
      scheduleOnRN(updateScrub, e.x);
    })
    .onUpdate((e) => {
      scheduleOnRN(updateScrub, e.x);
    })
    .onEnd((e) => {
      scrubberScaleY.set(withSpring(1, { damping: 14, stiffness: 260 }));
      thumbScale.set(withSpring(1, { damping: 14, stiffness: 260 }));
      scheduleOnRN(commitScrub, e.x);
    });

  const tapScrub = Gesture.Tap()
    .hitSlop({ top: 14, bottom: 14 })
    .onEnd((e, success) => {
      if (success) {
        scheduleOnRN(commitScrub, e.x);
      }
    });

  const scrubGesture = Gesture.Race(panScrub, tapScrub);

  return (
    <View style={styles.scrubberSection}>
      <GestureDetector gesture={scrubGesture}>
        <Pressable
          onHoverIn={
            Platform.OS === 'web'
              ? () => {
                  scrubberScaleY.set(withSpring(1.55, { damping: 14, stiffness: 280 }));
                  thumbScale.set(withSpring(1.28, { damping: 14, stiffness: 280 }));
                }
              : undefined
          }
          onHoverOut={
            Platform.OS === 'web'
              ? () => {
                  scrubberScaleY.set(withSpring(1, { damping: 14, stiffness: 260 }));
                  thumbScale.set(withSpring(1, { damping: 14, stiffness: 260 }));
                }
              : undefined
          }
          style={[styles.scrubberHitBox, Platform.OS === 'web' && styles.webCursor]}
          onLayout={(e) => setScrubWidth(e.nativeEvent.layout.width)}>
          <Animated.View style={[styles.scrubberTrack, scrubberBarAnimStyle]}>
            <LinearGradient
              colors={[CloudberryColors.primary, CloudberryColors.primaryBright]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[
                styles.scrubberFill,
                { width: `${Math.round(progress * 1000) / 10}%` },
              ]}
            />
            {abLoop.a !== null && duration > 0 && (
              <View
                style={[
                  styles.abMarker,
                  { left: `${Math.min(100, (abLoop.a / duration) * 100)}%` },
                ]}
              />
            )}
            {abLoop.b !== null && duration > 0 && (
              <View
                style={[
                  styles.abMarker,
                  styles.abMarkerB,
                  { left: `${Math.min(100, (abLoop.b / duration) * 100)}%` },
                ]}
              />
            )}
          </Animated.View>
          <Animated.View
            style={[
              styles.scrubberThumb,
              { left: `${Math.round(progress * 1000) / 10}%` },
              scrubberThumbAnimStyle,
            ]}
          />
        </Pressable>
      </GestureDetector>

      <View style={styles.timeRow}>
        <Text style={styles.timeText}>{formatTime(displayedTime)}</Text>
        <Text style={styles.timeText}>
          -{formatTime(Math.max(0, duration - displayedTime))}
        </Text>
      </View>
    </View>
  );
});

const FullLyricsOverlay = memo(function FullLyricsOverlay({
  track,
  lyrics,
  lyricsLoading,
  currentTime,
  isPlaying,
  topInset,
  bottomInset,
  onCloseExpanded,
  onTogglePlayPause,
  onSeekToLine,
}: {
  track: Track;
  lyrics: LyricsResult | null;
  lyricsLoading: boolean;
  currentTime: number;
  isPlaying: boolean;
  topInset: number;
  bottomInset: number;
  onCloseExpanded: () => void;
  onTogglePlayPause: () => void;
  onSeekToLine: (sec: number) => void;
}) {
  const { height: windowHeight } = useWindowDimensions();
  const translateY = useSharedValue(windowHeight);
  const closingRef = useRef(false);

  useEffect(() => {
    translateY.set(withSpring(0, { damping: 24, stiffness: 260, mass: 0.9 }));
    return () => {
      cancelAnimation(translateY);
    };
  }, [translateY]);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    translateY.set(
      withTiming(
        windowHeight,
        { duration: 200, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) {
            scheduleOnRN(onCloseExpanded);
          }
        },
      ),
    );
  }, [onCloseExpanded, translateY, windowHeight]);

  const sheetAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.max(0, translateY.value) }],
  }));

  return (
    <Modal
      visible
      animationType="none"
      presentationStyle="overFullScreen"
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={requestClose}>
      <Animated.View style={[styles.fullLyricsScreen, sheetAnimStyle]}>
        <LinearGradient
          colors={['#42A5F5', '#2182DC', '#165EA3']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[
            styles.fullLyricsHeader,
            { paddingTop: Math.max(topInset, 16) },
          ]}>
          <View style={styles.fullLyricsTrackInfo}>
            <Text style={styles.fullLyricsTitle} numberOfLines={1}>
              {track.title}
            </Text>
            <Text style={styles.fullLyricsArtist} numberOfLines={1}>
              {track.artist}
            </Text>
          </View>
          <SpringPressable
            onPress={requestClose}
            hoverScale={1.1}
            style={styles.fullLyricsClose}>
            <SymbolView
              name={{ ios: 'xmark', android: 'close', web: 'close' }}
              size={20}
              tintColor="#FFFFFF"
            />
          </SpringPressable>
        </View>

        <SyncedLyricsView
          lyrics={lyrics}
          loading={lyricsLoading}
          currentTime={currentTime}
          mode="full"
          onSeekToLine={onSeekToLine}
          bottomPadding={Math.max(bottomInset, 24) + 92}
        />

        <View
          style={[
            styles.fullLyricsBar,
            { paddingBottom: Math.max(bottomInset, 16) },
          ]}>
          <Text style={styles.fullLyricsHint}>Tap any line to jump to that moment</Text>
          <SpringPressable
            onPress={onTogglePlayPause}
            hoverScale={1.08}
            style={styles.miniPlayCircle}>
            <SymbolView
              name={
                isPlaying
                  ? { ios: 'pause.fill', android: 'pause', web: 'pause' }
                  : { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }
              }
              size={22}
              tintColor="#1864AB"
            />
          </SpringPressable>
        </View>
      </Animated.View>
    </Modal>
  );
});

const NowPlayingLyricsBlock = memo(function NowPlayingLyricsBlock({
  track,
  isPlaying,
  lyricsExpanded,
  onOpenExpanded,
  onCloseExpanded,
  onTogglePlayPause,
  onSeekToLine,
  topInset,
  bottomInset,
}: {
  track: Track;
  isPlaying: boolean;
  lyricsExpanded: boolean;
  onOpenExpanded: () => void;
  onCloseExpanded: () => void;
  onTogglePlayPause: () => void;
  onSeekToLine: (sec: number) => void;
  topInset: number;
  bottomInset: number;
}) {
  const { currentTime } = usePlayerProgress();
  const [lyrics, setLyrics] = useState<LyricsResult | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadLyrics() {
      setLyricsLoading(true);
      const result = await fetchLyricsForTrack(track);
      if (active) {
        setLyrics(result);
        setLyricsLoading(false);
      }
    }
    loadLyrics();
    return () => {
      active = false;
    };
  }, [track]);

  return (
    <>
      <LinearGradient
        colors={['#42A5F5', '#2182DC', '#1864AB']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.lyricsCard}>
        <View style={styles.lyricsCardHeader}>
          <Text style={styles.lyricsCardTitle}>Lyrics</Text>
          <SpringPressable
            onPress={onOpenExpanded}
            hoverScale={1.06}
            style={styles.lyricsExpandBtn}>
            <Text style={styles.lyricsExpandText}>Expand</Text>
          </SpringPressable>
        </View>

        <SyncedLyricsView
          lyrics={lyrics}
          loading={lyricsLoading}
          currentTime={currentTime}
          mode="compact"
          onSeekToLine={onSeekToLine}
          bottomPadding={12}
        />
      </LinearGradient>

      {lyricsExpanded && (
        <FullLyricsOverlay
          track={track}
          lyrics={lyrics}
          lyricsLoading={lyricsLoading}
          currentTime={currentTime}
          isPlaying={isPlaying}
          topInset={topInset}
          bottomInset={bottomInset}
          onCloseExpanded={onCloseExpanded}
          onTogglePlayPause={onTogglePlayPause}
          onSeekToLine={onSeekToLine}
        />
      )}
    </>
  );
});

function NowPlayingSheetContent({ currentTrack }: { currentTrack: Track }) {
  const {
    sourceLabel,
    isPlaying,
    isBuffering,
    shuffle,
    repeatMode,
    playbackRate,
    abLoop,
    sleepTimerEndsAt,
    sleepAtEndOfTrack,
    eqBands,
  } = usePlayerState();
  const {
    closePlayer,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
    toggleShuffle,
    cycleRepeatMode,
    openQueue,
    openStudio,
    openTrackMenu,
    showToast,
  } = usePlayerActions();
  const { isLiked, toggleLike } = useLikedTracks();

  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const [visualMode, setVisualMode] = useState<VisualMode>('cover');
  const [snoopyPose, setSnoopyPose] = useState<SnoopyPose>('dance');
  const [lyricsExpanded, setLyricsExpanded] = useState(false);
  const [heartBurstKey, setHeartBurstKey] = useState(0);
  const [pillLayouts, setPillLayouts] = useState<
    Partial<Record<VisualMode, { x: number; width: number }>>
  >({});

  const sheetTranslateY = useSharedValue(windowHeight);
  const backdropOpacity = useSharedValue(0);
  const artScale = useSharedValue(1);
  const haloScale = useSharedValue(1);
  const haloOpacity = useSharedValue(0.2);
  const vinylRotation = useSharedValue(0);
  const snoopyBounce = useSharedValue(0);
  const indicatorX = useSharedValue(3);
  const indicatorW = useSharedValue(0);
  const stageTransition = useSharedValue(1);
  const trackSwitchAnim = useSharedValue(1);

  const pillInitializedRef = useRef(false);
  const prevVisualModeRef = useRef<VisualMode>('cover');
  const prevTrackIdRef = useRef<string>(currentTrack.id);

  useEffect(() => {
    if (heartBurstKey === 0) return undefined;
    const timer = setTimeout(() => {
      setHeartBurstKey(0);
    }, 650);
    return () => clearTimeout(timer);
  }, [heartBurstKey]);

  useEffect(() => {
    backdropOpacity.set(withTiming(1, { duration: 220 }));
    sheetTranslateY.set(withSpring(0, { damping: 22, stiffness: 240 }));
  }, [backdropOpacity, sheetTranslateY]);

  useEffect(() => {
    const layout = pillLayouts[visualMode];
    if (!layout) return;
    if (!pillInitializedRef.current) {
      pillInitializedRef.current = true;
      indicatorX.set(layout.x);
      indicatorW.set(layout.width);
    } else {
      indicatorX.set(withSpring(layout.x, { damping: 20, stiffness: 290, mass: 0.8 }));
      indicatorW.set(withSpring(layout.width, { damping: 20, stiffness: 290, mass: 0.8 }));
    }
  }, [indicatorW, indicatorX, pillLayouts, visualMode]);

  useEffect(() => {
    if (prevVisualModeRef.current === visualMode) return;
    prevVisualModeRef.current = visualMode;
    cancelAnimation(stageTransition);
    stageTransition.set(0);
    stageTransition.set(
      withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) }),
    );
  }, [stageTransition, visualMode]);

  useEffect(() => {
    if (prevTrackIdRef.current === currentTrack.id) return;
    prevTrackIdRef.current = currentTrack.id;
    cancelAnimation(trackSwitchAnim);
    trackSwitchAnim.set(0);
    trackSwitchAnim.set(
      withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) }),
    );
    return () => {
      cancelAnimation(trackSwitchAnim);
    };
  }, [currentTrack.id, trackSwitchAnim]);

  useEffect(() => {
    artScale.set(withSpring(isPlaying ? 1 : 0.94, { damping: 15, stiffness: 180 }));
    if (isPlaying) {
      haloScale.set(
        withRepeat(
          withSequence(
            withTiming(1.07, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
            withTiming(0.98, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
          ),
          -1,
          false,
        ),
      );
      haloOpacity.set(
        withRepeat(
          withSequence(
            withTiming(0.6, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
            withTiming(0.28, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
          ),
          -1,
          false,
        ),
      );
    } else {
      cancelAnimation(haloScale);
      cancelAnimation(haloOpacity);
      haloScale.set(withTiming(0.98, { duration: 240 }));
      haloOpacity.set(withTiming(0.14, { duration: 240 }));
    }
    return () => {
      cancelAnimation(haloScale);
      cancelAnimation(haloOpacity);
    };
  }, [artScale, haloOpacity, haloScale, isPlaying]);

  useEffect(() => {
    if (visualMode === 'vinyl' && isPlaying) {
      vinylRotation.set(
        withRepeat(
          withTiming(vinylRotation.get() + 360, {
            duration: 9000,
            easing: Easing.linear,
          }),
          -1,
          false,
        ),
      );
    } else {
      cancelAnimation(vinylRotation);
    }
    return () => cancelAnimation(vinylRotation);
  }, [isPlaying, vinylRotation, visualMode]);

  const activeSnoopyPose =
    SNOOPY_STAGE_POSES.find((p) => p.id === snoopyPose) ?? SNOOPY_STAGE_POSES[0];

  useEffect(() => {
    if (visualMode === 'snoopy' && isPlaying && !activeSnoopyPose.isGif) {
      snoopyBounce.set(
        withRepeat(
          withSequence(
            withTiming(-11, { duration: 400, easing: Easing.inOut(Easing.ease) }),
            withTiming(0, { duration: 400, easing: Easing.inOut(Easing.ease) }),
          ),
          -1,
          false,
        ),
      );
    } else {
      cancelAnimation(snoopyBounce);
      snoopyBounce.set(withTiming(0, { duration: 200 }));
    }
    return () => cancelAnimation(snoopyBounce);
  }, [activeSnoopyPose.isGif, isPlaying, snoopyBounce, visualMode]);

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.max(0, sheetTranslateY.value) }],
  }));

  const backdropAnimStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: indicatorW.value > 0 ? 1 : 0,
    width: indicatorW.value,
    transform: [{ translateX: indicatorX.value }],
  }));

  const stageTransitionStyle = useAnimatedStyle(() => ({
    opacity: interpolate(stageTransition.value, [0, 1], [0.2, 1]),
    transform: [{ scale: interpolate(stageTransition.value, [0, 1], [0.95, 1]) }],
  }));

  const artAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(trackSwitchAnim.value, [0, 1], [0.4, 1]),
    transform: [
      { scale: artScale.value * interpolate(trackSwitchAnim.value, [0, 1], [0.95, 1]) },
    ],
  }));

  const trackMetaAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(trackSwitchAnim.value, [0, 1], [0.35, 1]),
    transform: [{ translateY: interpolate(trackSwitchAnim.value, [0, 1], [5, 0]) }],
  }));

  const haloAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: haloScale.value }],
    opacity: haloOpacity.value,
  }));

  const vinylAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${vinylRotation.value % 360}deg` }],
  }));

  const snoopyDanceStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: snoopyBounce.value }],
  }));

  const HALO_EXTRA = 24;
  const HALO_MAX_SCALE = 1.07;
  const artSize = Math.round(
    Math.max(170, Math.min(windowWidth - 88, windowHeight * 0.37, 298)),
  );
  const haloSize = artSize + HALO_EXTRA;
  const haloOverhang = Math.ceil((haloSize * HALO_MAX_SCALE - artSize) / 2);

  const vinylSize = Math.round(artSize * 0.52);
  const vinylRingOuterSize = Math.round(vinylSize * 0.84);
  const vinylRingMidSize = Math.round(vinylSize * 0.66);
  const vinylCenterSize = Math.round(vinylSize * 0.46);
  const snoopyWrapHeight = Math.round(artSize * 0.56);
  const snoopyImgSize = Math.round(artSize * 0.51);
  const snoopyGifWidth = Math.round(artSize * 0.64);
  const snoopyGifHeight = Math.round(artSize * 0.49);

  const artworkSource = resolveArtworkSource(currentTrack.artwork);

  const hasStudioModifiers =
    playbackRate !== 1 ||
    abLoop.a !== null ||
    sleepTimerEndsAt !== null ||
    sleepAtEndOfTrack;

  const handleDoubleTapLike = () => {
    if (!isLiked(currentTrack.id)) {
      toggleLike(currentTrack);
      showToast('Saved to Liked Songs');
    } else if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setHeartBurstKey((k) => k + 1);
  };

  const artTapGesture = Gesture.Tap()
    .numberOfTaps(2)
    .maxDelay(320)
    .maxDuration(300)
    .onEnd((_e, success) => {
      if (success) {
        scheduleOnRN(handleDoubleTapLike);
      }
    });

  const dismissWithAnimation = () => {
    backdropOpacity.set(withTiming(0, { duration: 190 }));
    sheetTranslateY.set(
      withTiming(windowHeight, { duration: 220 }, (finished) => {
        if (finished) {
          scheduleOnRN(closePlayer);
        }
      }),
    );
  };

  const dismissPan = Gesture.Pan()
    .activeOffsetY([12, 999])
    .failOffsetX([-20, 20])
    .onUpdate((event) => {
      if (event.translationY > 0) {
        sheetTranslateY.set(event.translationY);
      }
    })
    .onEnd((event) => {
      if (event.translationY > 120 || event.velocityY > 700) {
        backdropOpacity.set(withTiming(0, { duration: 180 }));
        sheetTranslateY.set(
          withTiming(windowHeight, { duration: 200 }, (finished) => {
            if (finished) {
              scheduleOnRN(closePlayer);
            }
          }),
        );
      } else {
        sheetTranslateY.set(withSpring(0, { damping: 20, stiffness: 260 }));
      }
    });

  const handleNavigateArtist = () => {
    closePlayer();
    router.push({
      pathname: '/artist/[name]',
      params: { name: encodeURIComponent(currentTrack.artist) },
    });
  };

  return (
    <View style={styles.portalOverlay}>
      <Animated.View pointerEvents="none" style={[styles.sheetScrim, backdropAnimStyle]} />
      <Animated.View style={[styles.sheet, sheetAnimatedStyle]}>
        <LinearGradient
          colors={CloudberryGradients.appBackdrop}
          locations={[0, 0.25, 0.55, 0.82, 1]}
          style={StyleSheet.absoluteFill}
        />

        <GestureDetector gesture={dismissPan}>
          <View style={[styles.headerArea, { paddingTop: Math.max(insets.top, 14) }]}>
            <View style={styles.dragHandle} />
            <View style={styles.topBar}>
              <SpringPressable
                onPress={dismissWithAnimation}
                hitSlop={12}
                hoverScale={1.12}
                accessibilityLabel="Minimize player"
                style={styles.topIconBtn}>
                <SymbolView
                  name={{
                    ios: 'chevron.down',
                    android: 'keyboard_arrow_down',
                    web: 'keyboard_arrow_down',
                  }}
                  size={24}
                  tintColor={CloudberryColors.text}
                />
              </SpringPressable>

              <View style={styles.topCenter}>
                <Text style={styles.playingFromLabel}>CLOUDBERRY</Text>
                <Text style={styles.playingFromTitle} numberOfLines={1}>
                  {sourceLabel}
                </Text>
              </View>

              <SpringPressable
                onPress={() => openTrackMenu(currentTrack)}
                hitSlop={12}
                hoverScale={1.12}
                accessibilityLabel="Track options"
                style={styles.topIconBtn}>
                <SymbolView
                  name={{ ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' }}
                  size={22}
                  tintColor={CloudberryColors.text}
                />
              </SpringPressable>
            </View>
          </View>
        </GestureDetector>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 28 },
          ]}>
          <View
            style={[
              styles.artContainer,
              {
                marginTop: haloOverhang + 6,
                marginBottom: Math.max(4, haloOverhang - 8),
              },
            ]}>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.artHalo,
                { width: haloSize, height: haloSize },
                haloAnimatedStyle,
              ]}
            />

            <GestureDetector gesture={artTapGesture}>
              <Animated.View
                style={[
                  styles.artFrame,
                  { width: artSize, height: artSize },
                  Platform.OS === 'web' && styles.webCursor,
                  artAnimatedStyle,
                ]}>
                <Animated.View style={[styles.stageFill, stageTransitionStyle]}>
                  {visualMode === 'vinyl' ? (
                    <View style={styles.vinylStage}>
                      <Animated.View
                        style={[
                          styles.vinylDisc,
                          { width: vinylSize, height: vinylSize, borderRadius: vinylSize / 2 },
                          vinylAnimatedStyle,
                        ]}>
                        <View
                          style={[
                            styles.vinylRingOuter,
                            {
                              width: vinylRingOuterSize,
                              height: vinylRingOuterSize,
                              borderRadius: vinylRingOuterSize / 2,
                            },
                          ]}
                        />
                        <View
                          style={[
                            styles.vinylRingMid,
                            {
                              width: vinylRingMidSize,
                              height: vinylRingMidSize,
                              borderRadius: vinylRingMidSize / 2,
                            },
                          ]}
                        />
                        {artworkSource ? (
                          <Image
                            source={artworkSource}
                            style={[
                              styles.vinylCenterArt,
                              {
                                width: vinylCenterSize,
                                height: vinylCenterSize,
                                borderRadius: vinylCenterSize / 2,
                              },
                            ]}
                            contentFit="cover"
                            cachePolicy="memory-disk"
                            recyclingKey={currentTrack.id}
                          />
                        ) : (
                          <View
                            style={[
                              styles.vinylCenterArt,
                              {
                                width: vinylCenterSize,
                                height: vinylCenterSize,
                                borderRadius: vinylCenterSize / 2,
                                backgroundColor: currentTrack.accentColor,
                              },
                            ]}
                          />
                        )}
                        <View style={styles.vinylSpindle} />
                      </Animated.View>

                      <View style={styles.visualizerRow}>
                        {Array.from({ length: VISUALIZER_BAR_COUNT }).map((_, i) => (
                          <VisualizerBar
                            key={i}
                            index={i}
                            isPlaying={isPlaying}
                            boostDb={eqBands[i % eqBands.length]}
                            color={
                              i % 2 === 0
                                ? CloudberryColors.primaryBright
                                : CloudberryColors.primary
                            }
                          />
                        ))}
                      </View>
                    </View>
                  ) : visualMode === 'snoopy' ? (
                    <LinearGradient
                      colors={['#FFFFFF', '#DCEFFF', '#9FD3FC']}
                      style={styles.snoopyStage}>
                      <Animated.View
                        style={[
                          styles.snoopyDanceWrap,
                          { height: snoopyWrapHeight },
                          snoopyDanceStyle,
                        ]}>
                        <Animated.View
                          key={activeSnoopyPose.id}
                          entering={ZoomIn.duration(210).easing(Easing.out(Easing.cubic))}
                          style={styles.snoopyPoseAnimWrap}>
                          <Image
                            source={activeSnoopyPose.source}
                            style={
                              activeSnoopyPose.isGif
                                ? [styles.snoopyGifImg, { width: snoopyGifWidth, height: snoopyGifHeight }]
                                : [styles.snoopyDanceImg, { width: snoopyImgSize, height: snoopyImgSize }]
                            }
                            contentFit="contain"
                            autoplay
                          />
                        </Animated.View>
                      </Animated.View>
                      <View style={styles.snoopyVizWrap}>
                        <View style={styles.visualizerRow}>
                          {Array.from({ length: VISUALIZER_BAR_COUNT }).map((_, i) => (
                            <VisualizerBar
                              key={i}
                              index={i}
                              isPlaying={isPlaying}
                              boostDb={eqBands[i % eqBands.length]}
                              color={
                                i % 2 === 0
                                  ? CloudberryColors.primaryBright
                                  : '#FFFFFF'
                              }
                            />
                          ))}
                        </View>
                      </View>
                    </LinearGradient>
                  ) : (
                    <View style={styles.stageFill}>
                      {artworkSource ? (
                        <Image
                          source={artworkSource}
                          style={styles.artworkImage}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                          recyclingKey={currentTrack.id}
                          transition={0}
                        />
                      ) : (
                        <View
                          style={[
                            styles.artworkFallback,
                            { backgroundColor: currentTrack.accentColor },
                          ]}>
                          <SymbolView
                            name={{ ios: 'music.note', android: 'music_note', web: 'music_note' }}
                            size={72}
                            tintColor="#FFFFFF"
                          />
                        </View>
                      )}
                      {isPlaying ? (
                        <View pointerEvents="none" style={styles.coverWavePill}>
                          <EqualizerBars
                            isPlaying={isPlaying}
                            size={14}
                            color={CloudberryColors.primaryBright}
                          />
                        </View>
                      ) : null}
                    </View>
                  )}
                </Animated.View>

                {heartBurstKey > 0 ? <DoubleTapHeartBurst key={heartBurstKey} /> : null}
              </Animated.View>
            </GestureDetector>
          </View>

          <View style={styles.visualSwitcherWrap}>
            <View style={styles.visualModePills}>
              <Animated.View
                pointerEvents="none"
                style={[styles.visualModeIndicator, indicatorStyle]}
              />
              {(
                [
                  { id: 'cover', label: 'Cover' },
                  { id: 'vinyl', label: 'Vinyl' },
                  { id: 'snoopy', label: 'Snoopy' },
                ] as const
              ).map((modeOption) => {
                const active = visualMode === modeOption.id;
                return (
                  <Pressable
                    key={modeOption.id}
                    onLayout={(e) => {
                      const { x, width } = e.nativeEvent.layout;
                      setPillLayouts((prev) => {
                        const cur = prev[modeOption.id];
                        if (cur && cur.x === x && cur.width === width) return prev;
                        return { ...prev, [modeOption.id]: { x, width } };
                      });
                    }}
                    onPress={() => setVisualMode(modeOption.id)}
                    style={({ pressed }) => [
                      styles.visualModePill,
                      active && !pillLayouts[modeOption.id] && styles.visualModePillActive,
                      pressed && styles.visualModePillPressed,
                      Platform.OS === 'web' && styles.webCursor,
                    ]}>
                    <Text
                      style={[
                        styles.visualModeText,
                        active && styles.visualModeTextActive,
                      ]}>
                      {modeOption.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {visualMode === 'snoopy' && (
              <Animated.View entering={FadeInDown.duration(220)} style={styles.snoopyPoseRow}>
                {SNOOPY_STAGE_POSES.map((pose) => {
                  const active = snoopyPose === pose.id;
                  return (
                    <SpringPressable
                      key={pose.id}
                      scaleTo={0.92}
                      hoverScale={1.06}
                      hoverLift={-1}
                      onPress={() => setSnoopyPose(pose.id)}
                      style={[
                        styles.snoopyPosePill,
                        active && styles.snoopyPosePillActive,
                      ]}>
                      <Text
                        style={[
                          styles.snoopyPoseText,
                          active && styles.snoopyPoseTextActive,
                        ]}>
                        {pose.label}
                      </Text>
                    </SpringPressable>
                  );
                })}
              </Animated.View>
            )}
          </View>

          <View style={styles.trackHeader}>
            <Animated.View style={[styles.trackMeta, trackMetaAnimatedStyle]}>
              <Text style={styles.trackTitle} numberOfLines={2}>
                {currentTrack.title}
              </Text>
              <SpringPressable onPress={handleNavigateArtist} hoverScale={1.01} hoverLift={0}>
                <Text style={styles.trackArtist} numberOfLines={1}>
                  {currentTrack.artist}
                </Text>
              </SpringPressable>
            </Animated.View>
            <HeartButton track={currentTrack} size={26} inactiveColor={CloudberryColors.textSecondary} />
          </View>

          <NowPlayingScrubber abLoop={abLoop} windowWidth={windowWidth} onSeek={seekTo} />

          {/* Transport Controls */}
          <View style={styles.transportRow}>
            <SpringPressable
              onPress={toggleShuffle}
              hitSlop={10}
              hoverScale={1.15}
              accessibilityLabel="Toggle shuffle"
              style={styles.transportSideBtn}>
              <SymbolView
                name={{ ios: 'shuffle', android: 'shuffle', web: 'shuffle' }}
                size={22}
                tintColor={
                  shuffle ? CloudberryColors.primaryBright : CloudberryColors.textSecondary
                }
              />
              {shuffle && <Animated.View entering={ZoomIn.duration(160)} style={styles.activeDot} />}
            </SpringPressable>

            <SpringPressable
              onPress={playPrevious}
              hitSlop={10}
              hoverScale={1.14}
              accessibilityLabel="Previous track"
              style={styles.transportBtn}>
              <SymbolView
                name={{
                  ios: 'backward.end.fill',
                  android: 'skip_previous',
                  web: 'skip_previous',
                }}
                size={30}
                tintColor={CloudberryColors.text}
              />
            </SpringPressable>

            <SpringPressable
              onPress={togglePlayPause}
              hoverScale={1.08}
              scaleTo={0.9}
              haptic
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
              style={styles.playCircle}>
              {isBuffering ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <SymbolView
                  name={
                    isPlaying
                      ? { ios: 'pause.fill', android: 'pause', web: 'pause' }
                      : { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }
                  }
                  size={30}
                  tintColor="#FFFFFF"
                />
              )}
            </SpringPressable>

            <SpringPressable
              onPress={() => playNext(true)}
              hitSlop={10}
              hoverScale={1.14}
              accessibilityLabel="Next track"
              style={styles.transportBtn}>
              <SymbolView
                name={{ ios: 'forward.end.fill', android: 'skip_next', web: 'skip_next' }}
                size={30}
                tintColor={CloudberryColors.text}
              />
            </SpringPressable>

            <SpringPressable
              onPress={cycleRepeatMode}
              hitSlop={10}
              hoverScale={1.15}
              accessibilityLabel="Cycle repeat mode"
              style={styles.transportSideBtn}>
              <SymbolView
                name={
                  repeatMode === 'one'
                    ? { ios: 'repeat.1', android: 'repeat_one', web: 'repeat_one' }
                    : { ios: 'repeat', android: 'repeat', web: 'repeat' }
                }
                size={22}
                tintColor={
                  repeatMode !== 'off'
                    ? CloudberryColors.primaryBright
                    : CloudberryColors.textSecondary
                }
              />
              {repeatMode !== 'off' && (
                <Animated.View entering={ZoomIn.duration(160)} style={styles.activeDot} />
              )}
            </SpringPressable>
          </View>

          {/* Action Bar */}
          <View style={styles.actionBar}>
            <SpringPressable
              onPress={() => setLyricsExpanded(true)}
              hoverScale={1.04}
              containerStyle={styles.actionPillWrap}
              style={styles.actionPill}>
              <SymbolView
                name={{ ios: 'quote.bubble.fill', android: 'lyrics', web: 'lyrics' }}
                size={16}
                tintColor={CloudberryColors.text}
              />
              <Text style={styles.actionLabel}>Lyrics</Text>
            </SpringPressable>

            <SpringPressable
              onPress={openStudio}
              hoverScale={1.04}
              containerStyle={styles.actionPillWrap}
              style={styles.actionPill}>
              <SymbolView
                name={{ ios: 'slider.horizontal.3', android: 'tune', web: 'tune' }}
                size={16}
                tintColor={
                  hasStudioModifiers ? CloudberryColors.primaryBright : CloudberryColors.text
                }
              />
              <Text
                style={[
                  styles.actionLabel,
                  hasStudioModifiers && styles.actionLabelActive,
                ]}>
                Studio{playbackRate !== 1 ? ` ${playbackRate}x` : ''}
              </Text>
            </SpringPressable>

            <SpringPressable
              onPress={openQueue}
              hoverScale={1.04}
              containerStyle={styles.actionPillWrap}
              style={styles.actionPill}>
              <SymbolView
                name={{ ios: 'list.bullet', android: 'queue_music', web: 'queue_music' }}
                size={16}
                tintColor={CloudberryColors.text}
              />
              <Text style={styles.actionLabel}>Queue</Text>
            </SpringPressable>
          </View>

          <NowPlayingLyricsBlock
            track={currentTrack}
            isPlaying={isPlaying}
            lyricsExpanded={lyricsExpanded}
            onOpenExpanded={() => setLyricsExpanded(true)}
            onCloseExpanded={() => setLyricsExpanded(false)}
            onTogglePlayPause={togglePlayPause}
            onSeekToLine={seekTo}
            topInset={insets.top}
            bottomInset={insets.bottom}
          />
        </ScrollView>
      </Animated.View>
    </View>
  );
}

export function NowPlayingSheet() {
  const { isPlayerExpanded } = usePlayerUI();
  const { currentTrack } = usePlayerState();

  if (!isPlayerExpanded || !currentTrack) {
    return null;
  }

  return <NowPlayingSheetContent currentTrack={currentTrack} />;
}

const styles = StyleSheet.create({
  webCursor: {
    cursor: 'pointer' as never,
  },
  portalOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 80,
  },
  sheetScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(17, 34, 58, 0.28)',
  },
  sheet: {
    flex: 1,
    backgroundColor: CloudberryColors.background,
  },
  stageFill: {
    width: '100%',
    height: '100%',
  },
  headerArea: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.one,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(28, 126, 214, 0.35)',
    alignSelf: 'center',
    marginBottom: Spacing.two,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topIconBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: Spacing.two,
  },
  playingFromLabel: {
    fontFamily: FontFamily.extrabold,
    color: CloudberryColors.primaryBright,
    fontSize: 10,
    letterSpacing: 1.5,
  },
  playingFromTitle: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.text,
    fontSize: 13,
    letterSpacing: -0.2,
  },
  scrollContent: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.one,
    gap: Spacing.three,
  },
  artContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
    position: 'relative',
  },
  artHalo: {
    position: 'absolute',
    borderRadius: Radius.xl + 12,
    backgroundColor: 'rgba(56, 152, 236, 0.28)',
  },
  artFrame: {
    borderRadius: Radius.xl,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    shadowColor: '#1C7ED6',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 10,
  },
  artworkImage: {
    width: '100%',
    height: '100%',
  },
  artworkFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverWavePill: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(56, 152, 236, 0.25)',
    shadowColor: '#11223A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 4,
  },
  vinylStage: {
    flex: 1,
    backgroundColor: '#ECF7FF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.three,
    gap: Spacing.three,
  },
  vinylDisc: {
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: '#11223A',
    borderWidth: 2,
    borderColor: 'rgba(56, 152, 236, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vinylRingOuter: {
    position: 'absolute',
    width: 142,
    height: 142,
    borderRadius: 71,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  vinylRingMid: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  vinylCenterArt: {
    width: 78,
    height: 78,
    borderRadius: 39,
  },
  vinylSpindle: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: CloudberryColors.primary,
  },
  snoopyStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.three,
    gap: Spacing.two,
  },
  snoopyDanceWrap: {
    width: '100%',
    height: 184,
    alignItems: 'center',
    justifyContent: 'center',
  },
  snoopyPoseAnimWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  snoopyDanceImg: {
    width: 168,
    height: 168,
  },
  snoopyGifImg: {
    width: 212,
    height: 162,
  },
  snoopyVizWrap: {
    alignItems: 'center',
  },
  visualSwitcherWrap: {
    alignItems: 'center',
    gap: 8,
  },
  visualModePills: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    padding: 3,
    gap: 2,
  },
  visualModeIndicator: {
    position: 'absolute',
    left: 0,
    top: 3,
    bottom: 3,
    borderRadius: Radius.pill,
    backgroundColor: CloudberryColors.primaryBright,
  },
  visualModePill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    zIndex: 1,
  },
  visualModePillActive: {
    backgroundColor: CloudberryColors.primaryBright,
  },
  visualModePillPressed: {
    transform: [{ scale: 0.95 }],
  },
  visualModeText: {
    fontFamily: FontFamily.semibold,
    fontSize: 12,
    color: CloudberryColors.textSecondary,
  },
  visualModeTextActive: {
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  snoopyPoseRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  snoopyPosePill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.65)',
    borderWidth: 1,
    borderColor: CloudberryColors.border,
  },
  snoopyPosePillActive: {
    backgroundColor: '#E4F3FF',
    borderColor: CloudberryColors.primary,
  },
  snoopyPoseText: {
    fontFamily: FontFamily.semibold,
    fontSize: 11.5,
    color: CloudberryColors.textSecondary,
  },
  snoopyPoseTextActive: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.primaryDeep,
  },
  visualizerRow: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 4,
  },
  vizBar: {
    width: 5,
    height: 46,
    borderRadius: 3,
  },
  trackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  trackMeta: {
    flex: 1,
    gap: 3,
  },
  trackTitle: {
    fontFamily: FontFamily.extrabold,
    color: CloudberryColors.text,
    fontSize: 22,
    letterSpacing: -0.5,
  },
  trackArtist: {
    fontFamily: FontFamily.semibold,
    color: CloudberryColors.textSecondary,
    fontSize: 16,
    letterSpacing: -0.2,
  },
  scrubberSection: {
    gap: 4,
  },
  scrubberHitBox: {
    height: 28,
    justifyContent: 'center',
  },
  scrubberTrack: {
    height: 4.5,
    borderRadius: 3,
    backgroundColor: 'rgba(28, 126, 214, 0.2)',
    overflow: 'hidden',
  },
  scrubberFill: {
    height: '100%',
  },
  abMarker: {
    position: 'absolute',
    top: -1,
    width: 4,
    height: 6.5,
    backgroundColor: CloudberryColors.primaryBright,
  },
  abMarkerB: {
    backgroundColor: '#EC4899',
  },
  scrubberThumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    marginLeft: -7,
    backgroundColor: CloudberryColors.primaryBright,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#1C7ED6',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontFamily: FontFamily.semibold,
    color: CloudberryColors.textSecondary,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.one,
  },
  transportSideBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transportBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeDot: {
    position: 'absolute',
    bottom: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: CloudberryColors.primaryBright,
  },
  playCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: CloudberryColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#11223A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 6,
  },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  actionPillWrap: {
    flex: 1,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    backgroundColor: CloudberryColors.surfaceElevated,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
  },
  actionLabel: {
    fontFamily: FontFamily.semibold,
    color: CloudberryColors.text,
    fontSize: 12,
  },
  actionLabelActive: {
    color: CloudberryColors.primaryBright,
  },
  lyricsCard: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
    padding: Spacing.three,
    gap: Spacing.two,
    shadowColor: '#1864AB',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 6,
  },
  lyricsCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lyricsCardTitle: {
    fontFamily: FontFamily.extrabold,
    color: '#FFFFFF',
    fontSize: 17,
    letterSpacing: -0.3,
  },
  lyricsExpandBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 13,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  lyricsExpandText: {
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
    fontSize: 12,
  },
  fullLyricsScreen: {
    flex: 1,
    backgroundColor: '#2182DC',
  },
  fullLyricsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
  },
  fullLyricsTrackInfo: {
    flex: 1,
    paddingRight: Spacing.two,
  },
  fullLyricsTitle: {
    fontFamily: FontFamily.extrabold,
    color: '#FFFFFF',
    fontSize: 18,
    letterSpacing: -0.3,
  },
  fullLyricsArtist: {
    fontFamily: FontFamily.semibold,
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 13.5,
  },
  fullLyricsClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullLyricsBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    backgroundColor: 'rgba(18, 86, 155, 0.90)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.18)',
  },
  fullLyricsHint: {
    fontFamily: FontFamily.medium,
    color: 'rgba(255, 255, 255, 0.84)',
    fontSize: 12.5,
  },
  miniPlayCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
