import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedBottomSheet } from '@/components/AnimatedSheetModal';
import { SpringPressable } from '@/components/SpringPressable';
import { CloudberryColors, FontFamily, Radius, Spacing } from '@/constants/theme';
import { useLikedTracks } from '@/context/LibraryContext';
import { usePlayerActions, usePlayerUI } from '@/context/PlayerContext';
import type { Track } from '@/types/music';
import { resolveArtworkSource } from '@/utils/artworkSource';

type OptionRow = {
  id: string;
  label: string;
  symbol: SymbolViewProps['name'];
  active?: boolean;
  onPress: () => void;
};

function TrackOptionsSheetContent({ trackMenuTrack }: { trackMenuTrack: Track }) {
  const {
    closeTrackMenu,
    playNextInQueue,
    addToQueue,
    openAddToPlaylist,
    closePlayer,
    showToast,
  } = usePlayerActions();
  const { isLiked, toggleLike } = useLikedTracks();
  const insets = useSafeAreaInsets();

  const liked = isLiked(trackMenuTrack.id);
  const artworkSource = resolveArtworkSource(trackMenuTrack.artwork);

  const options: OptionRow[] = [
    {
      id: 'like',
      label: liked ? 'Remove from Liked Songs' : 'Save to Liked Songs',
      symbol: liked
        ? { ios: 'heart.fill', android: 'favorite', web: 'favorite' }
        : { ios: 'heart', android: 'favorite_border', web: 'favorite_border' },
      active: liked,
      onPress: () => {
        toggleLike(trackMenuTrack);
        showToast(liked ? 'Removed from Liked Songs' : 'Saved to Liked Songs');
        closeTrackMenu();
      },
    },
    {
      id: 'playlist',
      label: 'Add to Playlist',
      symbol: { ios: 'text.badge.plus', android: 'playlist_add', web: 'playlist_add' },
      onPress: () => {
        const target = trackMenuTrack;
        closeTrackMenu();
        openAddToPlaylist(target);
      },
    },
    {
      id: 'play-next',
      label: 'Play Next',
      symbol: { ios: 'play.fill', android: 'playlist_play', web: 'playlist_play' },
      onPress: () => {
        playNextInQueue(trackMenuTrack);
        closeTrackMenu();
      },
    },
    {
      id: 'add-queue',
      label: 'Add to Queue',
      symbol: { ios: 'list.bullet', android: 'queue_music', web: 'queue_music' },
      onPress: () => {
        addToQueue(trackMenuTrack);
        closeTrackMenu();
      },
    },
    {
      id: 'artist',
      label: `Go to Artist (${trackMenuTrack.artist})`,
      symbol: { ios: 'person.fill', android: 'person', web: 'person' },
      onPress: () => {
        const artistName = trackMenuTrack.artist;
        closeTrackMenu();
        closePlayer();
        router.push({
          pathname: '/artist/[name]',
          params: { name: encodeURIComponent(artistName) },
        });
      },
    },
  ];

  if (trackMenuTrack.albumId) {
    options.push({
      id: 'album',
      label: `Go to Album (${trackMenuTrack.album})`,
      symbol: { ios: 'square.stack.fill', android: 'album', web: 'album' },
      onPress: () => {
        const albumId = trackMenuTrack.albumId;
        closeTrackMenu();
        closePlayer();
        if (albumId) {
          router.push({
            pathname: '/collection/[id]',
            params: { id: `album-${albumId}` },
          });
        }
      },
    });
  }

  return (
    <AnimatedBottomSheet onClose={closeTrackMenu}>
      {() => (
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 16) + 10 },
          ]}>
          <View style={styles.handle} />

          <View style={styles.trackHeader}>
            {artworkSource ? (
              <Image
                source={artworkSource}
                style={styles.artwork}
                contentFit="cover"
              />
            ) : (
              <View
                style={[
                  styles.artworkFallback,
                  { backgroundColor: trackMenuTrack.accentColor },
                ]}>
                <SymbolView
                  name={{ ios: 'music.note', android: 'music_note', web: 'music_note' }}
                  size={20}
                  tintColor="#FFFFFF"
                />
              </View>
            )}
            <View style={styles.meta}>
              <Text style={styles.title} numberOfLines={1}>
                {trackMenuTrack.title}
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {trackMenuTrack.artist} • {trackMenuTrack.album}
              </Text>
            </View>
          </View>

          <View style={styles.optionsList}>
            {options.map((opt) => (
              <SpringPressable
                key={opt.id}
                onPress={opt.onPress}
                hoverScale={1.01}
                hoverLift={-1}
                style={styles.optionRow}>
                <SymbolView
                  name={opt.symbol}
                  size={20}
                  tintColor={opt.active ? CloudberryColors.primaryBright : CloudberryColors.text}
                />
                <Text style={styles.optionText} numberOfLines={1}>
                  {opt.label}
                </Text>
              </SpringPressable>
            ))}
          </View>
        </View>
      )}
    </AnimatedBottomSheet>
  );
}

export function TrackOptionsSheet() {
  const { trackMenuTrack } = usePlayerUI();
  if (!trackMenuTrack) return null;
  return <TrackOptionsSheetContent trackMenuTrack={trackMenuTrack} />;
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 34, 58, 0.38)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#F5FAFF',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: 1,
    borderColor: CloudberryColors.border,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(116, 179, 236, 0.45)',
    alignSelf: 'center',
    marginBottom: Spacing.three,
  },
  trackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingBottom: Spacing.three,
    borderBottomWidth: 1,
    borderBottomColor: CloudberryColors.border,
    marginBottom: Spacing.two,
  },
  artwork: {
    width: 50,
    height: 50,
    borderRadius: Radius.sm,
  },
  artworkFallback: {
    width: 50,
    height: 50,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.text,
    fontSize: 16,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontFamily: FontFamily.medium,
    color: CloudberryColors.textSecondary,
    fontSize: 13,
  },
  optionsList: {
    gap: Spacing.half,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: 13,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    marginBottom: 4,
  },
  optionText: {
    fontFamily: FontFamily.semibold,
    flex: 1,
    color: CloudberryColors.text,
    fontSize: 15,
  },
});
