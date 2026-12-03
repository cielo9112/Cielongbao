import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Path, Stop } from 'react-native-svg';

const HEART_PATH =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

type SparkSpec = {
  dx: number;
  dy: number;
  size: number;
  color: string;
};

const SPARKS: readonly SparkSpec[] = [
  { dx: -36, dy: -40, size: 5, color: '#60A5FA' },
  { dx: 34, dy: -38, size: 6, color: '#3898EC' },
  { dx: 44, dy: -6, size: 4, color: '#BAE6FD' },
  { dx: -44, dy: 4, size: 5, color: '#3898EC' },
  { dx: -14, dy: -52, size: 4, color: '#BAE6FD' },
  { dx: 28, dy: 28, size: 5, color: '#60A5FA' },
];

function BurstSpark({
  spec,
  progress,
}: {
  spec: SparkSpec;
  progress: SharedValue<number>;
}) {
  const animStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const opacity =
      p < 0.08 ? 0 : p < 0.28 ? (p - 0.08) / 0.2 : Math.max(0, 1 - (p - 0.28) / 0.72);
    const scale = p < 0.3 ? 0.5 + p * 2 : Math.max(0.2, 1.1 - (p - 0.3) * 1.1);
    return {
      opacity,
      transform: [
        { translateX: spec.dx * p },
        { translateY: spec.dy * p - 10 * p },
        { scale },
      ],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.sparkDot,
        {
          width: spec.size,
          height: spec.size,
          borderRadius: spec.size / 2,
          backgroundColor: spec.color,
        },
        animStyle,
      ]}
    />
  );
}

export const DoubleTapHeartBurst = memo(function DoubleTapHeartBurst() {
  const heartScale = useSharedValue(0.28);
  const heartRotate = useSharedValue(-8);
  const heartTranslateY = useSharedValue(10);
  const heartOpacity = useSharedValue(0);
  const burstProgress = useSharedValue(0);

  useEffect(() => {
    heartScale.set(
      withSequence(
        withSpring(1.16, { damping: 10, stiffness: 340 }),
        withSpring(1, { damping: 14, stiffness: 260 }),
        withDelay(170, withTiming(1.18, { duration: 220, easing: Easing.out(Easing.cubic) })),
      ),
    );
    heartRotate.set(withSpring(0, { damping: 12, stiffness: 260 }));
    heartTranslateY.set(
      withSequence(
        withSpring(0, { damping: 14, stiffness: 260 }),
        withDelay(190, withTiming(-24, { duration: 240, easing: Easing.out(Easing.cubic) })),
      ),
    );
    heartOpacity.set(
      withSequence(
        withTiming(1, { duration: 80 }),
        withDelay(260, withTiming(0, { duration: 240, easing: Easing.in(Easing.cubic) })),
      ),
    );
    burstProgress.set(withTiming(1, { duration: 560, easing: Easing.out(Easing.cubic) }));

    return () => {
      cancelAnimation(heartScale);
      cancelAnimation(heartRotate);
      cancelAnimation(heartTranslateY);
      cancelAnimation(heartOpacity);
      cancelAnimation(burstProgress);
    };
  }, [burstProgress, heartOpacity, heartRotate, heartScale, heartTranslateY]);

  const heartAnimStyle = useAnimatedStyle(() => ({
    opacity: heartOpacity.value,
    transform: [
      { translateY: heartTranslateY.value },
      { scale: heartScale.value },
      { rotate: `${heartRotate.value}deg` },
    ],
  }));

  const ringAnimStyle = useAnimatedStyle(() => {
    const p = burstProgress.value;
    return {
      opacity: (1 - p) * 0.7,
      transform: [{ scale: 0.65 + p * 1.1 }],
    };
  });

  return (
    <View pointerEvents="none" style={styles.overlay}>
      <Animated.View pointerEvents="none" style={[styles.shimmerRing, ringAnimStyle]} />

      {SPARKS.map((spec, index) => (
        <BurstSpark key={index} spec={spec} progress={burstProgress} />
      ))}

      <Animated.View pointerEvents="none" style={heartAnimStyle}>
        <Svg width={68} height={68} viewBox="0 0 24 26">
          <Defs>
            <SvgLinearGradient id="doubleTapHeartGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#4DA8F7" />
              <Stop offset="100%" stopColor="#1C7ED6" />
            </SvgLinearGradient>
          </Defs>
          <Path d={HEART_PATH} fill="rgba(17, 34, 58, 0.18)" y={1.1} />
          <Path d={HEART_PATH} fill="url(#doubleTapHeartGrad)" />
        </Svg>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shimmerRing: {
    position: 'absolute',
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    borderColor: 'rgba(56, 152, 236, 0.55)',
  },
  sparkDot: {
    position: 'absolute',
  },
});
