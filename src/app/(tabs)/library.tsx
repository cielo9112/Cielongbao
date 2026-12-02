import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BlueOmbreBackdrop } from '@/components/BlueOmbreBackdrop';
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
import { usePlayer } from '@/context/PlayerContext';
import { pickPlaylistImage } from '@/utils/pickPlaylistImage';

const PLAYLIST_COLORS = ['#3898EC', '#60A5FA', '#1C7ED6', '#74C0FC', '#4DABF7', '#228BE6'];

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { currentTrack, showToast } = usePlayer();
  const { likedTracks, customPlaylists, createPlaylist } = useLibrary();

  const [gridMode, setGridMode] = useState(false);
  const [createVisible, setCreateVisible] = useState(false);
  const [playlistTitle, setPlaylistTitle] = useState('');
  const [playlistColor, setPlaylistColor] = useState(PLAYLIST_COLORS[0]);
  const [playlistArtwork, setPlaylistArtwork] = useState<string | undefined>(undefined);

  const cols = width >= 1024 ? 5 : width >= 768 ? 4 : width >= 520 ? 3 : 2;
  const cardWidth = Math.min(
    196,
    Math.max(140, Math.floor((width - Spacing.three * 2 - Spacing.three * (cols - 1)) / cols)),
  );

  const bottomPadding =
    TAB_BAR_HEIGHT + Math.max(insets.bottom, 8) + (currentTrack ? MINI_PLAYER_HEIGHT + 24 : 24);

  const closeCreateModal = () => {
    setCreateVisible(false);
    setPlaylistTitle('');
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
          <View style={gridMode ? styles.gridWrap : styles.listWrap}>
            {customPlaylists.map((playlist) => (
              <Animated.View
                key={`${playlist.id}-${gridMode ? 'grid' : 'list'}`}
                entering={FadeIn.duration(220)}
                layout={LinearTransition.springify().damping(18)}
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
                  style={gridMode ? styles.gridItem : styles.rowItem}>
                  {playlist.artwork ? (
                    <Image
                      source={{ uri: playlist.artwork }}
                      style={gridMode ? styles.gridArt : styles.rowArt}
                      contentFit="cover"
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
                        tintColor="#FFFFFF"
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
              </Animated.View>
            ))}

            {likedTracks.length > 0 && (
              <Animated.View
                key={`liked-${gridMode ? 'grid' : 'list'}`}
                entering={FadeIn.duration(220)}
                layout={LinearTransition.springify().damping(18)}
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
              </Animated.View>
            )}
          </View>
        </ScrollView>

        <Modal
          visible={createVisible}
          animationType="fade"
          transparent
          statusBarTranslucent
          navigationBarTranslucent
          onRequestClose={closeCreateModal}>
          <View style={styles.modalBackdrop}>
            <Pressable style={StyleSheet.absoluteFill} onPress={closeCreateModal} />
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              style={styles.keyboardModalWrap}>
              <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>New Playlist</Text>

              {playlistArtwork ? (
                <View style={styles.imagePreviewRow}>
                  <Image
                    source={{ uri: playlistArtwork }}
                    style={styles.imagePreview}
                    contentFit="cover"
                  />
                  <View style={styles.imagePreviewActions}>
                    <SpringPressable onPress={handlePickImage} style={styles.photoPillBtn}>
                      <Text style={styles.photoPillText}>Change picture</Text>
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
                  style={styles.imagePickerBox}>
                  <SymbolView
                    name={{ ios: 'photo.on.rectangle.angled', android: 'add_photo_alternate', web: 'add_photo_alternate' }}
                    size={26}
                    tintColor={CloudberryColors.primaryBright}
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
                placeholder="e.g. Blue Sky Mornings"
                placeholderTextColor={CloudberryColors.textMuted}
                style={styles.modalInput}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleCreatePlaylist}
              />
              <View style={styles.colorRow}>
                {PLAYLIST_COLORS.map((color) => (
                  <Pressable
                    key={color}
                    onPress={() => setPlaylistColor(color)}
                    style={[
                      styles.colorDot,
                      { backgroundColor: color },
                      playlistColor === color && styles.colorDotActive,
                    ]}
                  />
                ))}
              </View>
              <View style={styles.modalBtns}>
                <SpringPressable onPress={closeCreateModal} style={styles.cancelBtn}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </SpringPressable>
                <SpringPressable
                  onPress={handleCreatePlaylist}
                  style={[styles.createBtn, !playlistTitle.trim() && styles.disabled]}>
                  <Text style={styles.createText}>Create</Text>
                </SpringPressable>
              </View>
              </View>
            </KeyboardAvoidingView>
          </View>
        </Modal>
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
    alignSelf: 'center',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    padding: Spacing.four,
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
  colorRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  colorDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  colorDotActive: {
    borderWidth: 2.5,
    borderColor: CloudberryColors.ink,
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
});
