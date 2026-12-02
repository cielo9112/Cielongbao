import { type ComponentRef, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { FontFamily, Spacing } from '@/constants/theme';
import type { LyricLine, LyricsResult } from '@/types/music';

type ScrollViewRef = ComponentRef<typeof ScrollView>;

type AnimatedLyricLineProps = {
  line: LyricLine;
  isActive: boolean;
  isPast: boolean;
  mode: 'compact' | 'full';
  onPress: () => void;
  onMeasureY: (y: number) => void;
};

const UPCOMING_COLOR = 'rgba(10, 32, 62, 0.50)';
const ACTIVE_COLOR = 'rgba(255, 255, 255, 1)';
const PAST_COLOR = 'rgba(255, 255, 255, 0.68)';

function AnimatedLyricLine({
  line,
  isActive,
  isPast,
  mode,
  onPress,
  onMeasureY,
}: AnimatedLyricLineProps) {
  const activeScale = useSharedValue(isActive ? 1.07 : 1);
  const colorStage = useSharedValue(isActive ? 1 : isPast ? 2 : 0);

  useEffect(() => {
    activeScale.set(
      withTiming(isActive ? 1.07 : 1, {
        duration: 520,
        easing: Easing.out(Easing.cubic),
      }),
    );
    colorStage.set(
      withTiming(isActive ? 1 : isPast ? 2 : 0, {
        duration: 460,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [activeScale, colorStage, isActive, isPast]);

  const containerAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: activeScale.value }],
    transformOrigin: '0% 50%',
  }));

  const textAnimStyle = useAnimatedStyle(() => ({
    color: interpolateColor(
      colorStage.value,
      [0, 1, 2],
      [UPCOMING_COLOR, ACTIVE_COLOR, PAST_COLOR],
    ),
  }));

  return (
    <Pressable
      onLayout={(e) => onMeasureY(e.nativeEvent.layout.y)}
      onPress={onPress}
      style={Platform.OS === 'web' ? styles.webCursor : undefined}>
      <Animated.View
        style={[
          mode === 'full' ? styles.fullLineRow : styles.compactLineRow,
          containerAnimStyle,
        ]}>
        <Animated.Text
          style={[
            mode === 'full' ? styles.fullText : styles.compactText,
            textAnimStyle,
          ]}>
          {line.text}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

type SyncedLyricsViewProps = {
  lyrics: LyricsResult | null;
  loading: boolean;
  currentTime: number;
  mode: 'compact' | 'full';
  onSeekToLine: (timeSec: number) => void;
  bottomPadding?: number;
};

export function SyncedLyricsView({
  lyrics,
  loading,
  currentTime,
  mode,
  onSeekToLine,
  bottomPadding = 24,
}: SyncedLyricsViewProps) {
  const scrollRef = useRef<ScrollViewRef>(null);
  const lineOffsetsRef = useRef<Record<number, number>>({});

  const syncedLines = lyrics?.synced ?? [];
  let activeIndex = -1;
  for (let i = 0; i < syncedLines.length; i++) {
    if (syncedLines[i].timeSec <= currentTime + 0.25) {
      activeIndex = i;
    } else {
      break;
    }
  }

  useEffect(() => {
    if (activeIndex < 0) return;
    const y = lineOffsetsRef.current[activeIndex];
    if (typeof y !== 'number') return;
    const centerOffset = mode === 'full' ? 185 : 64;
    scrollRef.current?.scrollTo({
      y: Math.max(0, y - centerOffset),
      animated: true,
    });
  }, [activeIndex, mode]);

  if (loading) {
    return (
      <View style={styles.statusBox}>
        <ActivityIndicator size="small" color="#FFFFFF" />
        <Text style={styles.statusText}>Loading lyrics...</Text>
      </View>
    );
  }

  if (lyrics?.instrumental) {
    return (
      <View style={styles.statusBox}>
        <Text style={styles.statusText}>Instrumental track — enjoy the sound.</Text>
      </View>
    );
  }

  if (syncedLines.length === 0) {
    if (lyrics?.plain) {
      return (
        <ScrollView
          showsVerticalScrollIndicator={false}
          style={mode === 'compact' ? styles.compactScroll : undefined}
          contentContainerStyle={[
            mode === 'full' ? styles.fullPlainWrap : undefined,
            { paddingBottom: bottomPadding },
          ]}>
          <Text style={mode === 'full' ? styles.plainFull : styles.plainCompact}>
            {lyrics.plain}
          </Text>
        </ScrollView>
      );
    }
    return (
      <View style={styles.statusBox}>
        <Text style={styles.statusText}>No synced lyrics found for this track yet.</Text>
      </View>
    );
  }

  return (
    <ScrollView
      ref={scrollRef}
      nestedScrollEnabled
      showsVerticalScrollIndicator={false}
      style={mode === 'compact' ? styles.compactScroll : undefined}
      contentContainerStyle={[
        mode === 'full' ? styles.fullList : styles.compactList,
        { paddingBottom: bottomPadding },
      ]}>
      {syncedLines.map((line, i) => (
        <AnimatedLyricLine
          key={`${line.timeSec}-${i}`}
          line={line}
          isActive={i === activeIndex}
          isPast={i < activeIndex}
          mode={mode}
          onPress={() => onSeekToLine(line.timeSec)}
          onMeasureY={(y) => {
            lineOffsetsRef.current[i] = y;
          }}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  webCursor: {
    cursor: 'pointer' as never,
  },
  compactScroll: {
    maxHeight: 224,
  },
  compactList: {
    gap: 10,
    paddingVertical: 6,
  },
  fullList: {
    gap: 18,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
  },
  fullPlainWrap: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
  },
  compactLineRow: {
    paddingVertical: 4,
    paddingRight: 22,
  },
  fullLineRow: {
    paddingVertical: 6,
    paddingRight: 26,
  },
  compactText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 17,
    lineHeight: 25,
    letterSpacing: -0.35,
  },
  fullText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 26,
    lineHeight: 36,
    letterSpacing: -0.6,
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  statusText: {
    fontFamily: FontFamily.semibold,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.85)',
  },
  plainCompact: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    lineHeight: 23,
    color: '#FFFFFF',
  },
  plainFull: {
    fontFamily: FontFamily.bold,
    fontSize: 20,
    lineHeight: 31,
    color: '#FFFFFF',
  },
});
