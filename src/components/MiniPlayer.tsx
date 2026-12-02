import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSegments } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOutDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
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
import { usePlayer } from '@/context/PlayerContext';

export function MiniPlayer() {
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    isPlayerExpanded,
    togglePlayPause,
    playNext,
    playPrevious,
    openPlayer,
  } = usePlayer();
  const segments = useSegments();
  const insets = useSafeAreaInsets();

  const translateX = useSharedValue(0);
  const hoverScale = useSharedValue(1);

  const animatedCardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }, { scale: hoverScale.value }],
  }));

  if (!currentTrack || isPlayerExpanded) {
    return null;
  }

  const isInTabs = segments[0] === '(tabs)';
  const bottomOffset = isInTabs
    ? TAB_BAR_HEIGHT + Math.max(insets.bottom, 6) + 8
    : Math.max(insets.bottom, 10) + 8;

  const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  const panGesture = Gesture.Pan()
    .activeOffsetX([-16, 16])
    .failOffsetY([-12, 12])
    .onUpdate((event) => {
      translateX.set(Math.max(-90, Math.min(90, event.translationX * 0.65)));
    })
    .onEnd((event) => {
      if (event.translationX < -55) {
        scheduleOnRN(playNext, true);
      } else if (event.translationX > 55) {
        scheduleOnRN(playPrevious);
      }
      translateX.set(withSpring(0, { damping: 18, stiffness: 260 }));
    });

  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      exiting={FadeOutDown.duration(180)}
      style={[styles.wrapper, { bottom: bottomOffset }]}>
      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[
            styles.card,
            isPlaying && styles.cardPlaying,
            animatedCardStyle,
          ]}>
          <BlurView intensity={75} tint="light" style={StyleSheet.absoluteFill} />
          <LinearGradient
            colors={['rgba(255, 255, 255, 0.94)', 'rgba(225, 242, 255, 0.92)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />

          <Pressable
            onPress={openPlayer}
            onHoverIn={() => hoverScale.set(withSpring(1.012, { damping: 16, stiffness: 280 }))}
            onHoverOut={() => hoverScale.set(withSpring(1, { damping: 16, stiffness: 260 }))}
            style={[styles.mainPress, Platform.OS === 'web' && styles.webCursor]}>
            <Animated.View key={currentTrack.id} entering={FadeIn.duration(220)} style={styles.artworkWrap}>
              {currentTrack.artwork ? (
                <Image
                  source={{ uri: currentTrack.artwork }}
                  style={styles.artwork}
                  contentFit="cover"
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

            <View style={styles.info}>
              <Text style={styles.title} numberOfLines={1}>
                {currentTrack.title}
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {currentTrack.artist}
              </Text>
            </View>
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
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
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
