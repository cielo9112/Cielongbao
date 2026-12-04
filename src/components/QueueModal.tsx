import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { memo, useCallback, useMemo } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedBottomSheet } from '@/components/AnimatedSheetModal';
import { EqualizerBars } from '@/components/EqualizerBars';
import { SpringPressable } from '@/components/SpringPressable';
import { CloudberryColors, FontFamily, Radius, Spacing } from '@/constants/theme';
import { usePlayerActions, usePlayerState, usePlayerUI } from '@/context/PlayerContext';
import type { Track } from '@/types/music';
import { resolveArtworkSource } from '@/utils/artworkSource';

const SNOOPY_SLEEP = require('@/assets/images/snoopy-sleep.png');

const QueueRow = memo(function QueueRow({
  track,
  realIndex,
  isFirst,
  isLast,
  onSelect,
  onMoveUp,
  onMoveDown,
  onRemove,
}: {
  track: Track;
  realIndex: number;
  isFirst: boolean;
  isLast: boolean;
  onSelect: (track: Track) => void;
  onMoveUp: (realIndex: number) => void;
  onMoveDown: (realIndex: number) => void;
  onRemove: (realIndex: number) => void;
}) {
  const artworkSource = resolveArtworkSource(track.artwork);
  return (
    <Pressable
      onPress={() => onSelect(track)}
      style={({ pressed }) => [
        styles.queueRow,
        pressed && styles.queueRowPressed,
        Platform.OS === 'web' && styles.webCursor,
      ]}>
      {artworkSource ? (
        <Image
          source={artworkSource}
          style={styles.thumb}
          contentFit="cover"
          cachePolicy="memory-disk"
          recyclingKey={track.id}
          transition={0}
        />
      ) : (
        <View style={[styles.thumbFallback, { backgroundColor: track.accentColor }]}>
          <SymbolView
            name={{ ios: 'music.note', android: 'music_note', web: 'music_note' }}
            size={16}
            tintColor="#FFFFFF"
          />
        </View>
      )}

      <View style={styles.meta}>
        <Text style={styles.trackTitle} numberOfLines={1}>
          {track.title}
        </Text>
        <Text style={styles.artist} numberOfLines={1}>
          {track.artist}
        </Text>
      </View>

      <View style={styles.rowBtns}>
        <Pressable
          onPress={() => onMoveUp(realIndex)}
          disabled={isFirst}
          hitSlop={6}
          style={isFirst && styles.disabled}>
          <SymbolView
            name={{ ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' }}
            size={16}
            tintColor={CloudberryColors.textSecondary}
          />
        </Pressable>
        <Pressable
          onPress={() => onMoveDown(realIndex)}
          disabled={isLast}
          hitSlop={6}
          style={isLast && styles.disabled}>
          <SymbolView
            name={{
              ios: 'arrow.down',
              android: 'arrow_downward',
              web: 'arrow_downward',
            }}
            size={16}
            tintColor={CloudberryColors.textSecondary}
          />
        </Pressable>
        <Pressable onPress={() => onRemove(realIndex)} hitSlop={6}>
          <SymbolView
            name={{ ios: 'trash', android: 'delete', web: 'delete' }}
            size={16}
            tintColor={CloudberryColors.danger}
          />
        </Pressable>
      </View>
    </Pressable>
  );
});

function QueueModalContent() {
  const { queue, currentIndex, currentTrack, isPlaying } = usePlayerState();
  const { closeQueue, playTrack, removeFromQueue, moveQueueItem, clearUpcomingQueue } =
    usePlayerActions();
  const insets = useSafeAreaInsets();

  const upcoming = useMemo(() => queue.slice(currentIndex + 1), [currentIndex, queue]);

  const handleSelectTrack = useCallback(
    (track: Track) => {
      playTrack(track, queue);
    },
    [playTrack, queue],
  );

  const handleMoveUp = useCallback(
    (realIndex: number) => {
      moveQueueItem(realIndex, realIndex - 1);
    },
    [moveQueueItem],
  );

  const handleMoveDown = useCallback(
    (realIndex: number) => {
      moveQueueItem(realIndex, realIndex + 1);
    },
    [moveQueueItem],
  );

  const currentArtworkSource = resolveArtworkSource(currentTrack?.artwork);

  const listHeader = useMemo(
    () => (
      <View style={styles.headerSections}>
        {currentTrack && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>NOW PLAYING</Text>
            <View style={styles.nowCard}>
              {currentArtworkSource ? (
                <Image
                  source={currentArtworkSource}
                  style={styles.thumb}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              ) : (
                <View
                  style={[
                    styles.thumbFallback,
                    { backgroundColor: currentTrack.accentColor },
                  ]}>
                  <SymbolView
                    name={{ ios: 'music.note', android: 'music_note', web: 'music_note' }}
                    size={18}
                    tintColor="#FFFFFF"
                  />
                </View>
              )}
              <View style={styles.meta}>
                <Text style={styles.nowTitle} numberOfLines={1}>
                  {currentTrack.title}
                </Text>
                <Text style={styles.artist} numberOfLines={1}>
                  {currentTrack.artist}
                </Text>
              </View>
              <EqualizerBars isPlaying={isPlaying} size={16} />
            </View>
          </View>
        )}

        <Text style={styles.sectionLabel}>NEXT UP ({upcoming.length})</Text>
      </View>
    ),
    [currentArtworkSource, currentTrack, isPlaying, upcoming.length],
  );

  const listEmpty = useMemo(
    () => (
      <View style={styles.emptyWrap}>
        <Image source={SNOOPY_SLEEP} style={styles.emptySnoopy} contentFit="contain" />
        <Text style={styles.emptyText}>
          No upcoming tracks in queue. Add songs from any playlist or search!
        </Text>
      </View>
    ),
    [],
  );

  const renderQueueItem = useCallback(
    ({ item, index }: { item: Track; index: number }) => (
      <QueueRow
        track={item}
        realIndex={currentIndex + 1 + index}
        isFirst={index === 0}
        isLast={index === upcoming.length - 1}
        onSelect={handleSelectTrack}
        onMoveUp={handleMoveUp}
        onMoveDown={handleMoveDown}
        onRemove={removeFromQueue}
      />
    ),
    [
      currentIndex,
      handleMoveDown,
      handleMoveUp,
      handleSelectTrack,
      removeFromQueue,
      upcoming.length,
    ],
  );

  return (
    <AnimatedBottomSheet onClose={closeQueue} maxHeight="78%">
      {(requestClose) => (
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 16) + 12 },
          ]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>Play Queue</Text>
            <View style={styles.headerActions}>
              {upcoming.length > 0 && (
                <SpringPressable onPress={clearUpcomingQueue} style={styles.clearBtn}>
                  <Text style={styles.clearBtnText}>Clear</Text>
                </SpringPressable>
              )}
              <SpringPressable onPress={requestClose} style={styles.closeBtn}>
                <SymbolView
                  name={{ ios: 'xmark', android: 'close', web: 'close' }}
                  size={18}
                  tintColor={CloudberryColors.text}
                />
              </SpringPressable>
            </View>
          </View>

          <FlatList
            data={upcoming}
            keyExtractor={(item, idx) => `${item.id}-${idx}`}
            renderItem={renderQueueItem}
            ListHeaderComponent={listHeader}
            ListEmptyComponent={listEmpty}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.list}
            initialNumToRender={12}
            maxToRenderPerBatch={10}
            windowSize={5}
            updateCellsBatchingPeriod={40}
            removeClippedSubviews={Platform.OS === 'android'}
          />
        </View>
      )}
    </AnimatedBottomSheet>
  );
}

export function QueueModal() {
  const { isQueueOpen } = usePlayerUI();
  if (!isQueueOpen) return null;
  return <QueueModalContent />;
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 34, 58, 0.38)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '78%',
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
    marginBottom: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.three,
  },
  title: {
    fontFamily: FontFamily.extrabold,
    color: CloudberryColors.text,
    fontSize: 20,
    letterSpacing: -0.3,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  clearBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  clearBtnText: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.textSecondary,
    fontSize: 12,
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
  list: {
    gap: Spacing.two,
    paddingBottom: Spacing.four,
  },
  headerSections: {
    gap: Spacing.three,
    paddingBottom: Spacing.one,
  },
  webCursor: {
    cursor: 'pointer' as never,
  },
  queueRowPressed: {
    opacity: 0.78,
  },
  section: {
    gap: Spacing.two,
  },
  sectionLabel: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.textMuted,
    fontSize: 11,
    letterSpacing: 1.1,
  },
  nowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(56, 152, 236, 0.35)',
    borderRadius: Radius.md,
    padding: Spacing.two,
  },
  queueRow: {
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
    width: 42,
    height: 42,
    borderRadius: Radius.sm,
  },
  thumbFallback: {
    width: 42,
    height: 42,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: {
    flex: 1,
    gap: 2,
  },
  nowTitle: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.primaryBright,
    fontSize: 14.5,
  },
  trackTitle: {
    fontFamily: FontFamily.semibold,
    color: CloudberryColors.text,
    fontSize: 14,
  },
  artist: {
    fontFamily: FontFamily.medium,
    color: CloudberryColors.textSecondary,
    fontSize: 12,
  },
  rowBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  disabled: {
    opacity: 0.25,
  },
  emptyWrap: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
  },
  emptySnoopy: {
    width: 78,
    height: 42,
  },
  emptyText: {
    fontFamily: FontFamily.regular,
    color: CloudberryColors.textSecondary,
    fontSize: 13.5,
    textAlign: 'center',
  },
});
