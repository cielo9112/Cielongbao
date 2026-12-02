import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Share,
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
  CloudberryGradients,
  FontFamily,
  MINI_PLAYER_HEIGHT,
  Radius,
  Spacing,
} from '@/constants/theme';
import { useLibrary } from '@/context/LibraryContext';
import { usePlayer } from '@/context/PlayerContext';
import { fetchGenreCollection, fetchItunesAlbumTracks } from '@/services/musicApi';
import type { Collection } from '@/types/music';
import { pickPlaylistImage } from '@/utils/pickPlaylistImage';

export default function CollectionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const {
    likedTracks,
    localTracks,
    customPlaylists,
    updatePlaylistArtwork,
    deletePlaylist,
    removeTrackFromPlaylist,
    getCachedCollection,
  } = useLibrary();
  const {
    currentTrack,
    isPlaying,
    playTrack,
    playShuffledList,
    togglePlayPause,
    shuffle,
    openTrackMenu,
    showToast,
  } = usePlayer();

  const [remoteCollection, setRemoteCollection] = useState<Collection | null>(null);
  const [loading, setLoading] = useState(false);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);

  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  const stickyTitleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [150, 225], [0, 1], Extrapolation.CLAMP),
  }));

  const heroArtStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: interpolate(scrollY.value, [-120, 0, 200], [1.15, 1, 0.78], Extrapolation.CLAMP),
      },
    ],
    opacity: interpolate(scrollY.value, [0, 210], [1, 0.25], Extrapolation.CLAMP),
  }));

  const collectionId = id ?? 'liked';
  const customMatch = customPlaylists.find((p) => p.id === collectionId);
  const cachedMatch = getCachedCollection(collectionId);

  useEffect(() => {
    let active = true;
    async function loadRemote() {
      if (
        collectionId === 'liked' ||
        collectionId === 'local' ||
        customMatch ||
        cachedMatch
      ) {
        return;
      }

      setLoading(true);
      if (collectionId.startsWith('genre-')) {
        const col = await fetchGenreCollection(collectionId);
        if (active) {
          setRemoteCollection(col);
          setLoading(false);
        }
        return;
      }

      if (collectionId.startsWith('album-')) {
        const res = await fetchItunesAlbumTracks(collectionId);
        if (active) {
          setRemoteCollection(res.collection);
          setLoading(false);
        }
        return;
      }

      if (active) setLoading(false);
    }
    loadRemote();
    return () => {
      active = false;
    };
  }, [cachedMatch, collectionId, customMatch]);

  const resolvedCollection: Collection =
    collectionId === 'liked'
      ? {
          id: 'liked',
          title: 'Liked Songs',
          subtitle: `${likedTracks.length} saved song${likedTracks.length === 1 ? '' : 's'}`,
          description: 'Your saved favorites.',
          gradientColors: ['#7CC4FA', '#1D74D2'],
          kind: 'liked',
          tracks: likedTracks,
        }
      : collectionId === 'local'
        ? {
            id: 'local',
            title: 'Local Audio Files',
            subtitle: `${localTracks.length} file${localTracks.length === 1 ? '' : 's'}`,
            gradientColors: ['#3898EC', '#1C7ED6'],
            kind: 'local',
            tracks: localTracks,
          }
        : customMatch ??
          cachedMatch ??
          remoteCollection ?? {
            id: collectionId,
            title: loading ? 'Loading...' : 'Collection',
            subtitle: '',
            gradientColors: ['#3898EC', '#BCE2FF'],
            kind: 'playlist',
            tracks: [],
          };

  const tracks = resolvedCollection.tracks;
  const isCollectionPlaying =
    Boolean(currentTrack) && tracks.some((t) => t.id === currentTrack?.id);

  const handlePlayAll = () => {
    if (tracks.length === 0) return;
    if (isCollectionPlaying) {
      togglePlayPause();
    } else {
      playTrack(tracks[0], tracks, resolvedCollection.title);
    }
  };

  const handleShufflePlay = () => {
    if (tracks.length === 0) return;
    playShuffledList(tracks, resolvedCollection.title);
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Listening to "${resolvedCollection.title}" (${tracks.length} songs) on Cloudberry`,
      });
    } catch {
      // Ignore cancelled share
    }
  };

  const handleChangeArtwork = async () => {
    if (!customMatch) return;
    const uri = await pickPlaylistImage();
    if (uri) {
      updatePlaylistArtwork(customMatch.id, uri);
      showToast('Playlist picture updated');
    }
  };

  const handleDeletePlaylist = () => {
    if (!customMatch) return;
    setDeleteConfirmVisible(true);
  };

  const confirmDeletePlaylist = () => {
    if (!customMatch) return;
    const removedTitle = customMatch.title;
    deletePlaylist(customMatch.id);
    setDeleteConfirmVisible(false);
    showToast(`Deleted "${removedTitle}"`);
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/library');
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
          {resolvedCollection.title}
        </Animated.Text>

        <View style={styles.topRightPlaceholder} />
      </View>

      <Animated.ScrollView
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomPadding }}>
        {resolvedCollection.artwork ? (
          <View pointerEvents="none" style={styles.heroBgWrap}>
            <Image
              source={{ uri: resolvedCollection.artwork }}
              style={styles.heroBgImage}
              contentFit="cover"
              blurRadius={20}
            />
            <LinearGradient
              colors={['rgba(247, 251, 255, 0.25)', 'rgba(237, 247, 255, 0.72)', CloudberryColors.background]}
              style={StyleSheet.absoluteFill}
            />
          </View>
        ) : null}

        <View style={[styles.hero, { paddingTop: Math.max(insets.top, 14) + 52 }]}>
          <Animated.View style={[styles.heroArtworkBox, heroArtStyle]}>
            {resolvedCollection.artwork ? (
              <Image
                source={{ uri: resolvedCollection.artwork }}
                style={styles.heroArtwork}
                contentFit="cover"
              />
            ) : (
              <LinearGradient
                colors={CloudberryGradients.likedTile}
                style={styles.heroArtworkFallback}>
                <SymbolView
                  name={
                    resolvedCollection.kind === 'liked'
                      ? { ios: 'heart.fill', android: 'favorite', web: 'favorite' }
                      : { ios: 'music.note.list', android: 'queue_music', web: 'queue_music' }
                  }
                  size={66}
                  tintColor="#FFFFFF"
                />
              </LinearGradient>
            )}
          </Animated.View>

          <View style={styles.heroText}>
            <Text style={styles.heroTitle}>{resolvedCollection.title}</Text>
            <Text style={styles.heroSub}>{resolvedCollection.subtitle}</Text>
          </View>

          {/* Controls Bar */}
          <View style={styles.controlsBar}>
            <View style={styles.leftActions}>
              <SpringPressable onPress={handleShare} hoverScale={1.1} style={styles.actionCircle}>
                <SymbolView
                  name={{ ios: 'square.and.arrow.up', android: 'share', web: 'share' }}
                  size={18}
                  tintColor={CloudberryColors.text}
                />
              </SpringPressable>

              {customMatch && (
                <>
                  <SpringPressable
                    onPress={handleChangeArtwork}
                    hoverScale={1.1}
                    style={styles.actionCircle}
                    accessibilityLabel="Change playlist picture">
                    <SymbolView
                      name={{ ios: 'photo.on.rectangle.angled', android: 'add_photo_alternate', web: 'add_photo_alternate' }}
                      size={18}
                      tintColor={CloudberryColors.primaryBright}
                    />
                  </SpringPressable>

                  <SpringPressable
                    onPress={handleDeletePlaylist}
                    hoverScale={1.1}
                    style={styles.actionCircle}
                    accessibilityLabel="Delete playlist">
                    <SymbolView
                      name={{ ios: 'trash', android: 'delete', web: 'delete' }}
                      size={18}
                      tintColor={CloudberryColors.danger}
                    />
                  </SpringPressable>
                </>
              )}
            </View>

            <View style={styles.rightPlayActions}>
              <SpringPressable
                onPress={handleShufflePlay}
                disabled={tracks.length === 0}
                hoverScale={1.12}
                style={[styles.shuffleBtn, tracks.length === 0 && styles.disabled]}>
                <SymbolView
                  name={{ ios: 'shuffle', android: 'shuffle', web: 'shuffle' }}
                  size={20}
                  tintColor={shuffle ? CloudberryColors.primaryBright : CloudberryColors.textSecondary}
                />
              </SpringPressable>

              <SpringPressable
                onPress={handlePlayAll}
                disabled={tracks.length === 0}
                hoverScale={1.08}
                scaleTo={0.9}
                haptic
                style={[styles.playFab, tracks.length === 0 && styles.disabled]}>
                <SymbolView
                  name={
                    isCollectionPlaying && isPlaying
                      ? { ios: 'pause.fill', android: 'pause', web: 'pause' }
                      : { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }
                  }
                  size={24}
                  tintColor="#FFFFFF"
                />
              </SpringPressable>
            </View>
          </View>
        </View>

        <View style={styles.trackSection}>
          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={CloudberryColors.primaryBright} />
              <Text style={styles.loadingText}>Loading songs...</Text>
            </View>
          ) : tracks.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No songs here yet</Text>
              <Text style={styles.emptySub}>
                Heart songs or add tracks using the ... menu anywhere in Cloudberry.
              </Text>
            </View>
          ) : (
            tracks.map((track, idx) => (
              <View key={`${track.id}-${idx}`} style={styles.trackRowWrap}>
                <View style={styles.trackRowFlex}>
                  <TrackRow
                    track={track}
                    index={idx}
                    onPress={() => playTrack(track, tracks, resolvedCollection.title)}
                    onMorePress={() => openTrackMenu(track)}
                  />
                </View>
                {customMatch && !customMatch.spotifyPlaylistId && (
                  <Pressable
                    onPress={() => removeTrackFromPlaylist(customMatch.id, track.id)}
                    hitSlop={8}
                    style={styles.removeBtn}>
                    <SymbolView
                      name={{ ios: 'xmark', android: 'close', web: 'close' }}
                      size={15}
                      tintColor={CloudberryColors.textMuted}
                    />
                  </Pressable>
                )}
              </View>
            ))
          )}
        </View>
      </Animated.ScrollView>

      <Modal
        visible={deleteConfirmVisible}
        animationType="fade"
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setDeleteConfirmVisible(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setDeleteConfirmVisible(false)} />
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Delete Playlist</Text>
            <Text style={styles.modalBody}>
              Are you sure you want to delete &ldquo;{customMatch?.title}&rdquo;?
            </Text>
            <View style={styles.modalBtns}>
              <SpringPressable
                onPress={() => setDeleteConfirmVisible(false)}
                style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Cancel</Text>
              </SpringPressable>
              <SpringPressable onPress={confirmDeletePlaylist} style={styles.deleteBtn}>
                <Text style={styles.deleteText}>Delete</Text>
              </SpringPressable>
            </View>
          </View>
        </View>
      </Modal>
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
  topRightPlaceholder: {
    width: 38,
  },
  hero: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
    gap: Spacing.three,
  },
  heroBgWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 410,
    overflow: 'hidden',
  },
  heroBgImage: {
    width: '100%',
    height: '100%',
    opacity: 0.42,
  },
  heroArtworkBox: {
    alignSelf: 'center',
    width: 208,
    height: 208,
    borderRadius: Radius.xl,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    shadowColor: '#1C7ED6',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 8,
  },
  heroArtwork: {
    width: '100%',
    height: '100%',
  },
  heroArtworkFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroText: {
    gap: 4,
  },
  heroTitle: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.extrabold,
    fontSize: 26,
    letterSpacing: -0.6,
  },
  heroSub: {
    color: CloudberryColors.textSecondary,
    fontFamily: FontFamily.semibold,
    fontSize: 13,
  },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  actionCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: CloudberryColors.surfaceElevated,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightPlayActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  shuffleBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playFab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: CloudberryColors.primaryBright,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1C7ED6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  disabled: {
    opacity: 0.4,
  },
  trackSection: {
    paddingHorizontal: Spacing.two,
    gap: Spacing.half,
  },
  trackRowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  trackRowFlex: {
    flex: 1,
  },
  removeBtn: {
    paddingHorizontal: 6,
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
  emptyBox: {
    margin: Spacing.three,
    padding: Spacing.four,
    backgroundColor: CloudberryColors.surfaceElevated,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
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
    lineHeight: 18,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 34, 58, 0.42)',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    padding: Spacing.four,
    gap: Spacing.three,
    maxWidth: 400,
    width: '100%',
    alignSelf: 'center',
  },
  modalTitle: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.extrabold,
    fontSize: 18,
    textAlign: 'center',
  },
  modalBody: {
    color: CloudberryColors.textSecondary,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  modalBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.two,
  },
  cancelBtn: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
  },
  cancelText: {
    color: CloudberryColors.textSecondary,
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  deleteBtn: {
    backgroundColor: CloudberryColors.danger,
    paddingHorizontal: Spacing.four,
    paddingVertical: 10,
    borderRadius: Radius.pill,
  },
  deleteText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.extrabold,
    fontSize: 14,
  },
});
