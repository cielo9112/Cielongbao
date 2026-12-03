import { type ReactNode, useCallback, useEffect } from 'react';
import {
  type DimensionValue,
  Modal,
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

type AnimatedBottomSheetProps = {
  onClose: () => void;
  maxHeight?: DimensionValue;
  sheetStyle?: StyleProp<ViewStyle>;
  children: (requestClose: () => void) => ReactNode;
};

export function AnimatedBottomSheet({
  onClose,
  maxHeight,
  sheetStyle,
  children,
}: AnimatedBottomSheetProps) {
  const progress = useSharedValue(0);
  const isClosing = useSharedValue(0);

  useEffect(() => {
    progress.set(withSpring(1, { damping: 24, stiffness: 280, mass: 0.85 }));
    return () => {
      cancelAnimation(progress);
    };
  }, [progress]);

  const requestClose = useCallback(() => {
    if (isClosing.get() === 1) return;
    isClosing.set(1);
    progress.set(
      withTiming(
        0,
        { duration: 190, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) {
            scheduleOnRN(onClose);
          }
        },
      ),
    );
  }, [isClosing, onClose, progress]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 1]),
  }));

  const containerAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(progress.value, [0, 1], [420, 0]) }],
  }));

  return (
    <Modal
      visible
      animationType="none"
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={requestClose}>
      <View style={styles.bottomBackdropWrap}>
        <Animated.View style={[styles.backdropScrim, backdropStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={requestClose} />
        </Animated.View>
        <Animated.View
          style={[
            styles.bottomSheetShell,
            maxHeight !== undefined ? { maxHeight } : undefined,
            sheetStyle,
            containerAnimStyle,
          ]}>
          {children(requestClose)}
        </Animated.View>
      </View>
    </Modal>
  );
}

type AnimatedDialogModalProps = {
  visible: boolean;
  onClose: () => void;
  children: (requestClose: () => void) => ReactNode;
};

function AnimatedDialogModalContent({
  onClose,
  children,
}: {
  onClose: () => void;
  children: (requestClose: () => void) => ReactNode;
}) {
  const progress = useSharedValue(0);
  const isClosing = useSharedValue(0);

  useEffect(() => {
    progress.set(withSpring(1, { damping: 22, stiffness: 300, mass: 0.8 }));
    return () => {
      cancelAnimation(progress);
    };
  }, [progress]);

  const requestClose = useCallback(() => {
    if (isClosing.get() === 1) return;
    isClosing.set(1);
    progress.set(
      withTiming(
        0,
        { duration: 160, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) {
            scheduleOnRN(onClose);
          }
        },
      ),
    );
  }, [isClosing, onClose, progress]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 1]),
  }));

  const dialogAnimStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { scale: interpolate(progress.value, [0, 1], [0.92, 1]) },
      { translateY: interpolate(progress.value, [0, 1], [14, 0]) },
    ],
  }));

  return (
    <Modal
      visible
      animationType="none"
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={requestClose}>
      <View style={styles.dialogBackdropWrap}>
        <Animated.View style={[styles.backdropScrim, backdropStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={requestClose} />
        </Animated.View>
        <Animated.View style={[styles.dialogInner, dialogAnimStyle]}>
          {children(requestClose)}
        </Animated.View>
      </View>
    </Modal>
  );
}

export function AnimatedDialogModal({
  visible,
  onClose,
  children,
}: AnimatedDialogModalProps) {
  if (!visible) return null;
  return <AnimatedDialogModalContent onClose={onClose}>{children}</AnimatedDialogModalContent>;
}

const styles = StyleSheet.create({
  bottomBackdropWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  dialogBackdropWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  backdropScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(17, 34, 58, 0.38)',
  },
  bottomSheetShell: {
    width: '100%',
  },
  dialogInner: {
    width: '100%',
    alignItems: 'center',
  },
});
