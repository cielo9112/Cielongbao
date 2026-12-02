import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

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
import { useLibrary } from '@/context/LibraryContext';
import { usePlayer } from '@/context/PlayerContext';
import { fetchLyricsForTrack } from '@/services/lyricsApi';
import type { LyricsResult } from '@/types/music';

const SNOOPY_DANCE = require('@/assets/images/snoopy-dance.png');
const VISUALIZER_BAR_COUNT = 20;
const HEART_BURST_PATH =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

type VisualMode = 'cover' | 'vinyl' | 'snoopy';

function VisualizerBar({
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
  const height = useSharedValue(6);
  const centerBias =
    1 - Math.abs(index - VISUALIZER_BAR_COUNT / 2) / (VISUALIZER_BAR_COUNT / 1.4);
  const maxHeight = Math.max(14, Math.min(46, 20 + centerBias * 18 + boostDb * 1.4));
  const duration = 240 + (index % 5) * 70;

  useEffect(() => {
    if (isPlaying) {
      height.set(
        withDelay(
          (index % 6) * 55,
          withRepeat(
            withSequence(
              withTiming(maxHeight, { duration, easing: Easing.inOut(Easing.ease) }),
              withTiming(6 + (index % 3) * 3, {
                duration,
                easing: Easing.inOut(Easing.ease),
              }),
            ),
            -1,
            true,
          ),
        ),
      );
    } else {
      cancelAnimation(height);
      height.set(withTiming(6, { duration: 200 }));
    }
    return () => cancelAnimation(height);
  }, [duration, height, index, isPlaying, maxHeight]);

  const barStyle = useAnimatedStyle(() => ({
    height: height.value,
  }));

  return <Animated.View style={[styles.vizBar, { backgroundColor: color }, barStyle]} />;
}

export function NowPlayingSheet() {
  const {
    currentTrack,
    sourceLabel,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    shuffle,
    repeatMode,
    playbackRate,
    abLoop,
    sleepTimerEndsAt,
    sleepAtEndOfTrack,
    eqBands,
    isPlayerExpanded,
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
  } = usePlayer();
  const { isLiked, toggleLike } = useLibrary();

  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const [visualMode, setVisualMode] = useState<VisualMode>('cover');
  const [lyrics, setLyrics] = useState<LyricsResult | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsExpanded, setLyricsExpanded] = useState(false);
  const [scrubWidth, setScrubWidth] = useState(Math.max(240, windowWidth - 48));
  const [scrubPreviewSec, setScrubPreviewSec] = useState<number | null>(null);

  const sheetTranslateY = useSharedValue(windowHeight);
  const artScale = useSharedValue(1);
  const haloScale = useSharedValue(1);
  const haloOpacity = useSharedValue(0.2);
  const vinylRotation = useSharedValue(0);
  const snoopyBounce = useSharedValue(0);
  const heartBurstScale = useSharedValue(0);
  const heartBurstOpacity = useSharedValue(0);
  const scrubberScaleY = useSharedValue(1);
  const thumbScale = useSharedValue(1);

  useEffect(() => {
    if (isPlayerExpanded) {
      sheetTranslateY.set(withSpring(0, { damping: 22, stiffness: 240 }));
    } else {
      sheetTranslateY.set(windowHeight);
    }
  }, [isPlayerExpanded, sheetTranslateY, windowHeight]);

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
            withTiming(0.55, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
            withTiming(0.24, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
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

  useEffect(() => {
    if (visualMode === 'snoopy' && isPlaying) {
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
  }, [isPlaying, snoopyBounce, visualMode]);

  useEffect(() => {
    let active = true;
    async function loadLyrics() {
      if (!currentTrack) return;
      setLyricsLoading(true);
      const result = await fetchLyricsForTrack(currentTrack);
      if (active) {
        setLyrics(result);
        setLyricsLoading(false);
      }
    }
    loadLyrics();
    return () => {
      active = false;
    };
  }, [currentTrack]);

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.max(0, sheetTranslateY.value) }],
  }));

  const artAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: artScale.value }],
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

  const heartBurstStyle = useAnimatedStyle(() => ({
    transform: [{ scale: heartBurstScale.value }],
    opacity: heartBurstOpacity.value,
  }));

  const scrubberBarAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: scrubberScaleY.value }],
  }));

  const scrubberThumbAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: thumbScale.value }],
  }));

  if (!isPlayerExpanded || !currentTrack) {
    return null;
  }

  const artSize = Math.max(180, Math.min(windowWidth - 56, windowHeight * 0.42, 330));
  const displayedTime = scrubPreviewSec !== null ? scrubPreviewSec : currentTime;
  const progress = duration > 0 ? Math.min(1, Math.max(0, displayedTime / duration)) : 0;

  const hasStudioModifiers =
    playbackRate !== 1 ||
    abLoop.a !== null ||
    sleepTimerEndsAt !== null ||
    sleepAtEndOfTrack;

  const cycleVisualMode = () => {
    setVisualMode((prev) =>
      prev === 'cover' ? 'vinyl' : prev === 'vinyl' ? 'snoopy' : 'cover',
    );
  };

  const handleDoubleTapLike = () => {
    if (!isLiked(currentTrack.id)) {
      toggleLike(currentTrack);
      showToast('Saved to Liked Songs');
    }
    heartBurstScale.set(0.4);
    heartBurstOpacity.set(1);
    heartBurstScale.set(
      withSequence(
        withSpring(1.25, { damping: 10, stiffness: 280 }),
        withTiming(1, { duration: 180 }),
      ),
    );
    heartBurstOpacity.set(withDelay(280, withTiming(0, { duration: 300 })));
  };

  const artSingleTap = Gesture.Tap()
    .maxDuration(250)
    .onEnd((_e, success) => {
      if (success) {
        scheduleOnRN(cycleVisualMode);
      }
    });

  const artDoubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDuration(260)
    .onEnd((_e, success) => {
      if (success) {
        scheduleOnRN(handleDoubleTapLike);
      }
    });

  const artTapGesture = Gesture.Exclusive(artDoubleTap, artSingleTap);

  const dismissWithAnimation = () => {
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
    seekTo(ratio * duration);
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

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Listening to "${currentTrack.title}" by ${currentTrack.artist} on Cloudberry`,
      });
    } catch {
      // Ignore cancelled share
    }
  };

  const handleNavigateArtist = () => {
    closePlayer();
    router.push({
      pathname: '/artist/[name]',
      params: { name: encodeURIComponent(currentTrack.artist) },
    });
  };

  return (
    <View style={styles.portalOverlay}>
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
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 28 },
          ]}>
          <View style={styles.artContainer}>
            {/* Audio-Reactive Breathing Halo */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.artHalo,
                { width: artSize + 24, height: artSize + 24 },
                haloAnimatedStyle,
              ]}
            />

            <GestureDetector gesture={artTapGesture}>
              <Animated.View
                key={currentTrack.id}
                entering={FadeIn.duration(260)}
                style={[
                  styles.artFrame,
                  { width: artSize, height: artSize },
                  Platform.OS === 'web' && styles.webCursor,
                  artAnimatedStyle,
                ]}>
                {visualMode === 'vinyl' ? (
                  <View style={styles.vinylStage}>
                    <Animated.View style={[styles.vinylDisc, vinylAnimatedStyle]}>
                      <View style={styles.vinylRingOuter} />
                      <View style={styles.vinylRingMid} />
                      {currentTrack.artwork ? (
                        <Image
                          source={{ uri: currentTrack.artwork }}
                          style={styles.vinylCenterArt}
                          contentFit="cover"
                        />
                      ) : (
                        <View
                          style={[
                            styles.vinylCenterArt,
                            { backgroundColor: currentTrack.accentColor },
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
                    <Animated.View style={[styles.snoopyDanceWrap, snoopyDanceStyle]}>
                      <Image
                        source={SNOOPY_DANCE}
                        style={styles.snoopyDanceImg}
                        contentFit="contain"
                      />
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
                ) : currentTrack.artwork ? (
                  <Image
                    source={{ uri: currentTrack.artwork }}
                    style={styles.artworkImage}
                    contentFit="cover"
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

                <Animated.View style={[styles.heartBurstOverlay, heartBurstStyle]} pointerEvents="none">
                  <View style={styles.heartBurstCircle}>
                    <Svg width={78} height={78} viewBox="0 0 24 24">
                      <Path
                        d={HEART_BURST_PATH}
                        fill={CloudberryColors.primaryBright}
                        stroke="#FFFFFF"
                        strokeWidth={1.3}
                      />
                    </Svg>
                  </View>
                </Animated.View>
              </Animated.View>
            </GestureDetector>
          </View>

          <View style={styles.trackHeader}>
            <View style={styles.trackMeta}>
              <Text style={styles.trackTitle} numberOfLines={2}>
                {currentTrack.title}
              </Text>
              <SpringPressable onPress={handleNavigateArtist} hoverScale={1.01} hoverLift={0}>
                <Text style={styles.trackArtist} numberOfLines={1}>
                  {currentTrack.artist}
                </Text>
              </SpringPressable>
            </View>
            <HeartButton track={currentTrack} size={26} inactiveColor={CloudberryColors.textSecondary} />
          </View>

          {/* Interactive Scrubber */}
          <View style={styles.scrubberSection}>
            <GestureDetector gesture={scrubGesture}>
              <Pressable
                onHoverIn={() => {
                  scrubberScaleY.set(withSpring(1.55, { damping: 14, stiffness: 280 }));
                  thumbScale.set(withSpring(1.28, { damping: 14, stiffness: 280 }));
                }}
                onHoverOut={() => {
                  scrubberScaleY.set(withSpring(1, { damping: 14, stiffness: 260 }));
                  thumbScale.set(withSpring(1, { damping: 14, stiffness: 260 }));
                }}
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
              {shuffle && <View style={styles.activeDot} />}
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
              {repeatMode !== 'off' && <View style={styles.activeDot} />}
            </SpringPressable>
          </View>

          {/* Action Bar */}
          <View style={styles.actionBar}>
            <SpringPressable
              onPress={() => setLyricsExpanded(true)}
              hoverScale={1.04}
              style={styles.actionPill}>
              <SymbolView
                name={{ ios: 'quote.bubble.fill', android: 'lyrics', web: 'lyrics' }}
                size={16}
                tintColor={CloudberryColors.text}
              />
              <Text style={styles.actionLabel}>Lyrics</Text>
            </SpringPressable>

            <SpringPressable onPress={openStudio} hoverScale={1.04} style={styles.actionPill}>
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

            <SpringPressable onPress={openQueue} hoverScale={1.04} style={styles.actionPill}>
              <SymbolView
                name={{ ios: 'list.bullet', android: 'queue_music', web: 'queue_music' }}
                size={16}
                tintColor={CloudberryColors.text}
              />
              <Text style={styles.actionLabel}>Queue</Text>
            </SpringPressable>

            <SpringPressable onPress={handleShare} hoverScale={1.04} style={styles.actionPill}>
              <SymbolView
                name={{ ios: 'square.and.arrow.up', android: 'share', web: 'share' }}
                size={16}
                tintColor={CloudberryColors.text}
              />
              <Text style={styles.actionLabel}>Share</Text>
            </SpringPressable>
          </View>

          {/* Spotify-Style Auto-Scrolling Lyrics Card */}
          <LinearGradient
            colors={['#42A5F5', '#2182DC', '#1864AB']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.lyricsCard}>
            <View style={styles.lyricsCardHeader}>
              <Text style={styles.lyricsCardTitle}>Lyrics</Text>
              <SpringPressable
                onPress={() => setLyricsExpanded(true)}
                hoverScale={1.06}
                style={styles.lyricsExpandBtn}>
                <Text style={styles.lyricsExpandText}>Expand</Text>
              </SpringPressable>
            </View>

            <SyncedLyricsView
              lyrics={lyrics}
              loading={lyricsLoading}
              currentTime={displayedTime}
              mode="compact"
              onSeekToLine={seekTo}
              bottomPadding={12}
            />
          </LinearGradient>
        </ScrollView>

        {/* Full-Screen Spotify-Style Lyrics Modal */}
        <Modal
          visible={lyricsExpanded}
          animationType="slide"
          presentationStyle="fullScreen"
          onRequestClose={() => setLyricsExpanded(false)}>
          <View style={styles.fullLyricsScreen}>
            <LinearGradient
              colors={['#42A5F5', '#2182DC', '#165EA3']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View
              style={[
                styles.fullLyricsHeader,
                { paddingTop: Math.max(insets.top, 16) },
              ]}>
              <View style={styles.fullLyricsTrackInfo}>
                <Text style={styles.fullLyricsTitle} numberOfLines={1}>
                  {currentTrack.title}
                </Text>
                <Text style={styles.fullLyricsArtist} numberOfLines={1}>
                  {currentTrack.artist}
                </Text>
              </View>
              <SpringPressable
                onPress={() => setLyricsExpanded(false)}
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
              currentTime={displayedTime}
              mode="full"
              onSeekToLine={seekTo}
              bottomPadding={Math.max(insets.bottom, 24) + 92}
            />

            <View
              style={[
                styles.fullLyricsBar,
                { paddingBottom: Math.max(insets.bottom, 16) },
              ]}>
              <Text style={styles.fullLyricsHint}>Tap any line to jump to that moment</Text>
              <SpringPressable
                onPress={togglePlayPause}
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
          </View>
        </Modal>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  webCursor: {
    cursor: 'pointer' as never,
  },
  portalOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 80,
  },
  sheet: {
    flex: 1,
    backgroundColor: CloudberryColors.background,
  },
  headerArea: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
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
    marginVertical: Spacing.one,
    position: 'relative',
  },
  artHalo: {
    position: 'absolute',
    borderRadius: Radius.xl + 10,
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
  heartBurstOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartBurstCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderWidth: 2,
    borderColor: 'rgba(56, 152, 236, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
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
    paddingHorizontal: Spacing.three,
    paddingBottom: 42,
    gap: Spacing.two,
  },
  snoopyDanceWrap: {
    width: 170,
    height: 170,
    alignItems: 'center',
    justifyContent: 'center',
  },
  snoopyDanceImg: {
    width: '100%',
    height: '100%',
  },
  snoopyVizWrap: {
    alignItems: 'center',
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
