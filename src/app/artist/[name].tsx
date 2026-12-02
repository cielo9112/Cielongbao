import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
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
import { usePlayer } from '@/context/PlayerContext';
import { fetchArtistProfile, type ArtistProfileData } from '@/services/musicApi';

export default function ArtistProfileScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const insets = useSafeAreaInsets();
  const { customPlaylists, isFollowingArtist, toggleFollowArtist } = useLibrary();
  const { currentTrack, isPlaying, playTrack, togglePlayPause, openTrackMenu } = usePlayer();

  const decodedName = decodeURIComponent(name ?? 'Artist');
  const [profile, setProfile] = useState<ArtistProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  const scrollY = useSharedValue(0);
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

  const playlistTracksForArtist = customPlaylists
    .flatMap((p) => p.tracks)
    .filter((t) => t.artist.toLowerCase().includes(decodedName.toLowerCase()));

  useEffect(() => {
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
  }, [decodedName]);

  const following = isFollowingArtist(decodedName);
  const combinedTracks = [
    ...playlistTracksForArtist,
    ...(profile?.topTracks ?? []).filter(
      (rt) => !playlistTracksForArtist.some((pt) => pt.title.toLowerCase() === rt.title.toLowerCase()),
    ),
  ];
  const albums = profile?.albums ?? [];
  const artwork = playlistTracksForArtist[0]?.artwork || profile?.artwork || '';
  const isArtistPlaying =
    Boolean(currentTrack) && combinedTracks.some((t) => t.id === currentTrack?.id);

  const handlePlayArtist = () => {
    if (combinedTracks.length === 0) return;
    if (isArtistPlaying) {
      togglePlayPause();
    } else {
      playTrack(combinedTracks[0], combinedTracks, decodedName);
    }
  };

  const bottomPadding =
    Math.max(insets.bottom, 16) + (currentTrack ? MINI_PLAYER_HEIGHT + 24 : 24);

  return (
    <View style={styles.root}>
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
          {decodedName}
        </Animated.Text>
        <View style={styles.rightPlaceholder} />
      </View>

      <Animated.ScrollView
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomPadding }}>
        {/* Collapsing Artist Banner */}
        <View style={styles.banner}>
          <LinearGradient colors={['#FFFFFF', '#BCE2FF']} style={StyleSheet.absoluteFill} />
          {artwork ? (
            <Animated.View style={[StyleSheet.absoluteFill, bannerImageStyle]}>
              <Image
                source={{ uri: artwork }}
                style={styles.bannerImage}
                contentFit="cover"
              />
            </Animated.View>
          ) : null}
          <LinearGradient
            colors={['rgba(255,255,255,0.1)', 'rgba(244,250,255,0.85)', '#F4FAFF']}
            locations={[0, 0.72, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.bannerContent}>
            <View style={styles.verifiedRow}>
              <SymbolView
                name={{ ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' }}
                size={16}
                tintColor={CloudberryColors.primaryBright}
              />
              <Text style={styles.verifiedText}>Artist</Text>
            </View>
            <Text style={styles.artistTitle}>{decodedName}</Text>
            {profile?.genre ? (
              <Text style={styles.genreText}>{profile.genre}</Text>
            ) : null}
          </View>
        </View>

        {/* Action Row */}
        <View style={styles.actionRow}>
          <SpringPressable
            onPress={() =>
              toggleFollowArtist({
                id: `artist-${decodedName.toLowerCase()}`,
                name: decodedName,
                artwork,
                genre: profile?.genre,
              })
            }
            hoverScale={1.05}
            style={[styles.followBtn, following && styles.followBtnActive]}>
            <Text style={[styles.followText, following && styles.followTextActive]}>
              {following ? 'Following' : 'Follow'}
            </Text>
          </SpringPressable>

          <SpringPressable
            onPress={handlePlayArtist}
            disabled={combinedTracks.length === 0}
            hoverScale={1.08}
            scaleTo={0.9}
            haptic
            style={[styles.playFab, combinedTracks.length === 0 && styles.disabled]}>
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

        {loading && combinedTracks.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={CloudberryColors.primaryBright} />
            <Text style={styles.loadingText}>Loading artist songs...</Text>
          </View>
        ) : (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Popular</Text>
              {combinedTracks.length === 0 ? (
                <Text style={styles.emptyText}>No tracks found for this artist.</Text>
              ) : (
                combinedTracks.slice(0, 12).map((track, idx) => (
                  <TrackRow
                    key={`${track.id}-${idx}`}
                    track={track}
                    index={idx}
                    onPress={() => playTrack(track, combinedTracks, decodedName)}
                    onMorePress={() => openTrackMenu(track)}
                  />
                ))
              )}
            </View>

            {albums.length > 0 && (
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
                          source={{ uri: album.artwork }}
                          style={styles.albumArt}
                          contentFit="cover"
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
            )}
          </>
        )}
      </Animated.ScrollView>
    </View>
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
    height: 270,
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
    gap: 4,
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
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  followBtn: {
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    backgroundColor: CloudberryColors.surfaceElevated,
    borderRadius: Radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  followBtnActive: {
    borderColor: CloudberryColors.primaryBright,
    backgroundColor: 'rgba(56, 152, 236, 0.16)',
  },
  followText: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
  followTextActive: {
    color: CloudberryColors.primaryBright,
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
