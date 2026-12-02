import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { CloudberryColors } from '@/constants/theme';

type EqualizerBarsProps = {
  isPlaying: boolean;
  color?: string;
  size?: number;
};

function AnimatedBar({
  isPlaying,
  delayMs,
  minHeight,
  maxHeight,
  durationMs,
  width,
  color,
}: {
  isPlaying: boolean;
  delayMs: number;
  minHeight: number;
  maxHeight: number;
  durationMs: number;
  width: number;
  color: string;
}) {
  const height = useSharedValue(minHeight);

  useEffect(() => {
    if (isPlaying) {
      height.value = withDelay(
        delayMs,
        withRepeat(
          withSequence(
            withTiming(maxHeight, { duration: durationMs, easing: Easing.inOut(Easing.ease) }),
            withTiming(minHeight, { duration: durationMs, easing: Easing.inOut(Easing.ease) }),
          ),
          -1,
          true,
        ),
      );
    } else {
      cancelAnimation(height);
      height.value = withTiming(minHeight, { duration: 180 });
    }
    return () => cancelAnimation(height);
  }, [delayMs, durationMs, height, isPlaying, maxHeight, minHeight]);

  const animatedStyle = useAnimatedStyle(() => ({
    height: height.value,
  }));

  return (
    <Animated.View
      style={[
        styles.bar,
        {
          width,
          backgroundColor: color,
        },
        animatedStyle,
      ]}
    />
  );
}

export function EqualizerBars({
  isPlaying,
  color = CloudberryColors.primaryBright,
  size = 14,
}: EqualizerBarsProps) {
  const barWidth = Math.max(2, Math.round(size / 5));

  return (
    <View style={[styles.container, { height: size, width: size }]}>
      <AnimatedBar
        isPlaying={isPlaying}
        delayMs={0}
        minHeight={size * 0.25}
        maxHeight={size * 0.95}
        durationMs={340}
        width={barWidth}
        color={color}
      />
      <AnimatedBar
        isPlaying={isPlaying}
        delayMs={110}
        minHeight={size * 0.35}
        maxHeight={size}
        durationMs={290}
        width={barWidth}
        color={color}
      />
      <AnimatedBar
        isPlaying={isPlaying}
        delayMs={200}
        minHeight={size * 0.2}
        maxHeight={size * 0.85}
        durationMs={380}
        width={barWidth}
        color={color}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  bar: {
    borderRadius: 2,
  },
});
