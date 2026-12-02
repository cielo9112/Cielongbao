import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { EqualizerBars } from '@/components/EqualizerBars';
import { HeartButton } from '@/components/HeartButton';
import { CloudberryColors, FontFamily, formatTime, Radius, Spacing } from '@/constants/theme';
import { usePlayer } from '@/context/PlayerContext';
import type { Track } from '@/types/music';

type TrackRowProps = {
  track: Track;
  index?: number;
  showArtwork?: boolean;
  onPress: () => void;
  onMorePress?: () => void;
};

export function TrackRow({
  track,
  index,
  showArtwork = true,
  onPress,
  onMorePress,
}: TrackRowProps) {
  const { currentTrack, isPlaying, openTrackMenu } = usePlayer();
  const isCurrent = currentTrack?.id === track.id;

  const scale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const hoverOpacity = useSharedValue(0);

  const rowAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { translateX: translateX.value }],
  }));

  const hoverPlayStyle = useAnimatedStyle(() => ({
    opacity: hoverOpacity.value,
  }));

  const handleHoverIn = () => {
    translateX.set(withSpring(4, { damping: 18, stiffness: 280 }));
    hoverOpacity.set(withTiming(1, { duration: 140 }));
  };

  const handleHoverOut = () => {
    translateX.set(withSpring(0, { damping: 18, stiffness: 280 }));
    hoverOpacity.set(withTiming(0, { duration: 140 }));
  };

  const handlePressIn = () => {
    scale.set(withSpring(0.98, { damping: 14, stiffness: 340 }));
  };

  const handlePressOut = () => {
    scale.set(withSpring(1, { damping: 14, stiffness: 280 }));
  };

  return (
    <Pressable
      onPress={onPress}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={Platform.OS === 'web' ? styles.webCursor : undefined}>
      <Animated.View style={[styles.row, isCurrent && styles.rowActive, rowAnimStyle]}>
        {typeof index === 'number' && (
          <View style={styles.indexSlot}>
            {isCurrent ? (
              <EqualizerBars isPlaying={isPlaying} size={13} />
            ) : (
              <Text style={styles.indexText}>{index + 1}</Text>
            )}
          </View>
        )}

        {showArtwork && (
          <View style={styles.artworkWrap}>
            {track.artwork ? (
              <Image source={{ uri: track.artwork }} style={styles.artwork} contentFit="cover" />
            ) : (
              <View style={[styles.artworkFallback, { backgroundColor: track.accentColor }]}>
                <SymbolView
                  name={{ ios: 'music.note', android: 'music_note', web: 'music_note' }}
                  size={20}
                  tintColor="#FFFFFF"
                />
              </View>
            )}
            {isCurrent && typeof index !== 'number' ? (
              <View style={styles.artworkOverlay}>
                <EqualizerBars isPlaying={isPlaying} size={14} color="#FFFFFF" />
              </View>
            ) : (
              <Animated.View style={[styles.artworkOverlay, hoverPlayStyle]} pointerEvents="none">
                <SymbolView
                  name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
                  size={18}
                  tintColor="#FFFFFF"
                />
              </Animated.View>
            )}
          </View>
        )}

        <View style={styles.meta}>
          <Text style={[styles.title, isCurrent && styles.titleActive]} numberOfLines={1}>
            {track.title}
          </Text>
          <Text style={styles.artist} numberOfLines={1}>
            {track.artist}
            {track.durationSec > 0 ? ` • ${formatTime(track.durationSec)}` : ''}
          </Text>
        </View>

        <View style={styles.actions}>
          <HeartButton track={track} size={18} />
          <Pressable
            onPress={(e) => {
              e?.stopPropagation?.();
              (onMorePress ?? (() => openTrackMenu(track)))();
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`More options for ${track.title}`}
            style={({ pressed }) => pressed && styles.iconPressed}>
            <SymbolView
              name={{ ios: 'ellipsis', android: 'more_vert', web: 'more_vert' }}
              size={18}
              tintColor={CloudberryColors.textSecondary}
            />
          </Pressable>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  webCursor: {
    cursor: 'pointer' as never,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.md,
    gap: Spacing.two,
  },
  rowActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1,
    borderColor: CloudberryColors.border,
  },
  indexSlot: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexText: {
    fontFamily: FontFamily.semibold,
    color: CloudberryColors.textMuted,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  artworkWrap: {
    width: 48,
    height: 48,
    borderRadius: Radius.sm,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: CloudberryColors.surfaceHighlight,
  },
  artwork: {
    width: 48,
    height: 48,
  },
  artworkFallback: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artworkOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(17, 34, 58, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: FontFamily.semibold,
    color: CloudberryColors.text,
    fontSize: 15,
    letterSpacing: -0.2,
  },
  titleActive: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.primaryBright,
  },
  artist: {
    fontFamily: FontFamily.medium,
    color: CloudberryColors.textSecondary,
    fontSize: 12.5,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingLeft: Spacing.one,
  },
  iconPressed: {
    opacity: 0.6,
    transform: [{ scale: 0.9 }],
  },
});
