import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { type GestureResponderEvent, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { CloudberryColors } from '@/constants/theme';
import { useLikedTracks } from '@/context/LibraryContext';
import { usePlayerActions } from '@/context/PlayerContext';
import type { Track } from '@/types/music';

const HEART_PATH =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

function HeartBurstEffect({ size }: { size: number }) {
  const burst = useSharedValue(0);

  useEffect(() => {
    burst.set(0);
    burst.set(withTiming(1, { duration: 480, easing: Easing.out(Easing.cubic) }));
  }, [burst]);

  const ringAnimStyle = useAnimatedStyle(() => {
    const p = burst.value;
    const opacity = p === 0 || p >= 0.99 ? 0 : (1 - p) * 0.72;
    return {
      opacity,
      transform: [{ scale: 0.7 + p * 1.15 }],
    };
  });

  const sparkTRStyle = useAnimatedStyle(() => {
    const p = burst.value;
    const opacity = p === 0 || p >= 0.98 ? 0 : p < 0.25 ? p * 4 : (1 - p) * 1.3;
    const dist = size * 0.72 * p;
    return {
      opacity: Math.max(0, Math.min(1, opacity)),
      transform: [{ translateX: dist }, { translateY: -dist }, { scale: 1 - p * 0.45 }],
    };
  });

  const sparkTLStyle = useAnimatedStyle(() => {
    const p = burst.value;
    const opacity = p === 0 || p >= 0.98 ? 0 : p < 0.25 ? p * 4 : (1 - p) * 1.3;
    const dist = size * 0.72 * p;
    return {
      opacity: Math.max(0, Math.min(1, opacity)),
      transform: [{ translateX: -dist }, { translateY: -dist }, { scale: 1 - p * 0.45 }],
    };
  });

  const sparkBRStyle = useAnimatedStyle(() => {
    const p = burst.value;
    const opacity = p === 0 || p >= 0.98 ? 0 : p < 0.25 ? p * 4 : (1 - p) * 1.3;
    const dist = size * 0.68 * p;
    return {
      opacity: Math.max(0, Math.min(1, opacity)),
      transform: [{ translateX: dist }, { translateY: dist }, { scale: 1 - p * 0.45 }],
    };
  });

  const sparkBLStyle = useAnimatedStyle(() => {
    const p = burst.value;
    const opacity = p === 0 || p >= 0.98 ? 0 : p < 0.25 ? p * 4 : (1 - p) * 1.3;
    const dist = size * 0.68 * p;
    return {
      opacity: Math.max(0, Math.min(1, opacity)),
      transform: [{ translateX: -dist }, { translateY: dist }, { scale: 1 - p * 0.45 }],
    };
  });

  const sparkSize = Math.max(4, Math.round(size * 0.22));
  const sparkOffset = (size - sparkSize) / 2;

  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.pulseRing,
          { width: size, height: size, borderRadius: size / 2 },
          ringAnimStyle,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.sparkDot,
          {
            width: sparkSize,
            height: sparkSize,
            borderRadius: sparkSize / 2,
            left: sparkOffset,
            top: sparkOffset,
          },
          sparkTRStyle,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.sparkDot,
          styles.sparkDotAlt,
          {
            width: sparkSize,
            height: sparkSize,
            borderRadius: sparkSize / 2,
            left: sparkOffset,
            top: sparkOffset,
          },
          sparkTLStyle,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.sparkDot,
          styles.sparkDotAlt,
          {
            width: sparkSize,
            height: sparkSize,
            borderRadius: sparkSize / 2,
            left: sparkOffset,
            top: sparkOffset,
          },
          sparkBRStyle,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.sparkDot,
          {
            width: sparkSize,
            height: sparkSize,
            borderRadius: sparkSize / 2,
            left: sparkOffset,
            top: sparkOffset,
          },
          sparkBLStyle,
        ]}
      />
    </>
  );
}

type HeartButtonProps = {
  track: Track;
  size?: number;
  inactiveColor?: string;
};

export const HeartButton = memo(function HeartButton({
  track,
  size = 20,
  inactiveColor = CloudberryColors.textSecondary,
}: HeartButtonProps) {
  const { isLiked, toggleLike } = useLikedTracks();
  const { showToast } = usePlayerActions();
  const liked = isLiked(track.id);
  const prevLikedRef = useRef(liked);

  const [burstKey, setBurstKey] = useState(0);
  const [keepFillMounted, setKeepFillMounted] = useState(liked);
  const burstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const drainTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scale = useSharedValue(1);
  const fillLevel = useSharedValue(liked ? 1 : 0);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
      if (drainTimerRef.current) clearTimeout(drainTimerRef.current);
      cancelAnimation(scale);
      cancelAnimation(fillLevel);
    };
  }, [fillLevel, scale]);

  useEffect(() => {
    const wasLiked = prevLikedRef.current;
    prevLikedRef.current = liked;

    if (liked && !wasLiked) {
      if (drainTimerRef.current) clearTimeout(drainTimerRef.current);
      if (burstTimerRef.current) clearTimeout(burstTimerRef.current);

      const t = setTimeout(() => {
        setKeepFillMounted(true);
        setBurstKey((k) => k + 1);
      }, 0);

      fillLevel.set(withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) }));
      cancelAnimation(scale);
      scale.set(
        withSequence(
          withTiming(0.88, { duration: 60 }),
          withTiming(1.18, { duration: 130, easing: Easing.out(Easing.cubic) }),
          withTiming(1, { duration: 150, easing: Easing.out(Easing.cubic) }),
        ),
      );
      burstTimerRef.current = setTimeout(() => {
        setBurstKey(0);
      }, 520);

      return () => clearTimeout(t);
    }

    if (!liked && wasLiked) {
      fillLevel.set(withTiming(0, { duration: 220, easing: Easing.in(Easing.cubic) }));
      cancelAnimation(scale);
      scale.set(
        withSequence(
          withTiming(0.88, { duration: 65 }),
          withTiming(1, { duration: 135, easing: Easing.out(Easing.cubic) }),
        ),
      );
      if (drainTimerRef.current) clearTimeout(drainTimerRef.current);
      drainTimerRef.current = setTimeout(() => {
        setKeepFillMounted(false);
      }, 240);
      return;
    }

    fillLevel.set(liked ? 1 : 0);
    scale.set(1);
  }, [fillLevel, liked, scale]);

  const heartAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const fillClipStyle = useAnimatedStyle(() => ({
    height: fillLevel.value * size,
  }));

  const handlePress = useCallback(
    (event?: GestureResponderEvent) => {
      event?.stopPropagation?.();
      const nextLiked = !liked;
      toggleLike(track);
      showToast(nextLiked ? 'Saved to Liked Songs' : 'Removed from Liked Songs');
    },
    [liked, showToast, toggleLike, track],
  );

  return (
    <Pressable
      onPress={handlePress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
      style={[styles.btn, Platform.OS === 'web' && styles.webCursor]}>
      <View style={{ width: size, height: size }}>
        {burstKey > 0 ? <HeartBurstEffect key={burstKey} size={size} /> : null}

        <Animated.View style={[{ width: size, height: size }, heartAnimStyle]}>
          <Svg width={size} height={size} viewBox="0 0 24 24">
            <Path
              d={HEART_PATH}
              fill="none"
              stroke={liked ? CloudberryColors.primaryBright : inactiveColor}
              strokeWidth={1.75}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>

          {liked || keepFillMounted ? (
            <Animated.View pointerEvents="none" style={[styles.fillClip, { width: size }, fillClipStyle]}>
              <View style={[styles.fillInner, { width: size, height: size }]}>
                <Svg width={size} height={size} viewBox="0 0 24 24">
                  <Path
                    d={HEART_PATH}
                    fill={CloudberryColors.primaryBright}
                    stroke="none"
                  />
                </Svg>
              </View>
            </Animated.View>
          ) : null}
        </Animated.View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  webCursor: {
    cursor: 'pointer' as never,
  },
  pulseRing: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: CloudberryColors.primaryBright,
  },
  sparkDot: {
    position: 'absolute',
    backgroundColor: CloudberryColors.primaryBright,
  },
  sparkDotAlt: {
    backgroundColor: CloudberryColors.primary,
  },
  fillClip: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  fillInner: {
    position: 'absolute',
    left: 0,
    bottom: 0,
  },
});
