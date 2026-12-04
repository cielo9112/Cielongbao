import { memo, useEffect } from 'react';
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
  minScale,
  maxScale,
  durationMs,
  width,
  height,
  color,
}: {
  isPlaying: boolean;
  delayMs: number;
  minScale: number;
  maxScale: number;
  durationMs: number;
  width: number;
  height: number;
  color: string;
}) {
  const scaleY = useSharedValue(minScale);

  useEffect(() => {
    if (isPlaying) {
      scaleY.set(
        withDelay(
          delayMs,
          withRepeat(
            withSequence(
              withTiming(maxScale, { duration: durationMs, easing: Easing.inOut(Easing.ease) }),
              withTiming(minScale, { duration: durationMs, easing: Easing.inOut(Easing.ease) }),
            ),
            -1,
            false,
          ),
        ),
      );
    } else {
      cancelAnimation(scaleY);
      scaleY.set(withTiming(minScale, { duration: 180 }));
    }
    return () => cancelAnimation(scaleY);
  }, [delayMs, durationMs, isPlaying, maxScale, minScale, scaleY]);

  const animatedStyle = useAnimatedStyle(() => {
    const s = scaleY.value;
    return {
      transform: [
        { translateY: ((1 - s) * height) / 2 },
        { scaleY: s },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.bar,
        {
          width,
          height,
          backgroundColor: color,
        },
        animatedStyle,
      ]}
    />
  );
}

export const EqualizerBars = memo(function EqualizerBars({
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
        minScale={0.25}
        maxScale={0.95}
        durationMs={340}
        width={barWidth}
        height={size}
        color={color}
      />
      <AnimatedBar
        isPlaying={isPlaying}
        delayMs={110}
        minScale={0.35}
        maxScale={1}
        durationMs={290}
        width={barWidth}
        height={size}
        color={color}
      />
      <AnimatedBar
        isPlaying={isPlaying}
        delayMs={200}
        minScale={0.2}
        maxScale={0.85}
        durationMs={380}
        width={barWidth}
        height={size}
        color={color}
      />
    </View>
  );
});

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
