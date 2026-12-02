import { BlurView } from 'expo-blur';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloudberryColors, FontFamily, Radius, Spacing } from '@/constants/theme';
import { usePlayer } from '@/context/PlayerContext';

export function ToastBanner() {
  const { toastMessage } = usePlayer();
  const insets = useSafeAreaInsets();

  if (!toastMessage) return null;

  return (
    <Animated.View
      entering={FadeInUp.duration(200)}
      exiting={FadeOutUp.duration(160)}
      pointerEvents="none"
      style={[styles.wrapper, { top: Math.max(insets.top, 12) + 8 }]}>
      <View style={styles.pill}>
        <BlurView intensity={75} tint="light" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, styles.tint]} />
        <SymbolView
          name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }}
          size={14}
          tintColor={CloudberryColors.primaryBright}
        />
        <Text style={styles.text} numberOfLines={1}>
          {toastMessage}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    zIndex: 120,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    overflow: 'hidden',
    shadowColor: '#1C7ED6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 8,
  },
  tint: {
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
  },
  text: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.text,
    fontSize: 13,
    letterSpacing: -0.1,
  },
});
