import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedBottomSheet } from '@/components/AnimatedSheetModal';
import { ColorPickerPanel } from '@/components/ColorPickerPanel';
import { SpringPressable } from '@/components/SpringPressable';
import { CloudberryColors, FontFamily, Radius, Spacing } from '@/constants/theme';
import { useLibrary } from '@/context/LibraryContext';
import { usePlayerActions, usePlayerUI } from '@/context/PlayerContext';
import type { Track } from '@/types/music';
import { resolveArtworkSource } from '@/utils/artworkSource';
import { pickPlaylistImage } from '@/utils/pickPlaylistImage';
import { buildPlaylistTheme, CURATED_PLAYLIST_COLORS } from '@/utils/playlistTheme';

function AddToPlaylistModalContent({ addToPlaylistTrack }: { addToPlaylistTrack: Track }) {
  const { closeAddToPlaylist, showToast } = usePlayerActions();
  const {
    customPlaylists,
    createPlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
  } = useLibrary();
  const insets = useSafeAreaInsets();

  const [newName, setNewName] = useState('');
  const [selectedColor, setSelectedColor] = useState<string>(CURATED_PLAYLIST_COLORS[0]);
  const [newArtwork, setNewArtwork] = useState<string | undefined>(undefined);

  const previewTheme = useMemo(() => buildPlaylistTheme(selectedColor), [selectedColor]);

  const handleClose = () => {
    setSelectedColor(CURATED_PLAYLIST_COLORS[0]);
    setNewArtwork(undefined);
    closeAddToPlaylist();
  };

  const handlePickPhoto = async () => {
    const uri = await pickPlaylistImage();
    if (uri) setNewArtwork(uri);
  };

  const handleCreate = () => {
    const clean = newName.trim();
    if (!clean) return;
    createPlaylist(clean, selectedColor, addToPlaylistTrack, newArtwork);
    showToast(`Created "${clean}" & added track`);
    setNewName('');
    setSelectedColor(CURATED_PLAYLIST_COLORS[0]);
    setNewArtwork(undefined);
    closeAddToPlaylist();
  };

  return (
    <AnimatedBottomSheet onClose={handleClose} maxHeight="82%">
      {(requestClose) => (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardSheetWrap}>
          <View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}>
            <View style={styles.handle} />
            <View style={styles.header}>
              <Text style={styles.title}>Add to Playlist</Text>
              <SpringPressable onPress={requestClose} style={styles.closeBtn}>
                <SymbolView
                  name={{ ios: 'xmark', android: 'close', web: 'close' }}
                  size={18}
                  tintColor={CloudberryColors.text}
                />
              </SpringPressable>
            </View>

            <View style={styles.createBox}>
              <Text style={styles.sectionLabel}>NEW PLAYLIST</Text>
              <View style={styles.inputRow}>
                <SpringPressable
                  onPress={handlePickPhoto}
                  hoverScale={1.05}
                  style={styles.photoThumbBtn}
                  accessibilityLabel="Pick playlist cover picture">
                  {newArtwork ? (
                    <Image source={{ uri: newArtwork }} style={styles.photoThumbImg} contentFit="cover" />
                  ) : (
                    <SymbolView
                      name={{ ios: 'photo.on.rectangle.angled', android: 'add_photo_alternate', web: 'add_photo_alternate' }}
                      size={18}
                      tintColor={CloudberryColors.primaryBright}
                    />
                  )}
                </SpringPressable>
                <TextInput
                  value={newName}
                  onChangeText={setNewName}
                  placeholder="Playlist name..."
                  placeholderTextColor={CloudberryColors.textMuted}
                  style={styles.input}
                  returnKeyType="done"
                  onSubmitEditing={handleCreate}
                />
                <SpringPressable
                  onPress={handleCreate}
                  style={[
                    styles.createBtn,
                    { backgroundColor: previewTheme.accent },
                    !newName.trim() && styles.disabled,
                  ]}>
                  <Text style={[styles.createBtnText, { color: previewTheme.onAccent }]}>
                    Create
                  </Text>
                </SpringPressable>
              </View>
              <ColorPickerPanel value={selectedColor} onChange={setSelectedColor} compact />
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
              <Text style={styles.sectionLabel}>YOUR PLAYLISTS</Text>
              {customPlaylists.length === 0 ? (
                <Text style={styles.emptyText}>
                  You haven&apos;t created any playlists yet. Create one above!
                </Text>
              ) : (
                customPlaylists.map((playlist) => {
                  const alreadyIn = playlist.tracks.some((t) => t.id === addToPlaylistTrack.id);
                  const playlistArtSource = resolveArtworkSource(playlist.artwork);
                  return (
                    <SpringPressable
                      key={playlist.id}
                      onPress={() => {
                        if (alreadyIn) {
                          removeTrackFromPlaylist(playlist.id, addToPlaylistTrack.id);
                          showToast(`Removed from "${playlist.title}"`);
                        } else {
                          addTrackToPlaylist(playlist.id, addToPlaylistTrack);
                          showToast(`Added to "${playlist.title}"`);
                        }
                      }}
                      hoverScale={1.01}
                      hoverLift={-1}
                      style={styles.row}>
                      {playlistArtSource ? (
                        <Image
                          source={playlistArtSource}
                          style={styles.thumb}
                          contentFit="cover"
                        />
                      ) : (
                        <View
                          style={[
                            styles.thumbFallback,
                            { backgroundColor: playlist.gradientColors[0] },
                          ]}>
                          <SymbolView
                            name={{ ios: 'music.note.list', android: 'queue_music', web: 'queue_music' }}
                            size={18}
                            tintColor={
                              playlist.themeColor
                                ? buildPlaylistTheme(playlist.themeColor).onAccent
                                : '#FFFFFF'
                            }
                          />
                        </View>
                      )}

                      <View style={styles.meta}>
                        <Text style={styles.playlistTitle} numberOfLines={1}>
                          {playlist.title}
                        </Text>
                        <Text style={styles.playlistSub}>
                          {playlist.tracks.length} song{playlist.tracks.length === 1 ? '' : 's'}
                        </Text>
                      </View>

                      <SymbolView
                        name={
                          alreadyIn
                            ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
                            : { ios: 'plus', android: 'add', web: 'add' }
                        }
                        size={22}
                        tintColor={alreadyIn ? CloudberryColors.primaryBright : CloudberryColors.textSecondary}
                      />
                    </SpringPressable>
                  );
                })
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      )}
    </AnimatedBottomSheet>
  );
}

export function AddToPlaylistModal() {
  const { addToPlaylistTrack } = usePlayerUI();
  if (!addToPlaylistTrack) return null;
  return <AddToPlaylistModalContent addToPlaylistTrack={addToPlaylistTrack} />;
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 34, 58, 0.38)',
    justifyContent: 'flex-end',
  },
  keyboardSheetWrap: {
    width: '100%',
  },
  sheet: {
    maxHeight: '82%',
    backgroundColor: '#F5FAFF',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: 1,
    borderColor: CloudberryColors.border,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    gap: Spacing.three,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(116, 179, 236, 0.45)',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: FontFamily.extrabold,
    color: CloudberryColors.text,
    fontSize: 20,
    letterSpacing: -0.3,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  sectionLabel: {
    color: CloudberryColors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  photoThumbBtn: {
    width: 42,
    height: 42,
    borderRadius: Radius.sm,
    backgroundColor: CloudberryColors.surfaceHighlight,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoThumbImg: {
    width: '100%',
    height: '100%',
  },
  input: {
    flex: 1,
    height: 42,
    backgroundColor: CloudberryColors.surfaceHighlight,
    borderColor: CloudberryColors.border,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.two,
    color: CloudberryColors.text,
    fontSize: 14,
  },
  createBtn: {
    backgroundColor: CloudberryColors.primaryBright,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
    height: 42,
  },
  disabled: {
    opacity: 0.45,
  },
  createBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  list: {
    gap: Spacing.two,
    paddingBottom: Spacing.four,
  },
  emptyText: {
    color: CloudberryColors.textSecondary,
    fontSize: 13.5,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    borderRadius: Radius.md,
    padding: Spacing.two,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
  },
  thumbFallback: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: {
    flex: 1,
    gap: 2,
  },
  playlistTitle: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.text,
    fontSize: 15,
  },
  playlistSub: {
    fontFamily: FontFamily.medium,
    color: CloudberryColors.textSecondary,
    fontSize: 12,
  },
});
