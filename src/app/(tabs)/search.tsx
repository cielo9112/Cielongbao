import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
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
import { searchAllMusic, type SearchAllResult } from '@/services/musicApi';

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { currentTrack, playTrack, openTrackMenu } = usePlayer();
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

  const available = Math.max(280, width - Spacing.three * 2);
  const cols = width < 520 ? 2 : Math.max(3, Math.floor((available + Spacing.three) / (188 + Spacing.three)));
  const tileWidth = Math.min(188, Math.floor((available - Spacing.three * (cols - 1)) / cols));

  const seenTrackKeys = new Set<string>();
  const allLibraryTracks = customPlaylists
    .flatMap((p) => p.tracks)
    .filter((t) => {
      const k = t.localAudioKey ?? t.spotifyId ?? t.id;
      if (seenTrackKeys.has(k)) return false;
      seenTrackKeys.add(k);
      return true;
    });
  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();

  const localMatches = trimmed
    ? allLibraryTracks.filter(
        (t) =>
          t.title.toLowerCase().includes(lower) ||
          t.artist.toLowerCase().includes(lower),
      )
    : [];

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
    TAB_BAR_HEIGHT + Math.max(insets.bottom, 8) + (currentTrack ? MINI_PLAYER_HEIGHT + 24 : 24);

  const remoteTracks = [...(results?.audiusTracks ?? []), ...(results?.itunesTracks ?? [])];
  const artists = results?.artists ?? [];

  return (
    <View style={styles.root}>
      <BlueOmbreBackdrop variant="search" />
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.stickyHeader}>
          <Text style={styles.title}>Search</Text>
          <View style={styles.searchBar}>
            <SymbolView
              name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
              size={18}
              tintColor={CloudberryColors.primaryBright}
            />
            <TextInput
              value={query}
              onChangeText={handleQueryChange}
              onSubmitEditing={handleSubmit}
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
            ) : null}
          </View>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}>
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

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Your playlists</Text>
                <View style={styles.playlistRow}>
                  {customPlaylists.map((playlist) => (
                    <SpringPressable
                      key={playlist.id}
                      haptic
                      hoverScale={1.03}
                      hoverLift={-4}
                      containerStyle={{ width: tileWidth }}
                      onPress={() =>
                        router.push({
                          pathname: '/collection/[id]',
                          params: { id: playlist.id },
                        })
                      }
                      style={styles.playlistTile}>
                      {playlist.artwork ? (
                        <Image
                          source={{ uri: playlist.artwork }}
                          style={styles.playlistTileArt}
                          contentFit="cover"
                        />
                      ) : null}
                      <Text style={styles.playlistTileTitle} numberOfLines={1}>
                        {playlist.title}
                      </Text>
                      <Text style={styles.playlistTileSub}>
                        {playlist.tracks.length} songs
                      </Text>
                    </SpringPressable>
                  ))}
                </View>
              </View>
            </>
          ) : (
            <>
              {localMatches.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>In your playlists</Text>
                  <View style={styles.trackList}>
                    {localMatches.map((track, idx) => (
                      <TrackRow
                        key={`${track.id}-${idx}`}
                        track={track}
                        onPress={() => {
                          addRecentSearch(trimmed);
                          playTrack(track, localMatches, 'Your Playlists');
                        }}
                        onMorePress={() => openTrackMenu(track)}
                      />
                    ))}
                  </View>
                </View>
              )}

              {remoteTracks.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>More results</Text>
                  <View style={styles.trackList}>
                    {remoteTracks.slice(0, 14).map((track) => (
                      <TrackRow
                        key={track.id}
                        track={track}
                        onPress={() => {
                          addRecentSearch(trimmed);
                          playTrack(track, remoteTracks, `Search: ${trimmed}`);
                        }}
                        onMorePress={() => openTrackMenu(track)}
                      />
                    ))}
                  </View>
                </View>
              )}

              {artists.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Artists</Text>
                  <View style={styles.trackList}>
                    {artists.slice(0, 6).map((artist) => (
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
                            source={{ uri: artist.artwork }}
                            style={styles.artistThumb}
                            contentFit="cover"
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

              {!searching && localMatches.length === 0 && remoteTracks.length === 0 && (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyTitle}>No results for &ldquo;{trimmed}&rdquo;</Text>
                  <Text style={styles.emptySub}>Try another song title or artist name.</Text>
                </View>
              )}
            </>
          )}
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
  playlistRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  playlistTile: {
    width: '100%',
    backgroundColor: CloudberryColors.surfaceElevated,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    borderRadius: Radius.lg,
    padding: Spacing.two,
    gap: 6,
  },
  playlistTileArt: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: Radius.md,
  },
  playlistTileTitle: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    letterSpacing: -0.2,
  },
  playlistTileSub: {
    color: CloudberryColors.textSecondary,
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  trackList: {
    gap: Spacing.half,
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
