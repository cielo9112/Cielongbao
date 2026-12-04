import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BlueOmbreBackdrop } from '@/components/BlueOmbreBackdrop';
import { SpringPressable } from '@/components/SpringPressable';
import { TrackRow } from '@/components/TrackRow';
import {
  CloudberryColors,
  FontFamily,
  MINI_PLAYER_HEIGHT,
  Radius,
  Spacing,
} from '@/constants/theme';
import { useLibrary } from '@/context/LibraryContext';
import { usePlayerActions, usePlayerState } from '@/context/PlayerContext';
import {
  getDownloadedArtistProfile,
  getDownloadedTracksForArtist,
} from '@/data/downloadedArtists';
import { fetchArtistProfile, type ArtistProfileData } from '@/services/musicApi';
import type { Track } from '@/types/music';
import { resolveArtworkSource } from '@/utils/artworkSource';
import { preloadTracksBatch } from '@/utils/audioPreload';

const AnimatedFlatList = Animated.FlatList;

export default function ArtistProfileScreen() {
  const { name, downloadedOnly } = useLocalSearchParams<{
    name: string;
    downloadedOnly?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { customPlaylists } = useLibrary();
  const { currentTrackId, isPlaying, shuffle } = usePlayerState();
  const { playTrack, playShuffledList, togglePlayPause } = usePlayerActions();

  const rawName = name ?? 'Artist';
  let decodedName = rawName;
  try {
    decodedName = decodeURIComponent(rawName);
  } catch {
    decodedName = rawName;
  }
  const isDownloadedOnly = downloadedOnly === '1';
  const [profile, setProfile] = useState<ArtistProfileData | null>(null);
  const [loading, setLoading] = useState(!isDownloadedOnly);

  const scrollY = useSharedValue(0);
  const enterProgress = useSharedValue(Platform.OS === 'web' ? 0 : 1);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    enterProgress.set(withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }));
  }, [enterProgress]);

  const webEnterStyle = useAnimatedStyle(() => ({
    opacity: enterProgress.value,
    transform: [{ translateY: interpolate(enterProgress.value, [0, 1], [16, 0]) }],
  }));

  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  const stickyTitleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [150, 220], [0, 1], Extrapolation.CLAMP),
  }));

  const bannerImageStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: interpolate(scrollY.value, [-120, 0, 200], [1.18, 1, 1.05], Extrapolation.CLAMP),
      },
    ],
  }));

  const downloadedTracks = useMemo(
    () => getDownloadedTracksForArtist(customPlaylists, decodedName),
    [customPlaylists, decodedName],
  );
  const spotifyProfile = useMemo(
    () => getDownloadedArtistProfile(decodedName),
    [decodedName],
  );
  const displayName = spotifyProfile?.name ?? decodedName;

  useEffect(() => {
    if (isDownloadedOnly) return;

    let active = true;
    async function load() {
      setLoading(true);
      const data = await fetchArtistProfile(decodedName);
      if (active) {
        setProfile(data);
        setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [decodedName, isDownloadedOnly]);

  const combinedTracks = useMemo(
    () => [
      ...downloadedTracks,
      ...(profile?.topTracks ?? []).filter(
        (rt) =>
          !downloadedTracks.some((pt) => pt.title.toLowerCase() === rt.title.toLowerCase()),
      ),
    ],
    [downloadedTracks, profile?.topTracks],
  );
  const displayTracks = isDownloadedOnly ? downloadedTracks : combinedTracks;

  useEffect(() => {
    preloadTracksBatch(displayTracks, 2);
  }, [displayTracks]);
  const albums = useMemo(() => profile?.albums ?? [], [profile?.albums]);
  const artwork = spotifyProfile?.artwork || profile?.artwork || downloadedTracks[0]?.artwork || '';
  const artworkSource = resolveArtworkSource(artwork);
  const isArtistPlaying =
    Boolean(currentTrackId) && displayTracks.some((t) => t.id === currentTrackId);

  const handlePlayArtist = useCallback(() => {
    if (displayTracks.length === 0) return;
    if (isArtistPlaying) {
      togglePlayPause();
    } else {
      playTrack(displayTracks[0], displayTracks, displayName);
    }
  }, [displayName, displayTracks, isArtistPlaying, playTrack, togglePlayPause]);

  const handleShuffleArtist = useCallback(() => {
    if (displayTracks.length === 0) return;
    playShuffledList(displayTracks, displayName);
  }, [displayName, displayTracks, playShuffledList]);

  const handleTrackPress = useCallback(
    (track: Track) => {
      playTrack(track, displayTracks, displayName);
    },
    [displayName, displayTracks, playTrack],
  );

  const bottomPadding =
    Math.max(insets.bottom, 16) + (currentTrackId ? MINI_PLAYER_HEIGHT + 24 : 24);
  const profileGenre = profile?.genre;

  const listHeader = useMemo(
    () => (
      <View>
        {/* Collapsing Artist Banner */}
        <View style={[styles.banner, { paddingTop: Math.max(insets.top, 10) + 48 }]}>
          <LinearGradient colors={['#FFFFFF', '#BCE2FF']} style={StyleSheet.absoluteFill} />
          {artworkSource ? (
            <Animated.View style={[StyleSheet.absoluteFill, bannerImageStyle]}>
              <Image
                source={artworkSource}
                style={styles.bannerImage}
                contentFit="cover"
                cachePolicy="memory-disk"
                blurRadius={12}
              />
            </Animated.View>
          ) : null}
          <LinearGradient
            colors={['rgba(255,255,255,0.18)', 'rgba(244,250,255,0.86)', '#F4FAFF']}
            locations={[0, 0.72, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.bannerContent}>
            <View style={styles.avatarCircleWrap}>
              {artworkSource ? (
                <Image
                  source={artworkSource}
                  style={styles.avatarCircleImg}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              ) : (
                <View style={styles.avatarCircleFallback}>
                  <SymbolView
                    name={{ ios: 'person.fill', android: 'person', web: 'person' }}
                    size={40}
                    tintColor={CloudberryColors.primaryBright}
                  />
                </View>
              )}
            </View>
            <View style={styles.verifiedRow}>
              <SymbolView
                name={{ ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' }}
                size={16}
                tintColor={CloudberryColors.primaryBright}
              />
              <Text style={styles.verifiedText}>Artist</Text>
            </View>
            <Text style={styles.artistTitle}>{displayName}</Text>
            {displayTracks.length > 0 ? (
              <Text style={styles.genreText}>
                {displayTracks.length} {displayTracks.length === 1 ? 'song' : 'songs'}
                {!isDownloadedOnly && profileGenre ? ` • ${profileGenre}` : ''}
              </Text>
            ) : !isDownloadedOnly && profileGenre ? (
              <Text style={styles.genreText}>{profileGenre}</Text>
            ) : null}
          </View>
        </View>

        {/* Action Row */}
        <View style={styles.actionRow}>
          <View style={styles.rightPlayActions}>
            <SpringPressable
              onPress={handleShuffleArtist}
              disabled={displayTracks.length === 0}
              hoverScale={1.12}
              style={[styles.shuffleBtn, displayTracks.length === 0 && styles.disabled]}
              accessibilityLabel={`Shuffle ${displayName} songs`}>
              <SymbolView
                name={{ ios: 'shuffle', android: 'shuffle', web: 'shuffle' }}
                size={20}
                tintColor={shuffle ? CloudberryColors.primaryBright : CloudberryColors.textSecondary}
              />
            </SpringPressable>

            <SpringPressable
              onPress={handlePlayArtist}
              disabled={displayTracks.length === 0}
              hoverScale={1.08}
              scaleTo={0.9}
              haptic
              style={[styles.playFab, displayTracks.length === 0 && styles.disabled]}>
              <SymbolView
                name={
                  isArtistPlaying && isPlaying
                    ? { ios: 'pause.fill', android: 'pause', web: 'pause' }
                    : { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }
                }
                size={24}
                tintColor="#FFFFFF"
              />
            </SpringPressable>
          </View>
        </View>

        <View style={styles.listSectionHeader}>
          <Text style={styles.sectionTitle}>
            {isDownloadedOnly ? 'Songs' : 'Popular'}
          </Text>
        </View>
      </View>
    ),
    [
      artworkSource,
      bannerImageStyle,
      displayName,
      displayTracks.length,
      handlePlayArtist,
      handleShuffleArtist,
      insets.top,
      isArtistPlaying,
      isDownloadedOnly,
      isPlaying,
      profileGenre,
      shuffle,
    ],
  );

  const listEmpty = useMemo(
    () =>
      loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={CloudberryColors.primaryBright} />
          <Text style={styles.loadingText}>Loading artist songs...</Text>
        </View>
      ) : (
        <Text style={styles.emptyText}>No tracks found for this artist.</Text>
      ),
    [loading],
  );

  const listFooter = useMemo(
    () =>
      !isDownloadedOnly && albums.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Albums & Singles</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.albumRow}>
            {albums.map((album) => (
              <SpringPressable
                key={album.id}
                haptic
                hoverScale={1.03}
                hoverLift={-3}
                onPress={() =>
                  router.push({
                    pathname: '/collection/[id]',
                    params: { id: album.id },
                  })
                }
                style={styles.albumCard}>
                {album.artwork ? (
                  <Image
                    source={resolveArtworkSource(album.artwork) ?? { uri: album.artwork }}
                    style={styles.albumArt}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <View
                    style={[
                      styles.albumArtFallback,
                      { backgroundColor: album.gradientColors[0] },
                    ]}>
                    <SymbolView
                      name={{ ios: 'square.stack.fill', android: 'album', web: 'album' }}
                      size={28}
                      tintColor="#FFFFFF"
                    />
                  </View>
                )}
                <Text style={styles.albumTitle} numberOfLines={2}>
                  {album.title}
                </Text>
              </SpringPressable>
            ))}
          </ScrollView>
        </View>
      ) : undefined,
    [albums, isDownloadedOnly],
  );

  const renderTrackItem = useCallback(
    ({ item, index }: { item: Track; index: number }) => (
      <View style={styles.trackRowWrap}>
        <TrackRow
          track={item}
          index={index}
          isCurrent={item.id === currentTrackId}
          isPlaying={isPlaying && item.id === currentTrackId}
          onPressTrack={handleTrackPress}
        />
      </View>
    ),
    [currentTrackId, handleTrackPress, isPlaying],
  );

  return (
    <Animated.View style={[styles.root, webEnterStyle]}>
      <BlueOmbreBackdrop variant="detail" />

      {/* Sticky Top Header */}
      <View
        style={[
          styles.stickyHeader,
          { paddingTop: Math.max(insets.top, 10) + 4 },
        ]}>
        <SpringPressable
          onPress={() => router.back()}
          hitSlop={10}
          hoverScale={1.1}
          style={styles.backBtn}
          accessibilityLabel="Go back">
          <SymbolView
            name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
            size={20}
            tintColor={CloudberryColors.text}
          />
        </SpringPressable>
        <Animated.Text style={[styles.stickyTitle, stickyTitleStyle]} numberOfLines={1}>
          {displayName}
        </Animated.Text>
        <View style={styles.rightPlaceholder} />
      </View>

      <AnimatedFlatList
        data={displayTracks}
        keyExtractor={(item: Track, idx: number) => `${item.id}-${idx}`}
        renderItem={renderTrackItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        ListFooterComponent={listFooter}
        onScroll={scrollHandler}
        scrollEventThrottle={1}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        initialNumToRender={10}
        maxToRenderPerBatch={8}
        windowSize={7}
        updateCellsBatchingPeriod={40}
        removeClippedSubviews={Platform.OS === 'android'}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: CloudberryColors.background,
  },
  stickyHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickyTitle: {
    flex: 1,
    color: CloudberryColors.text,
    fontFamily: FontFamily.extrabold,
    fontSize: 17,
    textAlign: 'center',
    paddingHorizontal: Spacing.two,
  },
  rightPlaceholder: {
    width: 38,
  },
  banner: {
    minHeight: 280,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  bannerImage: {
    width: '100%',
    height: '100%',
    opacity: 0.45,
  },
  bannerContent: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
    gap: 6,
  },
  avatarCircleWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    overflow: 'hidden',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    backgroundColor: CloudberryColors.surfaceElevated,
    marginBottom: 4,
    shadowColor: '#1C7ED6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 5,
  },
  avatarCircleImg: {
    width: '100%',
    height: '100%',
  },
  avatarCircleFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CloudberryColors.surfaceHighlight,
  },
  rightPlayActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  shuffleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: CloudberryColors.surfaceElevated,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listSectionHeader: {
    paddingHorizontal: Spacing.two,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.one,
  },
  trackRowWrap: {
    paddingHorizontal: Spacing.two,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  verifiedText: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.bold,
    fontSize: 12,
  },
  artistTitle: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.extrabold,
    fontSize: 34,
    letterSpacing: -0.9,
  },
  genreText: {
    color: CloudberryColors.textSecondary,
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  playFab: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: CloudberryColors.primaryBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.4,
  },
  loadingBox: {
    paddingVertical: Spacing.five,
    alignItems: 'center',
    gap: Spacing.two,
  },
  loadingText: {
    color: CloudberryColors.textSecondary,
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
  },
  section: {
    paddingHorizontal: Spacing.two,
    paddingTop: Spacing.two,
    gap: Spacing.two,
  },
  sectionTitle: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.extrabold,
    fontSize: 20,
    letterSpacing: -0.5,
    paddingHorizontal: Spacing.one,
  },
  emptyText: {
    color: CloudberryColors.textSecondary,
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
    paddingHorizontal: Spacing.one,
  },
  albumRow: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.one,
  },
  albumCard: {
    width: 140,
    gap: 6,
  },
  albumArt: {
    width: 140,
    height: 140,
    borderRadius: Radius.md,
  },
  albumArtFallback: {
    width: 140,
    height: 140,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  albumTitle: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    letterSpacing: -0.2,
  },
});
