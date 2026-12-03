import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloudberryColors, FontFamily, TAB_BAR_HEIGHT } from '@/constants/theme';

const TAB_CONFIG: Record<
  string,
  {
    label: string;
    activeSymbol: SymbolViewProps['name'];
    inactiveSymbol: SymbolViewProps['name'];
  }
> = {
  index: {
    label: 'Home',
    activeSymbol: { ios: 'house.fill', android: 'home', web: 'home' },
    inactiveSymbol: { ios: 'house', android: 'home', web: 'home' },
  },
  search: {
    label: 'Search',
    activeSymbol: { ios: 'magnifyingglass', android: 'search', web: 'search' },
    inactiveSymbol: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  },
  library: {
    label: 'Your Library',
    activeSymbol: { ios: 'music.note.list', android: 'library_music', web: 'library_music' },
    inactiveSymbol: { ios: 'music.note.list', android: 'library_music', web: 'library_music' },
  },
};

function AnimatedTabItem({
  label,
  symbol,
  isFocused,
  onPress,
}: {
  label: string;
  symbol: SymbolViewProps['name'];
  isFocused: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  const translateY = useSharedValue(0);
  const wasFocusedRef = useRef(isFocused);

  useEffect(() => {
    if (isFocused && !wasFocusedRef.current) {
      cancelAnimation(scale);
      scale.set(
        withSequence(
          withTiming(0.9, { duration: 60 }),
          withTiming(1.08, { duration: 120, easing: Easing.out(Easing.cubic) }),
          withTiming(1, { duration: 130, easing: Easing.out(Easing.cubic) }),
        ),
      );
    }
    wasFocusedRef.current = isFocused;
    return () => {
      cancelAnimation(scale);
    };
  }, [isFocused, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { translateY: translateY.value }],
  }));

  return (
    <Pressable
      onPress={onPress}
      onHoverIn={
        Platform.OS === 'web'
          ? () => {
              scale.set(withSpring(1.07, { damping: 14, stiffness: 280 }));
              translateY.set(withSpring(-2, { damping: 14, stiffness: 280 }));
            }
          : undefined
      }
      onHoverOut={
        Platform.OS === 'web'
          ? () => {
              scale.set(withSpring(1, { damping: 14, stiffness: 260 }));
              translateY.set(withSpring(0, { damping: 14, stiffness: 260 }));
            }
          : undefined
      }
      onPressIn={() => {
        scale.set(withSpring(0.9, { damping: 12, stiffness: 340 }));
      }}
      onPressOut={() => {
        scale.set(withSpring(1, { damping: 12, stiffness: 260 }));
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      style={[styles.tabButton, Platform.OS === 'web' && styles.webCursor]}>
      <Animated.View style={[styles.tabInner, animStyle]}>
        <SymbolView
          name={symbol}
          size={21}
          tintColor={isFocused ? CloudberryColors.primaryBright : CloudberryColors.textSecondary}
        />
        <Text style={[styles.tabLabel, isFocused && styles.tabLabelActive]}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

const INDICATOR_WIDTH = 22;

export function SpotifyTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 6);
  const [rowWidth, setRowWidth] = useState(0);
  const indicatorX = useSharedValue(0);
  const indicatorInitRef = useRef(false);

  const tabCount = Math.max(1, state.routes.length);

  useEffect(() => {
    if (rowWidth <= 0) return;
    const tabWidth = rowWidth / tabCount;
    const targetX = state.index * tabWidth + (tabWidth - INDICATOR_WIDTH) / 2;
    if (!indicatorInitRef.current) {
      indicatorInitRef.current = true;
      indicatorX.set(targetX);
    } else {
      indicatorX.set(withSpring(targetX, { damping: 20, stiffness: 260, mass: 0.85 }));
    }
  }, [indicatorX, rowWidth, state.index, tabCount]);

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: rowWidth > 0 ? 1 : 0,
    transform: [{ translateX: indicatorX.value }],
  }));

  return (
    <View style={[styles.outer, { paddingBottom: bottomPad }]}>
      {Platform.OS === 'ios' && (
        <BlurView intensity={75} tint="light" style={StyleSheet.absoluteFill} />
      )}
      <View
        style={[
          StyleSheet.absoluteFill,
          Platform.OS === 'ios' ? styles.tintOverlay : styles.solidOverlay,
        ]}
      />
      <View style={styles.topBorder} />

      <View style={styles.row} onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}>
        <Animated.View pointerEvents="none" style={[styles.slidingIndicator, indicatorStyle]} />
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const config = TAB_CONFIG[route.name] ?? {
            label: descriptors[route.key]?.options?.title ?? route.name,
            activeSymbol: { ios: 'music.note', android: 'music_note', web: 'music_note' },
            inactiveSymbol: { ios: 'music.note', android: 'music_note', web: 'music_note' },
          };

          const onPress = () => {
            if (Platform.OS !== 'web') {
              Haptics.selectionAsync().catch(() => {});
            }
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <AnimatedTabItem
              key={route.key}
              label={config.label}
              symbol={isFocused ? config.activeSymbol : config.inactiveSymbol}
              isFocused={isFocused}
              onPress={onPress}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  webCursor: {
    cursor: 'pointer' as never,
  },
  outer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  tintOverlay: {
    backgroundColor: CloudberryColors.tabBar,
  },
  solidOverlay: {
    backgroundColor: 'rgba(246, 251, 255, 0.97)',
  },
  topBorder: {
    height: 1,
    backgroundColor: CloudberryColors.border,
  },
  row: {
    position: 'relative',
    height: TAB_BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  slidingIndicator: {
    position: 'absolute',
    left: 0,
    bottom: 6,
    width: INDICATOR_WIDTH,
    height: 3,
    borderRadius: 2,
    backgroundColor: CloudberryColors.primaryBright,
  },
  tabButton: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabLabel: {
    fontFamily: FontFamily.semibold,
    color: CloudberryColors.textSecondary,
    fontSize: 11,
  },
  tabLabelActive: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.primaryBright,
  },
});
