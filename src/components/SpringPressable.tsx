import * as Haptics from 'expo-haptics';
import { memo, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  type Insets,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

type SpringPressableProps = {
  children: ReactNode;
  hoverOverlay?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  haptic?: boolean;
  scaleTo?: number;
  hoverScale?: number;
  hoverLift?: number;
  hitSlop?: number | Insets;
  containerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

function NativeSpringPressable({
  children,
  onPress,
  onLongPress,
  disabled,
  haptic = false,
  scaleTo = 0.94,
  hitSlop,
  containerStyle,
  style,
  accessibilityLabel,
}: SpringPressableProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (disabled) return;
    scale.set(withSpring(scaleTo, { damping: 13, stiffness: 340 }));
  };

  const handlePressOut = () => {
    scale.set(withSpring(1, { damping: 12, stiffness: 280 }));
  };

  const handlePress = () => {
    if (haptic) {
      Haptics.selectionAsync().catch(() => {});
    }
    onPress?.();
  };

  return (
    <Pressable
      onPress={handlePress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityLabel={accessibilityLabel}
      style={containerStyle}>
      <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>
    </Pressable>
  );
}

function WebSpringPressableCore({
  children,
  onPress,
  onLongPress,
  disabled,
  scaleTo = 0.94,
  hoverScale = 1.03,
  hoverLift = -3,
  hitSlop,
  containerStyle,
  style,
  accessibilityLabel,
}: SpringPressableProps) {
  const scale = useSharedValue(1);
  const translateY = useSharedValue(0);
  const isHovered = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { translateY: translateY.value }],
  }));

  const handleHoverIn = () => {
    if (disabled) return;
    isHovered.set(1);
    scale.set(withSpring(hoverScale, { damping: 16, stiffness: 280 }));
    translateY.set(withSpring(hoverLift, { damping: 16, stiffness: 280 }));
  };

  const handleHoverOut = () => {
    isHovered.set(0);
    scale.set(withSpring(1, { damping: 15, stiffness: 260 }));
    translateY.set(withSpring(0, { damping: 15, stiffness: 260 }));
  };

  const handlePressIn = () => {
    if (disabled) return;
    scale.set(withSpring(scaleTo, { damping: 13, stiffness: 340 }));
    translateY.set(withSpring(1, { damping: 13, stiffness: 340 }));
  };

  const handlePressOut = () => {
    const hoveredNow = isHovered.get() === 1;
    scale.set(withSpring(hoveredNow ? hoverScale : 1, { damping: 12, stiffness: 280 }));
    translateY.set(withSpring(hoveredNow ? hoverLift : 0, { damping: 12, stiffness: 280 }));
  };

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityLabel={accessibilityLabel}
      style={[styles.webCursor, containerStyle]}>
      <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>
    </Pressable>
  );
}

function WebSpringPressableWithOverlay({
  children,
  hoverOverlay,
  onPress,
  onLongPress,
  disabled,
  scaleTo = 0.94,
  hoverScale = 1.03,
  hoverLift = -3,
  hitSlop,
  containerStyle,
  style,
  accessibilityLabel,
}: SpringPressableProps) {
  const scale = useSharedValue(1);
  const translateY = useSharedValue(0);
  const hoverProgress = useSharedValue(0);
  const isHovered = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { translateY: translateY.value }],
  }));

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: hoverProgress.value,
    transform: [{ scale: 0.9 + hoverProgress.value * 0.1 }],
  }));

  const handleHoverIn = () => {
    if (disabled) return;
    isHovered.set(1);
    scale.set(withSpring(hoverScale, { damping: 16, stiffness: 280 }));
    translateY.set(withSpring(hoverLift, { damping: 16, stiffness: 280 }));
    hoverProgress.set(withTiming(1, { duration: 150 }));
  };

  const handleHoverOut = () => {
    isHovered.set(0);
    scale.set(withSpring(1, { damping: 15, stiffness: 260 }));
    translateY.set(withSpring(0, { damping: 15, stiffness: 260 }));
    hoverProgress.set(withTiming(0, { duration: 150 }));
  };

  const handlePressIn = () => {
    if (disabled) return;
    scale.set(withSpring(scaleTo, { damping: 13, stiffness: 340 }));
    translateY.set(withSpring(1, { damping: 13, stiffness: 340 }));
  };

  const handlePressOut = () => {
    const hoveredNow = isHovered.get() === 1;
    scale.set(withSpring(hoveredNow ? hoverScale : 1, { damping: 12, stiffness: 280 }));
    translateY.set(withSpring(hoveredNow ? hoverLift : 0, { damping: 12, stiffness: 280 }));
  };

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityLabel={accessibilityLabel}
      style={[styles.webCursor, containerStyle]}>
      <Animated.View style={[style, animatedStyle]}>
        {children}
        <Animated.View style={[styles.overlayWrap, overlayStyle]} pointerEvents="none">
          {hoverOverlay}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

export const SpringPressable = memo(function SpringPressable(props: SpringPressableProps) {
  if (Platform.OS !== 'web') {
    return <NativeSpringPressable {...props} />;
  }
  return props.hoverOverlay ? (
    <WebSpringPressableWithOverlay {...props} />
  ) : (
    <WebSpringPressableCore {...props} />
  );
});

const styles = StyleSheet.create({
  webCursor: {
    cursor: 'pointer' as never,
  },
  overlayWrap: {
    ...StyleSheet.absoluteFill,
  },
});
