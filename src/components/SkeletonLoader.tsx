import { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { CloudberryColors, Radius, Spacing } from '@/constants/theme';

export function SkeletonBox({
  width,
  height,
  borderRadius = Radius.sm,
  style,
}: {
  width: number | `${number}%`;
  height: number;
  borderRadius?: number;
  style?: ViewStyle;
}) {
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.75, { duration: 750, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.35, { duration: 750, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(opacity);
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: CloudberryColors.surfaceElevated,
        },
        style,
        animatedStyle,
      ]}
    />
  );
}

export function HomeSkeleton() {
  return (
    <View style={styles.container}>
      <View style={styles.quickGrid}>
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <SkeletonBox key={idx} width="48.5%" height={54} borderRadius={Radius.sm} />
        ))}
      </View>

      <SkeletonBox width={180} height={22} borderRadius={Radius.sm} />
      <View style={styles.shelfRow}>
        {[0, 1, 2].map((idx) => (
          <View key={idx} style={styles.shelfCard}>
            <SkeletonBox width={144} height={144} borderRadius={Radius.md} />
            <SkeletonBox width={120} height={14} />
            <SkeletonBox width={90} height={12} />
          </View>
        ))}
      </View>

      <SkeletonBox width={160} height={22} borderRadius={Radius.sm} />
      <View style={styles.shelfRow}>
        {[0, 1, 2].map((idx) => (
          <View key={idx} style={styles.shelfCard}>
            <SkeletonBox width={144} height={144} borderRadius={Radius.md} />
            <SkeletonBox width={110} height={14} />
            <SkeletonBox width={80} height={12} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.four,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  shelfRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  shelfCard: {
    gap: Spacing.two,
  },
});
