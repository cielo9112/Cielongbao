import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { memo, useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { CloudberryGradients } from '@/constants/theme';

const SNOOPY_CLOUD = require('@/assets/images/snoopy-cloud.png');
const SNOOPY_HEADPHONES = require('@/assets/images/snoopy-headphones.png');
const SNOOPY_HUG = require('@/assets/images/snoopy-hug.png');
const SNOOPY_THINK = require('@/assets/images/snoopy-think.png');

type BackdropVariant = 'home' | 'search' | 'library' | 'detail';

type BlueOmbreBackdropProps = {
  variant?: BackdropVariant;
  accentTint?: string;
  customGradient?: readonly [string, string, string, string, string];
  hideSnoopy?: boolean;
};

const FloatingSnoopyBackdrop = memo(function FloatingSnoopyBackdrop({
  variant,
}: {
  variant: BackdropVariant;
}) {
  const driftY = useSharedValue(0);

  useFocusEffect(
    useCallback(() => {
      driftY.set(
        withRepeat(
          withSequence(
            withTiming(-6, { duration: 3400, easing: Easing.inOut(Easing.ease) }),
            withTiming(0, { duration: 3400, easing: Easing.inOut(Easing.ease) }),
          ),
          -1,
          false,
        ),
      );
      return () => {
        cancelAnimation(driftY);
      };
    }, [driftY]),
  );

  const floatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: driftY.value }],
  }));

  if (variant === 'home') {
    return (
      <Animated.View style={[styles.homeSnoopyWrap, floatStyle]}>
        <Image source={SNOOPY_CLOUD} style={styles.homeSnoopy} contentFit="contain" />
      </Animated.View>
    );
  }
  if (variant === 'search') {
    return (
      <Animated.View style={[styles.cornerThinkWrap, floatStyle]}>
        <Image source={SNOOPY_THINK} style={styles.cornerThink} contentFit="contain" />
      </Animated.View>
    );
  }
  if (variant === 'library') {
    return (
      <Animated.View style={[styles.cornerHugWrap, floatStyle]}>
        <Image source={SNOOPY_HUG} style={styles.cornerHug} contentFit="contain" />
      </Animated.View>
    );
  }
  return (
    <Animated.View style={[styles.detailSnoopyWrap, floatStyle]}>
      <Image source={SNOOPY_HEADPHONES} style={styles.detailSnoopy} contentFit="contain" />
    </Animated.View>
  );
});

export const BlueOmbreBackdrop = memo(function BlueOmbreBackdrop({
  variant = 'home',
  accentTint,
  customGradient,
  hideSnoopy = false,
}: BlueOmbreBackdropProps) {
  const gradientColors =
    customGradient ??
    (accentTint
      ? (['#FFFFFF', '#F3F9FF', accentTint, '#8CC8FA'] as const)
      : CloudberryGradients.appBackdrop);

  return (
    <View style={styles.container} pointerEvents="none">
      <LinearGradient
        colors={gradientColors}
        locations={
          customGradient || !accentTint ? [0, 0.25, 0.55, 0.82, 1] : [0, 0.3, 0.7, 1]
        }
        style={StyleSheet.absoluteFill}
      />

      {!hideSnoopy && <FloatingSnoopyBackdrop variant={variant} />}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  homeSnoopyWrap: {
    position: 'absolute',
    top: 66,
    right: 14,
    width: 112,
    height: 52,
    opacity: 0.9,
  },
  homeSnoopy: {
    width: '100%',
    height: '100%',
  },
  cornerThinkWrap: {
    position: 'absolute',
    bottom: 92,
    right: 8,
    width: 164,
    height: 164,
    opacity: 0.26,
  },
  cornerThink: {
    width: '100%',
    height: '100%',
  },
  cornerHugWrap: {
    position: 'absolute',
    bottom: 90,
    right: 10,
    width: 140,
    height: 200,
    opacity: 0.24,
  },
  cornerHug: {
    width: '100%',
    height: '100%',
  },
  detailSnoopyWrap: {
    position: 'absolute',
    top: 52,
    right: 16,
    width: 56,
    height: 68,
    opacity: 0.36,
  },
  detailSnoopy: {
    width: '100%',
    height: '100%',
  },
});
