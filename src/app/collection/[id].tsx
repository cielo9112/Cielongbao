import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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

import { AnimatedDialogModal } from '@/components/AnimatedSheetModal';
import { BlueOmbreBackdrop } from '@/components/BlueOmbreBackdrop';
import { ColorPickerPanel } from '@/components/ColorPickerPanel';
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
import { usePlayerActions, usePlayerState } from '@/context/PlayerContext';
import { fetchGenreCollection, fetchItunesAlbumTracks } from '@/services/musicApi';
import type { Collection, Track } from '@/types/music';
import { resolveArtworkSource } from '@/utils/artworkSource';
import { preloadTracksBatch } from '@/utils/audioPreload';
import { pickPlaylistImage } from '@/utils/pickPlaylistImage';
import { buildPlaylistTheme } from '@/utils/playlistTheme';

const SNOOPY_HEART = require('@/assets/images/snoopy-heart.png');
const SNOOPY_HEADPHONES = require('@/assets/images/snoopy-headphones.png');
const SNOOPY_CLOUD = require('@/assets/images/snoopy-cloud.png');

const AnimatedFlatList = Animated.FlatList;

export default function CollectionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const {
    likedTracks,
    localTracks,
    customPlaylists,
    updatePlaylistArtwork,
    updatePlaylistColor,
    renamePlaylist,
    deletePlaylist,
    removeTrackFromPlaylist,
    getCachedCollection,
  } = useLibrary();
  const { currentTrackId, isPlaying, shuffle } = usePlayerState();
  const { playTrack, playShuffledList, togglePlayPause, showToast } =
    usePlayerActions();

  const [remoteCollection, setRemoteCollection] = useState<Collection | null>(null);
  const [loading, setLoading] = useState(false);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [colorModalVisible, setColorModalVisible] = useState(false);
  const [draftColor, setDraftColor] = useState<string>(CloudberryColors.primary);
  const [renameModalVisible, setRenameModalVisible] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');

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

  useEffect(() => {
    preloadTracksBatch(tracks, 2);
  }, [tracks]);
  const playlistTheme = useMemo(
    () =>
      resolvedCollection.themeColor
        ? buildPlaylistTheme(resolvedCollection.themeColor)
        : null,
    [resolvedCollection.themeColor],
  );
  const draftTheme = useMemo(() => buildPlaylistTheme(draftColor), [draftColor]);
  const artworkSource = resolveArtworkSource(resolvedCollection.artwork);
  const isCollectionPlaying =
    Boolean(currentTrackId) && tracks.some((t) => t.id === currentTrackId);

  const handlePlayAll = useCallback(() => {
    if (tracks.length === 0) return;
    if (isCollectionPlaying) {
      togglePlayPause();
    } else {
      playTrack(tracks[0], tracks, resolvedCollection.title);
    }
  }, [isCollectionPlaying, playTrack, resolvedCollection.title, togglePlayPause, tracks]);

  const handleShufflePlay = useCallback(() => {
    if (tracks.length === 0) return;
    playShuffledList(tracks, resolvedCollection.title);
  }, [playShuffledList, resolvedCollection.title, tracks]);

  const handleChangeArtwork = useCallback(async () => {
    if (!customMatch) return;
    const uri = await pickPlaylistImage();
    if (uri) {
      updatePlaylistArtwork(customMatch.id, uri);
      showToast('Playlist picture updated');
    }
  }, [customMatch, showToast, updatePlaylistArtwork]);

  const handleDeletePlaylist = useCallback(() => {
    if (!customMatch) return;
    setDeleteConfirmVisible(true);
  }, [customMatch]);

  const handleOpenColorPicker = useCallback(() => {
    if (!customMatch) return;
    setDraftColor(customMatch.themeColor ?? CloudberryColors.primary);
    setColorModalVisible(true);
  }, [customMatch]);

  const handleApplyColor = useCallback(() => {
    if (!customMatch) return;
    updatePlaylistColor(customMatch.id, draftColor);
    setColorModalVisible(false);
    showToast('Playlist theme updated');
  }, [customMatch, draftColor, showToast, updatePlaylistColor]);

  const handleResetColor = useCallback(() => {
    if (!customMatch) return;
    updatePlaylistColor(customMatch.id, undefined);
    setColorModalVisible(false);
    showToast('Reset playlist to Cloudberry Blue');
  }, [customMatch, showToast, updatePlaylistColor]);

  const handleOpenRename = useCallback(() => {
    if (!customMatch) return;
    setDraftTitle(customMatch.title);
    setRenameModalVisible(true);
  }, [customMatch]);

  const handleSaveRename = useCallback(() => {
    if (!customMatch) return;
    const clean = draftTitle.trim();
    if (!clean) return;
    renamePlaylist(customMatch.id, clean);
    setRenameModalVisible(false);
    showToast(`Renamed to "${clean}"`);
  }, [customMatch, draftTitle, renamePlaylist, showToast]);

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
    Math.max(insets.bottom, 16) + (currentTrackId ? MINI_PLAYER_HEIGHT + 24 : 24);

  const listHeader = useMemo(
    () => (
      <View>
        {artworkSource ? (
          <View pointerEvents="none" style={styles.heroBgWrap}>
            <Image
              source={artworkSource}
              style={styles.heroBgImage}
              contentFit="cover"
              cachePolicy="memory-disk"
              blurRadius={12}
            />
            <LinearGradient
              colors={
                playlistTheme
                  ? ([
                      'rgba(255, 255, 255, 0.22)',
                      playlistTheme.heroFadeMid,
                      playlistTheme.heroFadeBottom,
                    ] as const)
                  : ([
                      'rgba(247, 251, 255, 0.25)',
                      'rgba(237, 247, 255, 0.72)',
                      CloudberryColors.background,
                    ] as const)
              }
              style={StyleSheet.absoluteFill}
            />
          </View>
        ) : null}

        <View style={[styles.hero, { paddingTop: Math.max(insets.top, 14) + 52 }]}>
          <Animated.View
            style={[
              styles.heroArtworkBox,
              playlistTheme
                ? { borderColor: playlistTheme.border, shadowColor: playlistTheme.accent }
                : null,
              heroArtStyle,
            ]}>
            {artworkSource ? (
              <Image
                source={artworkSource}
                style={styles.heroArtwork}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            ) : (
              <LinearGradient
                colors={playlistTheme ? playlistTheme.fallbackGradient : CloudberryGradients.likedTile}
                style={styles.heroArtworkFallback}>
                <SymbolView
                  name={
                    resolvedCollection.kind === 'liked'
                      ? { ios: 'heart.fill', android: 'favorite', web: 'favorite' }
                      : { ios: 'music.note.list', android: 'queue_music', web: 'queue_music' }
                  }
                  size={66}
                  tintColor={playlistTheme?.onAccent ?? '#FFFFFF'}
                />
              </LinearGradient>
            )}
          </Animated.View>

          <View style={styles.heroText}>
            {customMatch ? (
              <Pressable onPress={handleOpenRename} accessibilityLabel="Rename playlist">
                <Text style={styles.heroTitle}>{resolvedCollection.title}</Text>
              </Pressable>
            ) : (
              <Text style={styles.heroTitle}>{resolvedCollection.title}</Text>
            )}
            <Text style={styles.heroSub}>{resolvedCollection.subtitle}</Text>
          </View>

          {/* Controls Bar */}
          <View style={styles.controlsBar}>
            <View style={styles.leftActions}>
              {customMatch && (
                <>
                  <SpringPressable
                    onPress={handleOpenRename}
                    hoverScale={1.1}
                    style={[
                      styles.actionCircle,
                      playlistTheme ? { borderColor: playlistTheme.border } : null,
                    ]}
                    accessibilityLabel="Rename playlist">
                    <SymbolView
                      name={{ ios: 'pencil', android: 'edit', web: 'edit' }}
                      size={18}
                      tintColor={playlistTheme?.readableAccent ?? CloudberryColors.primaryBright}
                    />
                  </SpringPressable>

                  <SpringPressable
                    onPress={handleChangeArtwork}
                    hoverScale={1.1}
                    style={[
                      styles.actionCircle,
                      playlistTheme ? { borderColor: playlistTheme.border } : null,
                    ]}
                    accessibilityLabel="Change playlist picture">
                    <SymbolView
                      name={{ ios: 'photo.on.rectangle.angled', android: 'add_photo_alternate', web: 'add_photo_alternate' }}
                      size={18}
                      tintColor={playlistTheme?.readableAccent ?? CloudberryColors.primaryBright}
                    />
                  </SpringPressable>

                  <SpringPressable
                    onPress={handleOpenColorPicker}
                    hoverScale={1.1}
                    style={[
                      styles.actionCircle,
                      playlistTheme ? { borderColor: playlistTheme.border } : null,
                    ]}
                    accessibilityLabel="Change playlist theme color">
                    <SymbolView
                      name={{ ios: 'paintpalette.fill', android: 'palette', web: 'palette' }}
                      size={18}
                      tintColor={playlistTheme?.readableAccent ?? CloudberryColors.primaryBright}
                    />
                  </SpringPressable>

                  <SpringPressable
                    onPress={handleDeletePlaylist}
                    hoverScale={1.1}
                    style={[
                      styles.actionCircle,
                      playlistTheme ? { borderColor: playlistTheme.border } : null,
                    ]}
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
                  tintColor={
                    shuffle
                      ? (playlistTheme?.readableAccent ?? CloudberryColors.primaryBright)
                      : CloudberryColors.textSecondary
                  }
                />
              </SpringPressable>

              <SpringPressable
                onPress={handlePlayAll}
                disabled={tracks.length === 0}
                hoverScale={1.08}
                scaleTo={0.9}
                haptic
                style={[
                  styles.playFab,
                  playlistTheme
                    ? {
                        backgroundColor: playlistTheme.accent,
                        shadowColor: playlistTheme.accent,
                        borderWidth: 1,
                        borderColor: playlistTheme.border,
                      }
                    : null,
                  tracks.length === 0 && styles.disabled,
                ]}>
                <SymbolView
                  name={
                    isCollectionPlaying && isPlaying
                      ? { ios: 'pause.fill', android: 'pause', web: 'pause' }
                      : { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }
                  }
                  size={24}
                  tintColor={playlistTheme?.onAccent ?? '#FFFFFF'}
                />
              </SpringPressable>
            </View>
          </View>
        </View>
      </View>
    ),
    [
      artworkSource,
      customMatch,
      handleChangeArtwork,
      handleDeletePlaylist,
      handleOpenColorPicker,
      handleOpenRename,
      handlePlayAll,
      handleShufflePlay,
      heroArtStyle,
      insets.top,
      isCollectionPlaying,
      isPlaying,
      playlistTheme,
      resolvedCollection.kind,
      resolvedCollection.subtitle,
      resolvedCollection.title,
      shuffle,
      tracks.length,
    ],
  );

  const listEmpty = useMemo(
    () =>
      loading ? (
        <View style={styles.loadingBox}>
          <Image source={SNOOPY_CLOUD} style={styles.loadingSnoopy} contentFit="contain" />
          <ActivityIndicator
            size="large"
            color={playlistTheme?.readableAccent ?? CloudberryColors.primaryBright}
          />
          <Text style={styles.loadingText}>Loading songs...</Text>
        </View>
      ) : (
        <View
          style={[
            styles.emptyBox,
            playlistTheme ? { borderColor: playlistTheme.border } : null,
          ]}>
          <Image
            source={resolvedCollection.kind === 'liked' ? SNOOPY_HEART : SNOOPY_HEADPHONES}
            style={styles.emptySnoopy}
            contentFit="contain"
          />
          <Text style={styles.emptyTitle}>No songs here yet</Text>
          <Text style={styles.emptySub}>
            Heart songs or add tracks using the ... menu anywhere in Cloudberry.
          </Text>
        </View>
      ),
    [loading, playlistTheme, resolvedCollection.kind],
  );

  const handleTrackPress = useCallback(
    (track: Track) => {
      playTrack(track, tracks, resolvedCollection.title);
    },
    [playTrack, resolvedCollection.title, tracks],
  );

  const renderTrackItem = useCallback(
    ({ item, index }: { item: Track; index: number }) => (
      <View style={styles.trackRowWrap}>
        <View style={styles.trackRowFlex}>
          <TrackRow
            track={item}
            index={index}
            isCurrent={item.id === currentTrackId}
            isPlaying={isPlaying && item.id === currentTrackId}
            accentColor={playlistTheme?.readableAccent}
            activeBorderColor={playlistTheme?.border}
            onPressTrack={handleTrackPress}
          />
        </View>
        {customMatch && !customMatch.spotifyPlaylistId && (
          <Pressable
            onPress={() => removeTrackFromPlaylist(customMatch.id, item.id)}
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
    ),
    [
      currentTrackId,
      customMatch,
      handleTrackPress,
      isPlaying,
      playlistTheme,
      removeTrackFromPlaylist,
    ],
  );

  return (
    <Animated.View
      style={[
        styles.root,
        playlistTheme ? { backgroundColor: playlistTheme.backdropGradient[1] } : null,
        webEnterStyle,
      ]}>
      <BlueOmbreBackdrop
        variant="detail"
        customGradient={playlistTheme?.backdropGradient}
      />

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
          style={[
            styles.backBtn,
            playlistTheme ? { borderColor: playlistTheme.border } : null,
          ]}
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

      <AnimatedFlatList
        data={tracks}
        keyExtractor={(item: Track, idx: number) => `${item.id}-${idx}`}
        renderItem={renderTrackItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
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

      <AnimatedDialogModal
        visible={deleteConfirmVisible}
        onClose={() => setDeleteConfirmVisible(false)}>
        {(requestClose) => (
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Delete Playlist</Text>
            <Text style={styles.modalBody}>
              Are you sure you want to delete &ldquo;{customMatch?.title}&rdquo;?
            </Text>
            <View style={styles.modalBtns}>
              <SpringPressable onPress={requestClose} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Cancel</Text>
              </SpringPressable>
              <SpringPressable onPress={confirmDeletePlaylist} style={styles.deleteBtn}>
                <Text style={styles.deleteText}>Delete</Text>
              </SpringPressable>
            </View>
          </View>
        )}
      </AnimatedDialogModal>

      <AnimatedDialogModal
        visible={colorModalVisible}
        onClose={() => setColorModalVisible(false)}>
        {(requestClose) => (
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.keyboardModalWrap}>
            <View style={[styles.themeModalCard, { borderColor: draftTheme.border }]}>
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.themeModalScroll}>
                <View style={styles.themeModalHeader}>
                  <Text style={styles.modalTitle}>Playlist Theme</Text>
                  <Text style={styles.themeModalSub}>
                    Only changes this playlist&apos;s colors
                  </Text>
                </View>

                <LinearGradient
                  colors={draftTheme.backdropGradient}
                  locations={[0, 0.25, 0.55, 0.82, 1]}
                  style={[styles.themePreviewCard, { borderColor: draftTheme.border }]}>
                  {artworkSource ? (
                    <Image
                      source={artworkSource}
                      style={styles.themePreviewThumb}
                      contentFit="cover"
                    />
                  ) : (
                    <LinearGradient
                      colors={draftTheme.fallbackGradient}
                      style={styles.themePreviewThumbFallback}>
                      <SymbolView
                        name={{ ios: 'music.note.list', android: 'queue_music', web: 'queue_music' }}
                        size={20}
                        tintColor={draftTheme.onAccent}
                      />
                    </LinearGradient>
                  )}
                  <View style={styles.themePreviewMeta}>
                    <Text style={styles.themePreviewTitle} numberOfLines={1}>
                      {resolvedCollection.title}
                    </Text>
                    <Text
                      style={[
                        styles.themePreviewSub,
                        { color: draftTheme.readableAccent },
                      ]}
                      numberOfLines={1}>
                      Custom Playlist Theme
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.themePreviewPlay,
                      {
                        backgroundColor: draftTheme.accent,
                        borderColor: draftTheme.border,
                      },
                    ]}>
                    <SymbolView
                      name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
                      size={16}
                      tintColor={draftTheme.onAccent}
                    />
                  </View>
                </LinearGradient>

                <ColorPickerPanel value={draftColor} onChange={setDraftColor} />

                <View style={styles.themeModalFooter}>
                  <SpringPressable onPress={handleResetColor} style={styles.resetBtn}>
                    <Text style={styles.resetText}>Reset</Text>
                  </SpringPressable>
                  <View style={styles.modalBtns}>
                    <SpringPressable onPress={requestClose} style={styles.cancelBtn}>
                      <Text style={styles.cancelText}>Cancel</Text>
                    </SpringPressable>
                    <SpringPressable
                      onPress={handleApplyColor}
                      style={[styles.applyBtn, { backgroundColor: draftTheme.accent }]}>
                      <Text style={[styles.applyText, { color: draftTheme.onAccent }]}>
                        Apply
                      </Text>
                    </SpringPressable>
                  </View>
                </View>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        )}
      </AnimatedDialogModal>

      <AnimatedDialogModal
        visible={renameModalVisible}
        onClose={() => setRenameModalVisible(false)}>
        {(requestClose) => (
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.keyboardModalWrap}>
            <View
              style={[
                styles.modalCard,
                playlistTheme ? { borderColor: playlistTheme.border } : null,
              ]}>
              <Text style={styles.modalTitle}>Rename Playlist</Text>
              <TextInput
                value={draftTitle}
                onChangeText={setDraftTitle}
                placeholder="Playlist name"
                placeholderTextColor={CloudberryColors.textMuted}
                maxLength={80}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleSaveRename}
                style={[
                  styles.renameInput,
                  playlistTheme ? { borderColor: playlistTheme.border } : null,
                ]}
              />
              <View style={styles.modalBtns}>
                <SpringPressable onPress={requestClose} style={styles.cancelBtn}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </SpringPressable>
                <SpringPressable
                  onPress={handleSaveRename}
                  disabled={!draftTitle.trim()}
                  style={[
                    styles.applyBtn,
                    {
                      backgroundColor:
                        playlistTheme?.accent ?? CloudberryColors.primaryBright,
                    },
                    !draftTitle.trim() && styles.disabled,
                  ]}>
                  <Text
                    style={[
                      styles.applyText,
                      { color: playlistTheme?.onAccent ?? '#FFFFFF' },
                    ]}>
                    Save
                  </Text>
                </SpringPressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        )}
      </AnimatedDialogModal>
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
    paddingHorizontal: Spacing.two,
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
  loadingSnoopy: {
    width: 74,
    height: 52,
  },
  emptySnoopy: {
    width: 80,
    height: 80,
    marginBottom: 4,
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
  keyboardModalWrap: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
    alignSelf: 'center',
  },
  themeModalCard: {
    maxHeight: '90%',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    padding: Spacing.four,
  },
  themeModalScroll: {
    gap: Spacing.three,
  },
  themeModalHeader: {
    gap: 2,
  },
  themeModalSub: {
    color: CloudberryColors.textSecondary,
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    textAlign: 'center',
  },
  themePreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.two,
  },
  themePreviewThumb: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
  },
  themePreviewThumbFallback: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themePreviewMeta: {
    flex: 1,
    gap: 2,
  },
  themePreviewTitle: {
    fontFamily: FontFamily.extrabold,
    fontSize: 14,
    color: CloudberryColors.text,
  },
  themePreviewSub: {
    fontFamily: FontFamily.semibold,
    fontSize: 11.5,
  },
  themePreviewPlay: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeModalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  resetBtn: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 10,
  },
  resetText: {
    color: CloudberryColors.primaryBright,
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
  },
  applyBtn: {
    paddingHorizontal: Spacing.four,
    paddingVertical: 10,
    borderRadius: Radius.pill,
  },
  applyText: {
    fontFamily: FontFamily.extrabold,
    fontSize: 14,
  },
  renameInput: {
    height: 46,
    backgroundColor: CloudberryColors.surfaceHighlight,
    borderColor: CloudberryColors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    color: CloudberryColors.text,
    fontFamily: FontFamily.semibold,
    fontSize: 15,
  },
});
