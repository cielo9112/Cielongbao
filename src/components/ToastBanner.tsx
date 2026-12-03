import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloudberryColors, FontFamily, Radius, Spacing } from '@/constants/theme';
import { usePlayerUI } from '@/context/PlayerContext';

const SNOOPY_HEART = require('@/assets/images/snoopy-heart.png');
const SNOOPY_HEADPHONES = require('@/assets/images/snoopy-headphones.png');

function ToastBannerContent({ toastMessage }: { toastMessage: string }) {
  const insets = useSafeAreaInsets();
  const lower = toastMessage.toLowerCase();
  const snoopySource =
    lower.includes('liked') || lower.includes('love') ? SNOOPY_HEART : SNOOPY_HEADPHONES;

  return (
    <Animated.View
      entering={FadeInUp.duration(200)}
      exiting={FadeOutUp.duration(160)}
      pointerEvents="none"
      style={[styles.wrapper, { top: Math.max(insets.top, 12) + 8 }]}>
      <View style={styles.pill}>
        {Platform.OS === 'ios' && (
          <BlurView intensity={75} tint="light" style={StyleSheet.absoluteFill} />
        )}
        <View
          style={[
            StyleSheet.absoluteFill,
            Platform.OS === 'ios' ? styles.tint : styles.solidTint,
          ]}
        />
        <Image source={snoopySource} style={styles.miniSnoopy} contentFit="contain" />
        <Text style={styles.text} numberOfLines={1}>
          {toastMessage}
        </Text>
      </View>
    </Animated.View>
  );
}

export function ToastBanner() {
  const { toastMessage } = usePlayerUI();
  if (!toastMessage) return null;
  return <ToastBannerContent toastMessage={toastMessage} />;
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
    gap: 8,
    paddingLeft: 12,
    paddingRight: 16,
    paddingVertical: 8,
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
  miniSnoopy: {
    width: 22,
    height: 22,
  },
  tint: {
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
  },
  solidTint: {
    backgroundColor: 'rgba(255, 255, 255, 0.97)',
  },
  text: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.text,
    fontSize: 13,
    letterSpacing: -0.1,
  },
});
