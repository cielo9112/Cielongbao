import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BlueOmbreBackdrop } from '@/components/BlueOmbreBackdrop';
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
import { usePlayer } from '@/context/PlayerContext';

const SNOOPY_SLEEP = require('@/assets/images/snoopy-sleep.png');

function SnoopySleepCorner({ onPress }: { onPress: () => void }) {
  const wiggle = useSharedValue(0);
  const note1 = useSharedValue(0);
  const note2 = useSharedValue(0);

  const triggerNotes = () => {
    wiggle.set(
      withSequence(
        withSpring(-8, { damping: 10, stiffness: 320 }),
        withSpring(6, { damping: 10, stiffness: 320 }),
        withSpring(0, { damping: 14, stiffness: 260 })
      )
    );
    note1.set(0);
    note1.set(withTiming(1, { duration: 900 }));
    note2.set(0);
    note2.set(withDelay(140, withTiming(1, { duration: 950 })));
  };

  const snoopyStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${wiggle.get()}deg` }],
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

  return (
    <SpringPressable
      onPress={() => {
        triggerNotes();
        onPress();
      }}
      haptic
      hoverScale={1.08}
      hoverLift={-3}
      containerStyle={styles.snoopyCornerWrap}
      accessibilityLabel="Tap Snoopy">
      <Animated.View pointerEvents="none" style={[styles.floatingNote, styles.floatingNoteLeft, note1Style]}>
        <SymbolView
          name={{ ios: 'music.note', android: 'music_note', web: 'music_note' }}
          size={13}
          tintColor={CloudberryColors.primaryBright}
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
        <Image source={SNOOPY_SLEEP} style={styles.snoopyCornerImg} contentFit="contain" />
      </Animated.View>
    </SpringPressable>
  );
}

function getPhilippinesHour(): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Manila',
      hour: 'numeric',
      hour12: false,
    }).formatToParts(new Date());
    const hourPart = parts.find((p) => p.type === 'hour')?.value;
    if (hourPart) {
      const parsed = Number.parseInt(hourPart, 10);
      if (!Number.isNaN(parsed)) return parsed % 24;
    }
  } catch {
    // Fallback to fixed UTC+8 (Manila has no DST)
  }
  return (new Date().getUTCHours() + 8) % 24;
}

function getPhilippinesGreeting(): string {
  const hour = getPhilippinesHour();
  if (hour >= 5 && hour < 12) return 'Good morning, Abby. I love you :3';
  if (hour >= 12 && hour < 18) return 'Good afternoon, Abby. I love you :3';
  return 'Good evening, Abby. I love you :3';
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { customPlaylists } = useLibrary();
  const { currentTrack, playTrack, playShuffledList, openTrackMenu, showToast } = usePlayer();

  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>('all');
  const [greeting, setGreeting] = useState(getPhilippinesGreeting);

  useEffect(() => {
    const id = setInterval(() => {
      setGreeting(getPhilippinesGreeting());
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  const horizontalPad = Spacing.three * 2;
  const gridGap = Spacing.three;
  const available = Math.max(280, width - horizontalPad);
  const cols = width < 520 ? 2 : Math.max(3, Math.floor((available + gridGap) / (188 + gridGap)));
  const cardWidth = Math.min(188, Math.floor((available - gridGap * (cols - 1)) / cols));

  const bottomPadding =
    TAB_BAR_HEIGHT + Math.max(insets.bottom, 8) + (currentTrack ? MINI_PLAYER_HEIGHT + 24 : 24);

  const seenAllKeys = new Set<string>();
  const allTracks = customPlaylists
    .flatMap((p) => p.tracks)
    .filter((t) => {
      const key = t.localAudioKey ?? t.spotifyId ?? t.id;
      if (seenAllKeys.has(key)) return false;
      seenAllKeys.add(key);
      return true;
    });
  const activePlaylist = customPlaylists.find((p) => p.id === selectedPlaylistId);
  const visibleTracks = activePlaylist ? activePlaylist.tracks : allTracks;
  const activeSourceLabel = activePlaylist ? activePlaylist.title : 'Cloudberry';

  const handleShuffleAll = () => {
    if (visibleTracks.length === 0) return;
    playShuffledList(visibleTracks, activeSourceLabel);
  };

  return (
    <View style={styles.root}>
      <BlueOmbreBackdrop variant="home" hideSnoopy />
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}>
          {/* Minimalist Header with Interactive Snoopy */}
          <View style={styles.header}>
            <View style={styles.headerTextWrap}>
              <Text style={styles.brandSub}>CLOUDBERRY</Text>
              <Text style={styles.greeting}>{greeting}</Text>
            </View>
            <SnoopySleepCorner onPress={() => showToast('Snoopy is vibing with you')} />
          </View>

          {/* Playlist Showcase Cards */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Playlists</Text>
            <View style={styles.playlistGrid}>
              {customPlaylists.map((playlist, idx) => (
                <Animated.View
                  key={playlist.id}
                  entering={FadeInDown.delay(idx * 65).duration(280)}
                  style={{ width: cardWidth }}>
                  <SpringPressable
                    haptic
                    hoverScale={1.03}
                    hoverLift={-5}
                    containerStyle={{ width: cardWidth }}
                    onPress={() =>
                      router.push({
                        pathname: '/collection/[id]',
                        params: { id: playlist.id },
                      })
                    }
                    hoverOverlay={
                      <View style={styles.cardHoverOverlay}>
                        <View style={styles.hoverPlayCircle}>
                          <SymbolView
                            name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
                            size={18}
                            tintColor="#FFFFFF"
                          />
                        </View>
                      </View>
                    }
                    style={styles.playlistCard}>
                    {playlist.artwork ? (
                      <Image
                        source={{ uri: playlist.artwork }}
                        style={styles.playlistArt}
                        contentFit="cover"
                      />
                    ) : (
                      <View
                        style={[
                          styles.playlistArtFallback,
                          { backgroundColor: playlist.gradientColors[0] },
                        ]}>
                        <SymbolView
                          name={{ ios: 'music.note.list', android: 'queue_music', web: 'queue_music' }}
                          size={32}
                          tintColor="#FFFFFF"
                        />
                      </View>
                    )}
                    <Text style={styles.playlistTitle} numberOfLines={1}>
                      {playlist.title}
                    </Text>
                    <Text style={styles.playlistSub} numberOfLines={1}>
                      {playlist.tracks.length} songs
                    </Text>
                  </SpringPressable>
                </Animated.View>
              ))}
            </View>
          </View>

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

            {/* Clean Track List */}
            <View style={styles.trackList}>
              {visibleTracks.map((track, idx) => (
                <Animated.View
                  key={`${track.id}-${idx}`}
                  entering={FadeInDown.delay(Math.min(idx, 10) * 35).duration(240)}>
                  <TrackRow
                    track={track}
                    index={idx}
                    onPress={() => playTrack(track, visibleTracks, activeSourceLabel)}
                    onMorePress={() => openTrackMenu(track)}
                  />
                </Animated.View>
              ))}
            </View>
          </View>
        </ScrollView>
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
    gap: Spacing.four,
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
  brandSub: {
    color: CloudberryColors.primaryBright,
    fontFamily: FontFamily.extrabold,
    fontSize: 11,
    letterSpacing: 1.6,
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
  playlistGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  playlistCard: {
    width: '100%',
    backgroundColor: CloudberryColors.surfaceElevated,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    padding: Spacing.two,
    gap: 8,
    shadowColor: '#1C7ED6',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 4,
    overflow: 'hidden',
  },
  playlistArt: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: Radius.md,
  },
  playlistArtFallback: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHoverOverlay: {
    flex: 1,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    padding: Spacing.three,
  },
  hoverPlayCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: CloudberryColors.primaryBright,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#11223A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  playlistTitle: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.bold,
    fontSize: 15,
    letterSpacing: -0.2,
  },
  playlistSub: {
    color: CloudberryColors.textSecondary,
    fontFamily: FontFamily.semibold,
    fontSize: 12,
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
  trackList: {
    gap: Spacing.half,
    marginTop: Spacing.one,
  },
});
