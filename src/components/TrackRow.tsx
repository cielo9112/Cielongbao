import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { memo, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { EqualizerBars } from '@/components/EqualizerBars';
import { HeartButton } from '@/components/HeartButton';
import { CloudberryColors, FontFamily, formatTime, Radius, Spacing } from '@/constants/theme';
import { usePlayerActions } from '@/context/PlayerContext';
import type { Track } from '@/types/music';
import { preloadTrackAudio } from '@/utils/audioPreload';

export const TRACK_ROW_HEIGHT = 68;

type TrackRowProps = {
  track: Track;
  index?: number;
  isCurrent?: boolean;
  isPlaying?: boolean;
  showArtwork?: boolean;
  accentColor?: string;
  activeBorderColor?: string;
  onPress?: () => void;
  onPressTrack?: (track: Track) => void;
  onMorePress?: () => void;
};

export const TrackRow = memo(function TrackRow({
  track,
  index,
  isCurrent = false,
  isPlaying = false,
  showArtwork = true,
  accentColor,
  activeBorderColor,
  onPress,
  onPressTrack,
  onMorePress,
}: TrackRowProps) {
  const { openTrackMenu } = usePlayerActions();
  const [webHovered, setWebHovered] = useState(false);

  const activeProgress = useSharedValue(isCurrent ? 1 : 0);
  const pressScale = useSharedValue(1);

  useEffect(() => {
    activeProgress.set(
      withTiming(isCurrent ? 1 : 0, {
        duration: isCurrent ? 220 : 180,
        easing: Easing.out(Easing.cubic),
      }),
    );
    return () => {
      cancelAnimation(activeProgress);
      cancelAnimation(pressScale);
    };
  }, [activeProgress, isCurrent, pressScale]);

  const rowScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const activeBgStyle = useAnimatedStyle(() => ({
    opacity: activeProgress.value,
    transform: [{ scale: interpolate(activeProgress.value, [0, 1], [0.97, 1]) }],
  }));

  const artworkScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(activeProgress.value, [0, 1], [1, 1.045]) }],
  }));

  const handleRowPress = () => {
    if (onPressTrack) {
      onPressTrack(track);
    } else {
      onPress?.();
    }
  };

  return (
    <Animated.View style={rowScaleStyle}>
      <Pressable
        onPress={handleRowPress}
        onPressIn={() => {
          pressScale.set(withSpring(0.975, { damping: 14, stiffness: 360 }));
          preloadTrackAudio(track);
        }}
        onPressOut={() => {
          pressScale.set(withSpring(1, { damping: 14, stiffness: 280 }));
        }}
        onHoverIn={
          Platform.OS === 'web'
            ? () => {
                setWebHovered(true);
                preloadTrackAudio(track);
              }
            : undefined
        }
        onHoverOut={Platform.OS === 'web' ? () => setWebHovered(false) : undefined}
        style={[
          styles.row,
          webHovered && !isCurrent && styles.rowHovered,
          Platform.OS === 'web' && styles.webCursor,
        ]}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.rowActiveBg,
            activeBorderColor ? { borderColor: activeBorderColor } : null,
            activeBgStyle,
          ]}
        />

        {typeof index === 'number' && (
          <View style={styles.indexSlot}>
            {isCurrent ? (
              <Animated.View key="eq" entering={ZoomIn.duration(180)}>
                <EqualizerBars
                  isPlaying={isPlaying}
                  size={13}
                  color={accentColor ?? CloudberryColors.primaryBright}
                />
              </Animated.View>
            ) : (
              <Animated.Text key="idx" entering={FadeIn.duration(160)} style={styles.indexText}>
                {index + 1}
              </Animated.Text>
            )}
          </View>
        )}

        {showArtwork && (
          <Animated.View style={[styles.artworkWrap, artworkScaleStyle]}>
            {track.artwork ? (
              <Image
                source={{ uri: track.artwork }}
                style={styles.artwork}
                contentFit="cover"
                cachePolicy="memory-disk"
                recyclingKey={track.id}
                transition={0}
              />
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
            ) : webHovered ? (
              <View style={styles.artworkOverlay} pointerEvents="none">
                <SymbolView
                  name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
                  size={18}
                  tintColor="#FFFFFF"
                />
              </View>
            ) : null}
          </Animated.View>
        )}

        <View style={styles.meta}>
          <Text
            style={[
              styles.title,
              isCurrent && styles.titleActive,
              isCurrent && accentColor ? { color: accentColor } : null,
            ]}
            numberOfLines={1}>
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
              if (onMorePress) {
                onMorePress();
              } else {
                openTrackMenu(track);
              }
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
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  webCursor: {
    cursor: 'pointer' as never,
  },
  row: {
    position: 'relative',
    height: TRACK_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.md,
    gap: Spacing.two,
  },
  rowHovered: {
    backgroundColor: 'rgba(255, 255, 255, 0.48)',
  },
  rowActiveBg: {
    ...StyleSheet.absoluteFill,
    borderRadius: Radius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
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
