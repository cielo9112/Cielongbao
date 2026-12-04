import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BlueOmbreBackdrop } from '@/components/BlueOmbreBackdrop';
import { PlaylistCarousel } from '@/components/PlaylistCarousel';
import { SpringPressable } from '@/components/SpringPressable';
import { TrackRow } from '@/components/TrackRow';
import {
  CloudberryColors,
  FontFamily,
  MINI_PLAYER_HEIGHT,
  Radius,
  Spacing,
  TAB_BAR_HEIGHT,
} from '@/constants/theme';
import { useLibrary } from '@/context/LibraryContext';
import { usePlayerActions, usePlayerState } from '@/context/PlayerContext';
import type { Track } from '@/types/music';
import { preloadTracksBatch } from '@/utils/audioPreload';

const SNOOPY_SLEEP = require('@/assets/images/snoopy-sleep.png');
const SNOOPY_HEADPHONES = require('@/assets/images/snoopy-headphones.png');
const SNOOPY_HEART = require('@/assets/images/snoopy-heart.png');
const SNOOPY_DANCE = require('@/assets/images/snoopy-dance.png');
const SNOOPY_CLOUD = require('@/assets/images/snoopy-cloud.png');

const SNOOPY_CORNER_POSES = [
  SNOOPY_SLEEP,
  SNOOPY_HEADPHONES,
  SNOOPY_HEART,
  SNOOPY_DANCE,
  SNOOPY_CLOUD,
] as const;

function SnoopyCornerCompanion() {
  const [poseIndex, setPoseIndex] = useState(0);
  const wiggle = useSharedValue(0);
  const popScale = useSharedValue(1);
  const note1 = useSharedValue(0);
  const note2 = useSharedValue(0);
  const heartFloat = useSharedValue(0);

  const triggerReaction = () => {
    setPoseIndex((prev) => (prev + 1) % SNOOPY_CORNER_POSES.length);
    wiggle.set(
      withSequence(
        withSpring(-8, { damping: 10, stiffness: 320 }),
        withSpring(6, { damping: 10, stiffness: 320 }),
        withSpring(0, { damping: 14, stiffness: 260 }),
      ),
    );
    popScale.set(
      withSequence(
        withSpring(1.14, { damping: 11, stiffness: 340 }),
        withSpring(1, { damping: 14, stiffness: 260 }),
      ),
    );
    note1.set(0);
    note1.set(withTiming(1, { duration: 900 }));
    note2.set(0);
    note2.set(withDelay(140, withTiming(1, { duration: 950 })));
    heartFloat.set(0);
    heartFloat.set(withDelay(70, withTiming(1, { duration: 920 })));
  };

  const snoopyStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${wiggle.get()}deg` }, { scale: popScale.get() }],
  }));

  const note1Style = useAnimatedStyle(() => {
    const p = note1.get();
    const opacity = p === 0 || p >= 0.98 ? 0 : p < 0.25 ? p * 4 : (1 - p) * 1.3;
    return {
      opacity: Math.max(0, Math.min(1, opacity)),
      transform: [{ translateY: -p * 24 }, { translateX: -p * 10 }, { scale: 0.75 + p * 0.35 }],
    };
  });

  const note2Style = useAnimatedStyle(() => {
    const p = note2.get();
    const opacity = p === 0 || p >= 0.98 ? 0 : p < 0.25 ? p * 4 : (1 - p) * 1.3;
    return {
      opacity: Math.max(0, Math.min(1, opacity)),
      transform: [{ translateY: -p * 28 }, { translateX: p * 12 }, { scale: 0.7 + p * 0.3 }],
    };
  });

  const heartStyle = useAnimatedStyle(() => {
    const p = heartFloat.get();
    const opacity = p === 0 || p >= 0.98 ? 0 : p < 0.25 ? p * 4 : (1 - p) * 1.3;
    return {
      opacity: Math.max(0, Math.min(1, opacity)),
      transform: [{ translateY: -p * 30 }, { scale: 0.65 + p * 0.45 }],
    };
  });

  return (
    <SpringPressable
      onPress={triggerReaction}
      haptic
      hoverScale={1.08}
      hoverLift={-3}
      containerStyle={styles.snoopyCornerWrap}
      accessibilityLabel="Change Snoopy pose">
      <Animated.View pointerEvents="none" style={[styles.floatingNote, styles.floatingNoteLeft, note1Style]}>
        <SymbolView
          name={{ ios: 'music.note', android: 'music_note', web: 'music_note' }}
          size={13}
          tintColor={CloudberryColors.primaryBright}
        />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.floatingNote, styles.floatingHeartCenter, heartStyle]}>
        <SymbolView
          name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }}
          size={12}
          tintColor={CloudberryColors.primary}
        />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.floatingNote, styles.floatingNoteRight, note2Style]}>
        <SymbolView
          name={{ ios: 'music.note', android: 'music_note', web: 'music_note' }}
          size={11}
          tintColor={CloudberryColors.primaryDeep}
        />
      </Animated.View>
      <Animated.View style={snoopyStyle}>
        <Image
          source={SNOOPY_CORNER_POSES[poseIndex]}
          style={styles.snoopyCornerImg}
          contentFit="contain"
        />
      </Animated.View>
    </SpringPressable>
  );
}

function getPhilippinesTimeInfo(): { clock: string; greeting: string } {
  let hour: number | null = null;
  let minute: number | null = null;

  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Manila',
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    }).formatToParts(new Date());
    const hourPart = parts.find((p) => p.type === 'hour')?.value;
    const minutePart = parts.find((p) => p.type === 'minute')?.value;
    if (hourPart !== undefined && minutePart !== undefined) {
      const parsedH = Number.parseInt(hourPart, 10);
      const parsedM = Number.parseInt(minutePart, 10);
      if (!Number.isNaN(parsedH) && !Number.isNaN(parsedM)) {
        hour = parsedH % 24;
        minute = parsedM % 60;
      }
    }
  } catch {
    // Fallback to fixed UTC+8 (Manila has no DST)
  }

  if (hour === null || minute === null) {
    const manila = new Date(Date.now() + 8 * 60 * 60 * 1000);
    hour = manila.getUTCHours();
    minute = manila.getUTCMinutes();
  }

  const displayHour = hour % 12 || 12;
  const displayMin = String(minute).padStart(2, '0');
  const period = hour < 12 ? 'AM' : 'PM';
  const clock = `${displayHour}:${displayMin} ${period}`;

  let greeting: string;
  if (hour < 12) {
    greeting = 'Good morning, Abby. I love you :3';
  } else if (hour < 18) {
    greeting = 'Good afternoon, Abby. I love you :3';
  } else {
    greeting = 'Good evening, Abby. I love you :3';
  }

  return { clock, greeting };
}

const HomeGreetingHeader = memo(function HomeGreetingHeader() {
  const [phTime, setPhTime] = useState(getPhilippinesTimeInfo);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const scheduleNextTick = () => {
      const msUntilNextMinute = 60_000 - (Date.now() % 60_000) + 250;
      timer = setTimeout(() => {
        const next = getPhilippinesTimeInfo();
        setPhTime((prev) =>
          prev.clock === next.clock && prev.greeting === next.greeting ? prev : next,
        );
        scheduleNextTick();
      }, msUntilNextMinute);
    };
    scheduleNextTick();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  return (
    <View style={styles.header}>
      <View style={styles.headerTextWrap}>
        <View style={styles.brandRow}>
          <Text style={styles.brandSub}>CLOUDBERRY</Text>
          <View style={styles.clockPill}>
            <Text style={styles.clockText}>{phTime.clock}</Text>
          </View>
        </View>
        <Text style={styles.greeting}>{phTime.greeting}</Text>
      </View>
      <SnoopyCornerCompanion />
    </View>
  );
});

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { customPlaylists } = useLibrary();
  const { currentTrackId, isPlaying } = usePlayerState();
  const { playTrack, playShuffledList } = usePlayerActions();

  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>('all');
  const filterAnim = useSharedValue(1);
  const prevFilterRef = useRef('all');

  useEffect(() => {
    if (prevFilterRef.current === selectedPlaylistId) return;
    prevFilterRef.current = selectedPlaylistId;
    filterAnim.set(0);
    filterAnim.set(
      withTiming(1, { duration: 200, easing: Easing.out(Easing.cubic) }),
    );
  }, [filterAnim, selectedPlaylistId]);

  const filterListStyle = useAnimatedStyle(() => ({
    flex: 1,
    opacity: interpolate(filterAnim.value, [0, 1], [0.55, 1]),
    transform: [{ translateY: interpolate(filterAnim.value, [0, 1], [8, 0]) }],
  }));

  const bottomPadding =
    TAB_BAR_HEIGHT + Math.max(insets.bottom, 8) + (currentTrackId ? MINI_PLAYER_HEIGHT + 24 : 24);

  const allTracks = useMemo(() => {
    const seen = new Set<string>();
    return customPlaylists
      .flatMap((p) => p.tracks)
      .filter((t) => {
        const key = t.localAudioKey ?? t.spotifyId ?? t.id;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [customPlaylists]);

  const activePlaylist = useMemo(
    () => customPlaylists.find((p) => p.id === selectedPlaylistId),
    [customPlaylists, selectedPlaylistId],
  );
  const visibleTracks = activePlaylist ? activePlaylist.tracks : allTracks;
  const activeSourceLabel = activePlaylist ? activePlaylist.title : 'Cloudberry';

  useEffect(() => {
    preloadTracksBatch(visibleTracks, 2);
  }, [visibleTracks]);

  const handleShuffleAll = useCallback(() => {
    if (visibleTracks.length === 0) return;
    playShuffledList(visibleTracks, activeSourceLabel);
  }, [activeSourceLabel, playShuffledList, visibleTracks]);

  const handleTrackPress = useCallback(
    (track: Track) => {
      playTrack(track, visibleTracks, activeSourceLabel);
    },
    [activeSourceLabel, playTrack, visibleTracks],
  );

  const listHeader = useMemo(
    () => (
      <View style={styles.headerContainer}>
        {/* Minimalist Header with Interactive Snoopy */}
        <HomeGreetingHeader />

        {/* Playlist Showcase Carousel */}
        <PlaylistCarousel title="Playlists" playlists={customPlaylists} showHoverPlay />

        {/* Songs & Shuffle Section */}
        <View style={styles.section}>
          <View style={styles.songsHeader}>
            <View style={styles.songsTitleRow}>
              <Text style={styles.sectionTitle}>Songs</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countText}>{visibleTracks.length}</Text>
              </View>
            </View>
            <SpringPressable
              onPress={handleShuffleAll}
              haptic
              hoverScale={1.05}
              hoverLift={-1}
              style={styles.shuffleBtn}
              accessibilityLabel="Shuffle all songs">
              <SymbolView
                name={{ ios: 'shuffle', android: 'shuffle', web: 'shuffle' }}
                size={14}
                tintColor="#FFFFFF"
              />
              <Text style={styles.shuffleBtnText}>Shuffle</Text>
            </SpringPressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}>
            <SpringPressable
              onPress={() => setSelectedPlaylistId('all')}
              hoverScale={1.04}
              hoverLift={-1}
              style={[
                styles.filterChip,
                selectedPlaylistId === 'all' && styles.filterChipActive,
              ]}>
              <Text
                style={[
                  styles.filterText,
                  selectedPlaylistId === 'all' && styles.filterTextActive,
                ]}>
                All ({allTracks.length})
              </Text>
            </SpringPressable>

            {customPlaylists.map((p) => {
              const active = selectedPlaylistId === p.id;
              return (
                <SpringPressable
                  key={p.id}
                  onPress={() => setSelectedPlaylistId(p.id)}
                  hoverScale={1.04}
                  hoverLift={-1}
                  style={[styles.filterChip, active && styles.filterChipActive]}>
                  <Text
                    style={[styles.filterText, active && styles.filterTextActive]}
                    numberOfLines={1}>
                    {p.title} ({p.tracks.length})
                  </Text>
                </SpringPressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    ),
    [
      allTracks.length,
      customPlaylists,
      handleShuffleAll,
      selectedPlaylistId,
      visibleTracks.length,
    ],
  );

  const listFooter = useMemo(
    () => (
      <View style={styles.snoopyFooter}>
        <Image source={SNOOPY_CLOUD} style={styles.snoopyFooterImg} contentFit="contain" />
        <Text style={styles.snoopyFooterText}>Cloudberry • made for Abby</Text>
      </View>
    ),
    [],
  );

  const renderTrackItem = useCallback(
    ({ item, index }: { item: Track; index: number }) => (
      <TrackRow
        track={item}
        index={index}
        isCurrent={item.id === currentTrackId}
        isPlaying={isPlaying && item.id === currentTrackId}
        onPressTrack={handleTrackPress}
      />
    ),
    [currentTrackId, handleTrackPress, isPlaying],
  );

  return (
    <View style={styles.root}>
      <BlueOmbreBackdrop variant="home" hideSnoopy />
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <Animated.View style={filterListStyle}>
          <FlatList
            data={visibleTracks}
            keyExtractor={(item, idx) => `${item.id}-${idx}`}
            renderItem={renderTrackItem}
            ListHeaderComponent={listHeader}
            ListFooterComponent={listFooter}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
            initialNumToRender={10}
            maxToRenderPerBatch={8}
            windowSize={7}
            updateCellsBatchingPeriod={40}
            removeClippedSubviews={Platform.OS === 'android'}
          />
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: CloudberryColors.background,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
  },
  headerContainer: {
    gap: Spacing.four,
    paddingBottom: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 74,
  },
  headerTextWrap: {
    flex: 1,
    gap: 2,
    paddingRight: 108,
  },
  snoopyCornerWrap: {
    position: 'absolute',
    right: -4,
    top: 2,
    width: 96,
    height: 70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  snoopyCornerImg: {
    width: 92,
    height: 66,
    opacity: 0.94,
  },
  floatingNote: {
    position: 'absolute',
    zIndex: 4,
  },
  floatingNoteLeft: {
    left: 20,
    top: 8,
  },
  floatingNoteRight: {
    right: 16,
    top: 6,
  },
  floatingHeartCenter: {
    left: 42,
    top: 2,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  brandSub: {
    color: CloudberryColors.primaryBright,
    fontFamily: FontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1.6,
  },
  clockPill: {
    backgroundColor: CloudberryColors.surfaceGlass,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  clockText: {
    color: CloudberryColors.primaryDeep,
    fontFamily: FontFamily.bold,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  greeting: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.extrabold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.5,
  },
  shuffleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: CloudberryColors.primaryBright,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    shadowColor: '#1C7ED6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 3,
  },
  shuffleBtnText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
  },
  section: {
    gap: Spacing.two,
  },
  sectionTitle: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.extrabold,
    fontSize: 18,
    letterSpacing: -0.4,
  },
  songsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  songsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countBadge: {
    backgroundColor: CloudberryColors.surfaceGlass,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  countText: {
    color: CloudberryColors.primaryDeep,
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  filterRow: {
    gap: Spacing.two,
    paddingVertical: 2,
  },
  filterChip: {
    backgroundColor: CloudberryColors.surfaceGlass,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    maxWidth: 200,
  },
  filterChipActive: {
    backgroundColor: CloudberryColors.primaryBright,
    borderColor: CloudberryColors.primaryBright,
  },
  filterText: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  filterTextActive: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },
  snoopyFooter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: Spacing.four,
    paddingBottom: Spacing.two,
    gap: 6,
  },
  snoopyFooterImg: {
    width: 84,
    height: 58,
    opacity: 0.94,
  },
  snoopyFooterText: {
    color: CloudberryColors.textSecondary,
    fontFamily: FontFamily.semibold,
    fontSize: 12,
  },
});
