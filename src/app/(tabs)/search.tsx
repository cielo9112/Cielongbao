import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArtistCarousel } from '@/components/ArtistCarousel';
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
import { buildDownloadedArtists } from '@/data/downloadedArtists';
import { searchAllMusic, type SearchAllResult } from '@/services/musicApi';
import type { Track } from '@/types/music';
import { resolveArtworkSource } from '@/utils/artworkSource';

const SNOOPY_THINK = require('@/assets/images/snoopy-think.png');
const MAX_LOCAL_SEARCH_RESULTS = 40;

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const { currentTrackId, isPlaying } = usePlayerState();
  const { playTrack } = usePlayerActions();
  const {
    customPlaylists,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
  } = useLibrary();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchAllResult | null>(null);
  const [searching, setSearching] = useState(false);

  const focusAnim = useSharedValue(0);
  const searchBarAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(focusAnim.value, [0, 1], [1, 1.012]) }],
    borderColor: interpolateColor(
      focusAnim.value,
      [0, 1],
      [CloudberryColors.border, CloudberryColors.primaryBright],
    ),
  }));

  const allLibraryTracks = useMemo(() => {
    const seenTrackKeys = new Set<string>();
    return customPlaylists
      .flatMap((p) => p.tracks)
      .filter((t) => {
        const k = t.localAudioKey ?? t.spotifyId ?? t.id;
        if (seenTrackKeys.has(k)) return false;
        seenTrackKeys.add(k);
        return true;
      });
  }, [customPlaylists]);

  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();

  const localMatches = useMemo(
    () =>
      trimmed
        ? allLibraryTracks.filter(
            (t) =>
              t.title.toLowerCase().includes(lower) ||
              t.artist.toLowerCase().includes(lower),
          )
        : [],
    [allLibraryTracks, lower, trimmed],
  );

  useEffect(() => {
    if (!trimmed) return;

    let active = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      const data = await searchAllMusic(trimmed);
      if (active) {
        setResults(data);
        setSearching(false);
      }
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [trimmed]);

  const handleQueryChange = (text: string) => {
    setQuery(text);
    if (!text.trim()) {
      setResults(null);
      setSearching(false);
    }
  };

  const handleSubmit = () => {
    if (query.trim()) {
      addRecentSearch(query.trim());
    }
  };

  const bottomPadding =
    TAB_BAR_HEIGHT + Math.max(insets.bottom, 8) + (currentTrackId ? MINI_PLAYER_HEIGHT + 24 : 24);

  const downloadedArtists = useMemo(
    () => buildDownloadedArtists(customPlaylists),
    [customPlaylists],
  );

  const visibleLocalMatches = useMemo(
    () => localMatches.slice(0, MAX_LOCAL_SEARCH_RESULTS),
    [localMatches],
  );
  const matchingDownloadedArtists = useMemo(() => {
    if (!trimmed) return [];
    return downloadedArtists
      .filter((a) => a.name.toLowerCase().includes(lower))
      .sort((a, b) => {
        const aStarts = a.name.toLowerCase().startsWith(lower) ? 0 : 1;
        const bStarts = b.name.toLowerCase().startsWith(lower) ? 0 : 1;
        if (aStarts !== bStarts) return aStarts - bStarts;
        return b.trackCount - a.trackCount;
      })
      .slice(0, 12);
  }, [downloadedArtists, lower, trimmed]);
  const remoteTracks = useMemo(
    () => [...(results?.audiusTracks ?? []), ...(results?.itunesTracks ?? [])],
    [results?.audiusTracks, results?.itunesTracks],
  );
  const remoteOnlyArtists = useMemo(() => {
    const seenNames = new Set(matchingDownloadedArtists.map((a) => a.name.toLowerCase()));
    const list: { id: string; name: string; artwork: string }[] = [];
    for (const remote of results?.artists ?? []) {
      const lowerName = remote.name.toLowerCase();
      if (seenNames.has(lowerName)) continue;
      seenNames.add(lowerName);
      list.push({
        id: remote.id,
        name: remote.name,
        artwork: remote.artwork,
      });
    }
    return list.slice(0, 6);
  }, [matchingDownloadedArtists, results?.artists]);

  const handleSelectSearchArtist = useCallback(
    (artistName: string) => {
      addRecentSearch(trimmed);
      router.push({
        pathname: '/artist/[name]',
        params: { name: encodeURIComponent(artistName), downloadedOnly: '1' },
      });
    },
    [addRecentSearch, trimmed],
  );

  const handlePlayLocalMatch = useCallback(
    (track: Track) => {
      addRecentSearch(trimmed);
      playTrack(track, localMatches, 'Your Playlists');
    },
    [addRecentSearch, localMatches, playTrack, trimmed],
  );

  const handlePlayRemoteMatch = useCallback(
    (track: Track) => {
      addRecentSearch(trimmed);
      playTrack(track, remoteTracks, `Search: ${trimmed}`);
    },
    [addRecentSearch, playTrack, remoteTracks, trimmed],
  );

  return (
    <View style={styles.root}>
      <BlueOmbreBackdrop variant="search" />
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.stickyHeader}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>Search</Text>
            <Image source={SNOOPY_THINK} style={styles.headerSnoopy} contentFit="contain" />
          </View>
          <Animated.View style={[styles.searchBar, searchBarAnimStyle]}>
            <SymbolView
              name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
              size={18}
              tintColor={CloudberryColors.primaryBright}
            />
            <TextInput
              value={query}
              onChangeText={handleQueryChange}
              onSubmitEditing={handleSubmit}
              onFocus={() =>
                focusAnim.set(withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) }))
              }
              onBlur={() =>
                focusAnim.set(withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic) }))
              }
              placeholder="Search your playlists or new music"
              placeholderTextColor={CloudberryColors.textMuted}
              style={styles.searchInput}
              returnKeyType="search"
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searching ? (
              <ActivityIndicator size="small" color={CloudberryColors.primaryBright} />
            ) : query.length > 0 ? (
              <Animated.View entering={ZoomIn.duration(150)}>
                <SpringPressable
                  onPress={() => handleQueryChange('')}
                  hitSlop={10}
                  hoverScale={1.15}
                  accessibilityLabel="Clear search">
                  <SymbolView
                    name={{ ios: 'xmark.circle.fill', android: 'close', web: 'close' }}
                    size={18}
                    tintColor={CloudberryColors.textSecondary}
                  />
                </SpringPressable>
              </Animated.View>
            ) : null}
          </Animated.View>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}>
          <Animated.View
            key={trimmed ? 'results' : 'browse'}
            entering={FadeIn.duration(200)}
            style={styles.sectionStack}>
            {!trimmed ? (
              <>
              {recentSearches.length > 0 && (
                <View style={styles.section}>
                  <View style={styles.sectionRow}>
                    <Text style={styles.sectionTitle}>Recent searches</Text>
                    <Pressable onPress={clearRecentSearches}>
                      <Text style={styles.clearLink}>Clear all</Text>
                    </Pressable>
                  </View>
                  <View style={styles.recentChipsWrap}>
                    {recentSearches.map((item) => (
                      <View key={item} style={styles.recentChip}>
                        <Pressable
                          onPress={() => handleQueryChange(item)}
                          style={styles.recentChipTextWrap}>
                          <SymbolView
                            name={{
                              ios: 'clock.arrow.circlepath',
                              android: 'history',
                              web: 'history',
                            }}
                            size={13}
                            tintColor={CloudberryColors.primaryBright}
                          />
                          <Text style={styles.recentChipText}>{item}</Text>
                        </Pressable>
                        <Pressable onPress={() => removeRecentSearch(item)} hitSlop={6}>
                          <SymbolView
                            name={{ ios: 'xmark', android: 'close', web: 'close' }}
                            size={12}
                            tintColor={CloudberryColors.textMuted}
                          />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              <PlaylistCarousel title="Your playlists" playlists={customPlaylists} />

              {downloadedArtists.length > 0 && (
                <ArtistCarousel title="Artists" artists={downloadedArtists} />
              )}
            </>
          ) : (
            <>
              {matchingDownloadedArtists.length > 0 && (
                <ArtistCarousel
                  title="Artists"
                  artists={matchingDownloadedArtists}
                  onArtistPress={handleSelectSearchArtist}
                />
              )}

              {localMatches.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>In your playlists</Text>
                  <View style={styles.trackList}>
                    {visibleLocalMatches.map((track, idx) => (
                      <TrackRow
                        key={`${track.id}-${idx}`}
                        track={track}
                        isCurrent={track.id === currentTrackId}
                        isPlaying={isPlaying && track.id === currentTrackId}
                        onPressTrack={handlePlayLocalMatch}
                      />
                    ))}
                  </View>
                  {localMatches.length > MAX_LOCAL_SEARCH_RESULTS && (
                    <Text style={styles.moreResultsHint}>
                      Showing {MAX_LOCAL_SEARCH_RESULTS} of {localMatches.length} matches — type more to narrow
                    </Text>
                  )}
                </View>
              )}

              {remoteTracks.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>More results</Text>
                  <View style={styles.trackList}>
                    {remoteTracks.slice(0, 14).map((track, idx) => (
                      <TrackRow
                        key={`${track.id}-${idx}`}
                        track={track}
                        isCurrent={track.id === currentTrackId}
                        isPlaying={isPlaying && track.id === currentTrackId}
                        onPressTrack={handlePlayRemoteMatch}
                      />
                    ))}
                  </View>
                </View>
              )}

              {remoteOnlyArtists.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    {matchingDownloadedArtists.length > 0 ? 'More artists' : 'Artists'}
                  </Text>
                  <View style={styles.trackList}>
                    {remoteOnlyArtists.map((artist) => (
                      <SpringPressable
                        key={artist.id}
                        hoverScale={1.01}
                        hoverLift={-1}
                        onPress={() => {
                          addRecentSearch(trimmed);
                          router.push({
                            pathname: '/artist/[name]',
                            params: { name: encodeURIComponent(artist.name) },
                          });
                        }}
                        style={styles.artistRow}>
                        {artist.artwork ? (
                          <Image
                            source={resolveArtworkSource(artist.artwork) ?? { uri: artist.artwork }}
                            style={styles.artistThumb}
                            contentFit="cover"
                            cachePolicy="memory-disk"
                          />
                        ) : (
                          <View style={styles.artistThumbFallback}>
                            <SymbolView
                              name={{ ios: 'person.fill', android: 'person', web: 'person' }}
                              size={20}
                              tintColor={CloudberryColors.text}
                            />
                          </View>
                        )}
                        <View style={styles.artistInfo}>
                          <Text style={styles.artistName} numberOfLines={1}>
                            {artist.name}
                          </Text>
                          <Text style={styles.artistRole}>Artist</Text>
                        </View>
                        <SymbolView
                          name={{
                            ios: 'chevron.right',
                            android: 'chevron_right',
                            web: 'chevron_right',
                          }}
                          size={16}
                          tintColor={CloudberryColors.textMuted}
                        />
                      </SpringPressable>
                    ))}
                  </View>
                </View>
              )}

              {!searching &&
                matchingDownloadedArtists.length === 0 &&
                localMatches.length === 0 &&
                remoteTracks.length === 0 &&
                remoteOnlyArtists.length === 0 && (
                <View style={styles.emptyBox}>
                  <Image source={SNOOPY_THINK} style={styles.emptySnoopy} contentFit="contain" />
                  <Text style={styles.emptyTitle}>No results for &ldquo;{trimmed}&rdquo;</Text>
                  <Text style={styles.emptySub}>Try another song title or artist name.</Text>
                </View>
              )}
            </>
          )}
          </Animated.View>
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
  stickyHeader: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
    gap: Spacing.two,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSnoopy: {
    width: 44,
    height: 44,
  },
  title: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.extrabold,
    fontSize: 28,
    letterSpacing: -0.7,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    backgroundColor: CloudberryColors.surfaceElevated,
    borderColor: CloudberryColors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    height: 48,
  },
  searchInput: {
    flex: 1,
    color: CloudberryColors.text,
    fontFamily: FontFamily.medium,
    fontSize: 15,
  },
  content: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.one,
  },
  sectionStack: {
    gap: Spacing.four,
  },
  section: {
    gap: Spacing.two,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.extrabold,
    fontSize: 18,
    letterSpacing: -0.4,
  },
  clearLink: {
    color: CloudberryColors.primaryBright,
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
  },
  recentChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: CloudberryColors.surfaceElevated,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    borderRadius: Radius.pill,
    paddingLeft: 10,
    paddingRight: 10,
    paddingVertical: 7,
  },
  recentChipTextWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  recentChipText: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  trackList: {
    gap: Spacing.half,
  },
  moreResultsHint: {
    color: CloudberryColors.textMuted,
    fontFamily: FontFamily.medium,
    fontSize: 12,
    paddingHorizontal: Spacing.one,
    paddingTop: Spacing.one,
  },
  artistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.md,
    backgroundColor: CloudberryColors.surfaceElevated,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
  },
  artistThumb: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  artistThumbFallback: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: CloudberryColors.surfaceHighlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artistInfo: {
    flex: 1,
    gap: 2,
  },
  artistName: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.bold,
    fontSize: 15,
    letterSpacing: -0.2,
  },
  artistRole: {
    color: CloudberryColors.textSecondary,
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
  },
  emptyBox: {
    backgroundColor: CloudberryColors.surfaceElevated,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    borderRadius: Radius.lg,
    padding: Spacing.four,
    alignItems: 'center',
    gap: Spacing.one,
  },
  emptySnoopy: {
    width: 76,
    height: 76,
    marginBottom: 4,
  },
  emptyTitle: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.bold,
    fontSize: 16,
  },
  emptySub: {
    color: CloudberryColors.textSecondary,
    fontFamily: FontFamily.regular,
    fontSize: 13,
    textAlign: 'center',
  },
});
