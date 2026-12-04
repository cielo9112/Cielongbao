import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSegments } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { memo, useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  FadeInDown,
  FadeOutDown,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { HeartButton } from '@/components/HeartButton';
import { SpringPressable } from '@/components/SpringPressable';
import {
  CloudberryColors,
  FontFamily,
  MINI_PLAYER_HEIGHT,
  Radius,
  Spacing,
  TAB_BAR_HEIGHT,
} from '@/constants/theme';
import {
  usePlayerActions,
  usePlayerProgress,
  usePlayerState,
  usePlayerUI,
} from '@/context/PlayerContext';
import { resolveArtworkSource } from '@/utils/artworkSource';

const SNOOPY_HEADPHONES = require('@/assets/images/snoopy-headphones.png');
const SNOOPY_SLEEP = require('@/assets/images/snoopy-sleep.png');

const MiniPlayerProgressBar = memo(function MiniPlayerProgressBar() {
  const { currentTime, duration } = usePlayerProgress();
  const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  return (
    <View style={styles.progressTrack}>
      <LinearGradient
        colors={[CloudberryColors.primary, CloudberryColors.primaryBright]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[
          styles.progressFill,
          { width: `${Math.round(progress * 1000) / 10}%` },
        ]}
      />
    </View>
  );
});

const MiniPlayerCard = memo(function MiniPlayerCard() {
  const { currentTrack, isPlaying, isBuffering } = usePlayerState();
  const { togglePlayPause, playNext, playPrevious, openPlayer } = usePlayerActions();
  const segments = useSegments();
  const insets = useSafeAreaInsets();

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const hoverScale = useSharedValue(1);
  const pressScale = useSharedValue(1);
  const switchPulse = useSharedValue(1);
  const trackFade = useSharedValue(1);
  const snoopyBob = useSharedValue(0);
  const dragAxis = useSharedValue(0);
  const isOpening = useSharedValue(0);
  const prevTrackIdRef = useRef<string | undefined>(currentTrack?.id);

  const handleOpenWithHaptic = useCallback(() => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    openPlayer();
  }, [openPlayer]);

  useEffect(() => {
    return () => {
      cancelAnimation(translateX);
      cancelAnimation(translateY);
      cancelAnimation(pressScale);
      cancelAnimation(hoverScale);
      cancelAnimation(trackFade);
    };
  }, [hoverScale, pressScale, trackFade, translateX, translateY]);

  useEffect(() => {
    const nextId = currentTrack?.id;
    if (prevTrackIdRef.current && nextId && prevTrackIdRef.current !== nextId) {
      cancelAnimation(switchPulse);
      switchPulse.set(
        withSequence(
          withTiming(0.985, { duration: 60 }),
          withTiming(1.016, { duration: 130, easing: Easing.out(Easing.cubic) }),
          withTiming(1, { duration: 150, easing: Easing.out(Easing.cubic) }),
        ),
      );
      cancelAnimation(trackFade);
      trackFade.set(0.42);
      trackFade.set(withTiming(1, { duration: 190, easing: Easing.out(Easing.cubic) }));
    }
    prevTrackIdRef.current = nextId;
    return () => {
      cancelAnimation(switchPulse);
      cancelAnimation(trackFade);
    };
  }, [currentTrack?.id, switchPulse, trackFade]);

  useEffect(() => {
    if (isPlaying) {
      snoopyBob.set(
        withRepeat(
          withSequence(
            withTiming(-3, { duration: 520, easing: Easing.inOut(Easing.ease) }),
            withTiming(0, { duration: 520, easing: Easing.inOut(Easing.ease) }),
          ),
          -1,
          false,
        ),
      );
    } else {
      cancelAnimation(snoopyBob);
      snoopyBob.set(withTiming(0, { duration: 180 }));
    }
    return () => cancelAnimation(snoopyBob);
  }, [isPlaying, snoopyBob]);

  const animatedCardStyle = useAnimatedStyle(() => {
    const pullScale = interpolate(
      translateY.value,
      [-110, 0],
      [1.03, 1],
      Extrapolation.CLAMP,
    );
    const pullOpacity = interpolate(
      translateY.value,
      [-120, -24, 0],
      [0.86, 0.98, 1],
      Extrapolation.CLAMP,
    );
    return {
      opacity: pullOpacity,
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { scale: hoverScale.value * switchPulse.value * pressScale.value * pullScale },
      ],
    };
  });

  const snoopyBobStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: snoopyBob.value }],
  }));

  const trackContentStyle = useAnimatedStyle(() => ({
    opacity: trackFade.value,
    transform: [
      { translateX: interpolate(trackFade.value, [0.42, 1], [6, 0], Extrapolation.CLAMP) },
    ],
  }));

  if (!currentTrack) {
    return null;
  }

  const isInTabs = segments[0] === '(tabs)';
  const bottomOffset = isInTabs
    ? TAB_BAR_HEIGHT + Math.max(insets.bottom, 6) + 8
    : Math.max(insets.bottom, 10) + 8;
  const artworkSource = resolveArtworkSource(currentTrack.artwork);

  const panGesture = Gesture.Pan()
    .minDistance(8)
    .onBegin(() => {
      dragAxis.set(0);
      isOpening.set(0);
    })
    .onUpdate((event) => {
      if (dragAxis.value === 0) {
        if (
          event.translationY < -6 &&
          Math.abs(event.translationY) >= Math.abs(event.translationX)
        ) {
          dragAxis.set(2);
          pressScale.set(withTiming(1, { duration: 90 }));
        } else if (
          Math.abs(event.translationX) > 8 &&
          Math.abs(event.translationX) > Math.abs(event.translationY)
        ) {
          dragAxis.set(1);
          pressScale.set(withTiming(1, { duration: 90 }));
        }
      }

      if (dragAxis.value === 2) {
        const lift =
          event.translationY <= 0
            ? Math.max(-130, event.translationY * 0.78)
            : Math.min(10, event.translationY * 0.15);
        translateY.set(lift);
      } else if (dragAxis.value === 1) {
        translateX.set(Math.max(-90, Math.min(90, event.translationX * 0.65)));
      }
    })
    .onEnd((event) => {
      if (dragAxis.value === 2) {
        if (event.translationY < -32 || event.velocityY < -380) {
          isOpening.set(1);
          translateY.set(
            withTiming(-84, { duration: 110, easing: Easing.out(Easing.cubic) }),
          );
          scheduleOnRN(handleOpenWithHaptic);
        } else {
          translateY.set(withSpring(0, { damping: 18, stiffness: 260 }));
        }
      } else if (dragAxis.value === 1) {
        if (event.translationX < -55 || event.velocityX < -500) {
          scheduleOnRN(playNext, true);
        } else if (event.translationX > 55 || event.velocityX > 500) {
          scheduleOnRN(playPrevious);
        }
        translateX.set(withSpring(0, { damping: 18, stiffness: 260 }));
      }
    })
    .onFinalize(() => {
      dragAxis.set(0);
      if (isOpening.value === 0) {
        translateX.set(withSpring(0, { damping: 18, stiffness: 260 }));
        translateY.set(withSpring(0, { damping: 18, stiffness: 260 }));
      }
    });

  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      exiting={FadeOutDown.duration(180)}
      style={[styles.wrapper, { bottom: bottomOffset }]}>
      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[
            styles.dragContainer,
            Platform.OS === 'web' && styles.webGestureSurface,
            animatedCardStyle,
          ]}>
          <Animated.View pointerEvents="none" style={[styles.peekingSnoopy, snoopyBobStyle]}>
            <Image
              source={isPlaying ? SNOOPY_HEADPHONES : SNOOPY_SLEEP}
              style={styles.peekingSnoopyImg}
              contentFit="contain"
            />
          </Animated.View>
          <View style={[styles.card, isPlaying && styles.cardPlaying]}>
            <View pointerEvents="none" style={styles.grabHandle} />
            {Platform.OS === 'ios' && (
              <BlurView intensity={75} tint="light" style={StyleSheet.absoluteFill} />
            )}
            <LinearGradient
              colors={
                Platform.OS === 'ios'
                  ? ['rgba(255, 255, 255, 0.88)', 'rgba(225, 242, 255, 0.86)']
                  : ['rgba(255, 255, 255, 0.97)', 'rgba(232, 246, 255, 0.97)']
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />

            <Pressable
              onPress={openPlayer}
              onLongPress={handleOpenWithHaptic}
              delayLongPress={240}
              onPressIn={() => pressScale.set(withSpring(0.972, { damping: 18, stiffness: 320 }))}
              onPressOut={() => pressScale.set(withSpring(1, { damping: 16, stiffness: 260 }))}
              onHoverIn={
                Platform.OS === 'web'
                  ? () => hoverScale.set(withSpring(1.012, { damping: 16, stiffness: 280 }))
                  : undefined
              }
              onHoverOut={
                Platform.OS === 'web'
                  ? () => hoverScale.set(withSpring(1, { damping: 16, stiffness: 260 }))
                  : undefined
              }
              style={[styles.mainPress, Platform.OS === 'web' && styles.webCursor]}>
              <Animated.View style={[styles.artworkWrap, trackContentStyle]}>
                {artworkSource ? (
                  <Image
                    source={artworkSource}
                    style={styles.artwork}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    recyclingKey={currentTrack.id}
                    transition={0}
                  />
                ) : (
                  <View
                    style={[styles.artworkFallback, { backgroundColor: currentTrack.accentColor }]}>
                    <SymbolView
                      name={{ ios: 'music.note', android: 'music_note', web: 'music_note' }}
                      size={18}
                      tintColor="#FFFFFF"
                    />
                  </View>
                )}
              </Animated.View>

              <Animated.View style={[styles.info, trackContentStyle]}>
                <Text style={styles.title} numberOfLines={1}>
                  {currentTrack.title}
                </Text>
                <Text style={styles.subtitle} numberOfLines={1}>
                  {currentTrack.artist}
                </Text>
              </Animated.View>
            </Pressable>

            <View style={styles.controls}>
              <HeartButton track={currentTrack} size={20} inactiveColor={CloudberryColors.textSecondary} />

              <SpringPressable
                onPress={togglePlayPause}
                hitSlop={10}
                hoverScale={1.15}
                scaleTo={0.86}
                accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
                style={styles.playBtn}>
                {isBuffering ? (
                  <ActivityIndicator size="small" color={CloudberryColors.primaryBright} />
                ) : (
                  <SymbolView
                    name={
                      isPlaying
                        ? { ios: 'pause.fill', android: 'pause', web: 'pause' }
                        : { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }
                    }
                    size={20}
                    tintColor={CloudberryColors.text}
                  />
                )}
              </SpringPressable>

              <SpringPressable
                onPress={() => playNext(true)}
                hitSlop={10}
                hoverScale={1.15}
                scaleTo={0.86}
                accessibilityLabel="Next track"
                style={styles.nextBtn}>
                <SymbolView
                  name={{ ios: 'forward.end.fill', android: 'skip_next', web: 'skip_next' }}
                  size={18}
                  tintColor={CloudberryColors.textSecondary}
                />
              </SpringPressable>
            </View>

            <MiniPlayerProgressBar />
          </View>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
});

export function MiniPlayer() {
  const { currentTrackId } = usePlayerState();
  const { isPlayerExpanded } = usePlayerUI();

  if (!currentTrackId || isPlayerExpanded) {
    return null;
  }

  return <MiniPlayerCard />;
}

const styles = StyleSheet.create({
  webCursor: {
    cursor: 'pointer' as never,
  },
  wrapper: {
    position: 'absolute',
    left: Spacing.two,
    right: Spacing.two,
    zIndex: 40,
    overflow: 'visible',
  },
  dragContainer: {
    overflow: 'visible',
  },
  webGestureSurface: {
    touchAction: 'none' as never,
    userSelect: 'none' as never,
  },
  grabHandle: {
    position: 'absolute',
    top: 4,
    left: '50%',
    marginLeft: -15,
    width: 30,
    height: 3,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(28, 126, 214, 0.22)',
    zIndex: 3,
  },
  peekingSnoopy: {
    position: 'absolute',
    top: -24,
    right: 16,
    width: 42,
    height: 32,
    zIndex: 2,
  },
  peekingSnoopyImg: {
    width: '100%',
    height: '100%',
  },
  card: {
    height: MINI_PLAYER_HEIGHT,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.two,
    overflow: 'hidden',
    shadowColor: '#1C7ED6',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
  },
  cardPlaying: {
    borderColor: 'rgba(56, 152, 236, 0.5)',
  },
  mainPress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    height: '100%',
  },
  artworkWrap: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
    overflow: 'hidden',
    backgroundColor: CloudberryColors.surfaceHighlight,
  },
  artwork: {
    width: 44,
    height: 44,
  },
  artworkFallback: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.text,
    fontSize: 13.5,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontFamily: FontFamily.medium,
    color: CloudberryColors.textSecondary,
    fontSize: 12,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: Spacing.two,
    paddingRight: Spacing.half,
  },
  playBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    backgroundColor: 'rgba(56, 152, 236, 0.14)',
  },
  progressFill: {
    height: '100%',
  },
});
