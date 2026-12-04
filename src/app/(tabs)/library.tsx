import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedDialogModal } from '@/components/AnimatedSheetModal';
import { BlueOmbreBackdrop } from '@/components/BlueOmbreBackdrop';
import { ColorPickerPanel } from '@/components/ColorPickerPanel';
import { SpringPressable } from '@/components/SpringPressable';
import {
  CloudberryColors,
  CloudberryGradients,
  FontFamily,
  MINI_PLAYER_HEIGHT,
  Radius,
  Spacing,
  TAB_BAR_HEIGHT,
} from '@/constants/theme';
import { useLibrary } from '@/context/LibraryContext';
import { usePlayerActions, usePlayerState } from '@/context/PlayerContext';
import { resolveArtworkSource } from '@/utils/artworkSource';
import { pickPlaylistImage } from '@/utils/pickPlaylistImage';
import { buildPlaylistTheme, CURATED_PLAYLIST_COLORS } from '@/utils/playlistTheme';

const SNOOPY_HEART = require('@/assets/images/snoopy-heart.png');
const SNOOPY_CLOUD = require('@/assets/images/snoopy-cloud.png');

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { currentTrackId } = usePlayerState();
  const { showToast } = usePlayerActions();
  const { likedTracks, customPlaylists, createPlaylist } = useLibrary();

  const [gridMode, setGridMode] = useState(false);
  const [createVisible, setCreateVisible] = useState(false);
  const [playlistTitle, setPlaylistTitle] = useState('');
  const [playlistColor, setPlaylistColor] = useState<string>(CURATED_PLAYLIST_COLORS[0]);
  const [playlistArtwork, setPlaylistArtwork] = useState<string | undefined>(undefined);

  const layoutAnim = useSharedValue(1);
  const prevGridModeRef = useRef(false);

  useEffect(() => {
    if (prevGridModeRef.current === gridMode) return;
    prevGridModeRef.current = gridMode;
    layoutAnim.set(0);
    layoutAnim.set(
      withTiming(1, { duration: 200, easing: Easing.out(Easing.cubic) }),
    );
  }, [gridMode, layoutAnim]);

  const layoutTransitionStyle = useAnimatedStyle(() => ({
    opacity: interpolate(layoutAnim.value, [0, 1], [0.6, 1]),
    transform: [{ scale: interpolate(layoutAnim.value, [0, 1], [0.97, 1]) }],
  }));

  const previewTheme = useMemo(() => buildPlaylistTheme(playlistColor), [playlistColor]);

  const cols = width >= 1024 ? 5 : width >= 768 ? 4 : width >= 520 ? 3 : 2;
  const cardWidth = Math.min(
    196,
    Math.max(140, Math.floor((width - Spacing.three * 2 - Spacing.three * (cols - 1)) / cols)),
  );

  const bottomPadding =
    TAB_BAR_HEIGHT + Math.max(insets.bottom, 8) + (currentTrackId ? MINI_PLAYER_HEIGHT + 24 : 24);

  const closeCreateModal = () => {
    setCreateVisible(false);
    setPlaylistTitle('');
    setPlaylistColor(CURATED_PLAYLIST_COLORS[0]);
    setPlaylistArtwork(undefined);
  };

  const handlePickImage = async () => {
    const uri = await pickPlaylistImage();
    if (uri) {
      setPlaylistArtwork(uri);
    }
  };

  const handleCreatePlaylist = () => {
    const clean = playlistTitle.trim();
    if (!clean) return;
    const created = createPlaylist(clean, playlistColor, undefined, playlistArtwork);
    setPlaylistTitle('');
    setPlaylistColor(CURATED_PLAYLIST_COLORS[0]);
    setPlaylistArtwork(undefined);
    setCreateVisible(false);
    showToast(`Created playlist "${created.title}"`);
    router.push({ pathname: '/collection/[id]', params: { id: created.id } });
  };

  return (
    <View style={styles.root}>
      <BlueOmbreBackdrop variant="library" />
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.title}>Your Library</Text>
          <View style={styles.headerActions}>
            <SpringPressable
              onPress={() => setGridMode((g) => !g)}
              hitSlop={8}
              hoverScale={1.1}
              style={styles.iconBtn}
              accessibilityLabel="Toggle Grid or List View">
              <SymbolView
                name={
                  gridMode
                    ? { ios: 'list.bullet', android: 'view_list', web: 'view_list' }
                    : { ios: 'square.grid.2x2', android: 'grid_view', web: 'grid_view' }
                }
                size={19}
                tintColor={CloudberryColors.text}
              />
            </SpringPressable>

            <SpringPressable
              onPress={() => setCreateVisible(true)}
              hitSlop={8}
              hoverScale={1.1}
              style={styles.iconBtn}
              accessibilityLabel="Create new playlist">
              <SymbolView
                name={{ ios: 'plus', android: 'add', web: 'add' }}
                size={22}
                tintColor={CloudberryColors.text}
              />
            </SpringPressable>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}>
          <Animated.View
            style={[gridMode ? styles.gridWrap : styles.listWrap, layoutTransitionStyle]}>
            {customPlaylists.map((playlist) => {
              const itemTheme = playlist.themeColor
                ? buildPlaylistTheme(playlist.themeColor)
                : null;
              const playlistArtSource = resolveArtworkSource(playlist.artwork);
              return (
                <View
                  key={playlist.id}
                  style={gridMode ? { width: cardWidth } : undefined}>
                  <SpringPressable
                    haptic
                    hoverScale={1.02}
                    hoverLift={-3}
                    containerStyle={gridMode ? { width: cardWidth } : undefined}
                    onPress={() =>
                      router.push({
                        pathname: '/collection/[id]',
                        params: { id: playlist.id },
                      })
                    }
                    style={[
                      gridMode ? styles.gridItem : styles.rowItem,
                      itemTheme ? { borderColor: itemTheme.border } : null,
                    ]}>
                    {playlistArtSource ? (
                      <Image
                        source={playlistArtSource}
                        style={gridMode ? styles.gridArt : styles.rowArt}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                      />
                    ) : (
                      <LinearGradient
                        colors={playlist.gradientColors}
                        style={gridMode ? styles.gridArt : styles.rowArt}>
                        <SymbolView
                          name={{
                            ios: 'music.note.list',
                            android: 'queue_music',
                            web: 'queue_music',
                          }}
                          size={gridMode ? 36 : 22}
                          tintColor={itemTheme?.onAccent ?? '#FFFFFF'}
                        />
                      </LinearGradient>
                    )}
                    <View style={gridMode ? styles.gridMeta : styles.rowMeta}>
                      <Text style={styles.itemTitle} numberOfLines={1}>
                        {playlist.title}
                      </Text>
                      <Text style={styles.itemSub} numberOfLines={1}>
                        Playlist • {playlist.tracks.length} song
                        {playlist.tracks.length === 1 ? '' : 's'}
                      </Text>
                    </View>
                  </SpringPressable>
                </View>
              );
            })}

            {likedTracks.length > 0 && (
              <View
                key="liked"
                style={gridMode ? { width: cardWidth } : undefined}>
                <SpringPressable
                  haptic
                  hoverScale={1.02}
                  hoverLift={-3}
                  containerStyle={gridMode ? { width: cardWidth } : undefined}
                  onPress={() =>
                    router.push({ pathname: '/collection/[id]', params: { id: 'liked' } })
                  }
                  style={gridMode ? styles.gridItem : styles.rowItem}>
                  <LinearGradient
                    colors={CloudberryGradients.likedTile}
                    style={gridMode ? styles.gridArt : styles.rowArt}>
                    <SymbolView
                      name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }}
                      size={gridMode ? 36 : 22}
                      tintColor="#FFFFFF"
                    />
                  </LinearGradient>
                  <View style={gridMode ? styles.gridMeta : styles.rowMeta}>
                    <Text style={styles.itemTitle} numberOfLines={1}>
                      Liked Songs
                    </Text>
                    <Text style={styles.itemSub} numberOfLines={1}>
                      {likedTracks.length} song{likedTracks.length === 1 ? '' : 's'}
                    </Text>
                  </View>
                </SpringPressable>
              </View>
            )}
          </Animated.View>

          <View style={styles.libraryFooter}>
            <Image source={SNOOPY_CLOUD} style={styles.libraryFooterImg} contentFit="contain" />
          </View>
        </ScrollView>

        <AnimatedDialogModal visible={createVisible} onClose={closeCreateModal}>
          {(requestClose) => (
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              style={styles.keyboardModalWrap}>
              <View style={[styles.modalCard, { borderColor: previewTheme.border }]}>
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.modalScrollContent}>
                  <View style={styles.modalHeaderRow}>
                    <Image source={SNOOPY_HEART} style={styles.modalSnoopyImg} contentFit="contain" />
                    <Text style={styles.modalTitle}>New Playlist</Text>
                  </View>

                  {playlistArtwork ? (
                    <View
                      style={[
                        styles.imagePreviewRow,
                        { backgroundColor: previewTheme.surfaceTint },
                      ]}>
                      <Image
                        source={{ uri: playlistArtwork }}
                        style={styles.imagePreview}
                        contentFit="cover"
                      />
                      <View style={styles.imagePreviewActions}>
                        <SpringPressable
                          onPress={handlePickImage}
                          style={[styles.photoPillBtn, { borderColor: previewTheme.border }]}>
                          <Text
                            style={[
                              styles.photoPillText,
                              { color: previewTheme.readableAccent },
                            ]}>
                            Change picture
                          </Text>
                        </SpringPressable>
                        <SpringPressable
                          onPress={() => setPlaylistArtwork(undefined)}
                          style={styles.photoRemoveBtn}>
                          <Text style={styles.photoRemoveText}>Remove</Text>
                        </SpringPressable>
                      </View>
                    </View>
                  ) : (
                    <SpringPressable
                      onPress={handlePickImage}
                      hoverScale={1.02}
                      style={[
                        styles.imagePickerBox,
                        {
                          backgroundColor: previewTheme.surfaceTint,
                          borderColor: previewTheme.border,
                        },
                      ]}>
                      <SymbolView
                        name={{ ios: 'photo.on.rectangle.angled', android: 'add_photo_alternate', web: 'add_photo_alternate' }}
                        size={26}
                        tintColor={previewTheme.readableAccent}
                      />
                      <View style={styles.imagePickerTextWrap}>
                        <Text style={styles.imagePickerTitle}>Add playlist picture</Text>
                        <Text style={styles.imagePickerSub}>Sets both cover and playlist background</Text>
                      </View>
                    </SpringPressable>
                  )}

                  <TextInput
                    value={playlistTitle}
                    onChangeText={setPlaylistTitle}
                    placeholder="e.g. Sunset Drive"
                    placeholderTextColor={CloudberryColors.textMuted}
                    style={[styles.modalInput, { borderColor: previewTheme.border }]}
                    autoFocus
                    returnKeyType="done"
                    onSubmitEditing={handleCreatePlaylist}
                  />

                  <ColorPickerPanel value={playlistColor} onChange={setPlaylistColor} />

                  <View style={styles.modalBtns}>
                    <SpringPressable onPress={requestClose} style={styles.cancelBtn}>
                      <Text style={styles.cancelText}>Cancel</Text>
                    </SpringPressable>
                    <SpringPressable
                      onPress={handleCreatePlaylist}
                      style={[
                        styles.createBtn,
                        { backgroundColor: previewTheme.accent },
                        !playlistTitle.trim() && styles.disabled,
                      ]}>
                      <Text style={[styles.createText, { color: previewTheme.onAccent }]}>
                        Create
                      </Text>
                    </SpringPressable>
                  </View>
                </ScrollView>
              </View>
            </KeyboardAvoidingView>
          )}
        </AnimatedDialogModal>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
  },
  title: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.extrabold,
    fontSize: 28,
    letterSpacing: -0.7,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: CloudberryColors.surfaceElevated,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  listWrap: {
    gap: Spacing.two,
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    backgroundColor: CloudberryColors.surfaceElevated,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    borderRadius: Radius.lg,
    padding: Spacing.two,
  },
  gridItem: {
    width: '100%',
    backgroundColor: CloudberryColors.surfaceElevated,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    borderRadius: Radius.lg,
    padding: Spacing.two,
    gap: Spacing.two,
    shadowColor: '#1C7ED6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  rowArt: {
    width: 60,
    height: 60,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridArt: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowMeta: {
    flex: 1,
    gap: 2,
  },
  gridMeta: {
    gap: 3,
    paddingHorizontal: 2,
    paddingBottom: 2,
  },
  itemTitle: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    letterSpacing: -0.2,
  },
  itemSub: {
    color: CloudberryColors.textSecondary,
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 34, 58, 0.38)',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  keyboardModalWrap: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
    alignSelf: 'center',
  },
  modalCard: {
    maxHeight: '88%',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    padding: Spacing.four,
  },
  modalScrollContent: {
    gap: Spacing.three,
  },
  modalTitle: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.extrabold,
    fontSize: 18,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  imagePickerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    backgroundColor: CloudberryColors.surfaceHighlight,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(56, 152, 236, 0.45)',
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  imagePickerTextWrap: {
    flex: 1,
    gap: 2,
  },
  imagePickerTitle: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.bold,
    fontSize: 14,
  },
  imagePickerSub: {
    color: CloudberryColors.textSecondary,
    fontFamily: FontFamily.medium,
    fontSize: 12,
  },
  imagePreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    backgroundColor: CloudberryColors.surfaceHighlight,
    borderRadius: Radius.md,
    padding: Spacing.two,
  },
  imagePreview: {
    width: 72,
    height: 72,
    borderRadius: Radius.sm,
  },
  imagePreviewActions: {
    flex: 1,
    gap: Spacing.two,
    alignItems: 'flex-start',
  },
  photoPillBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  photoPillText: {
    color: CloudberryColors.primaryBright,
    fontFamily: FontFamily.bold,
    fontSize: 12.5,
  },
  photoRemoveBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  photoRemoveText: {
    color: CloudberryColors.danger,
    fontFamily: FontFamily.semibold,
    fontSize: 12.5,
  },
  modalInput: {
    height: 46,
    backgroundColor: CloudberryColors.surfaceHighlight,
    borderColor: CloudberryColors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    color: CloudberryColors.text,
    fontFamily: FontFamily.medium,
    fontSize: 15,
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
  createBtn: {
    backgroundColor: CloudberryColors.primaryBright,
    paddingHorizontal: Spacing.four,
    paddingVertical: 10,
    borderRadius: Radius.pill,
  },
  disabled: {
    opacity: 0.45,
  },
  createText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.extrabold,
    fontSize: 14,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  modalSnoopyImg: {
    width: 34,
    height: 34,
  },
  libraryFooter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: Spacing.four,
    paddingBottom: Spacing.one,
  },
  libraryFooterImg: {
    width: 78,
    height: 54,
    opacity: 0.9,
  },
});
