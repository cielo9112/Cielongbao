import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EqualizerBars } from '@/components/EqualizerBars';
import { SpringPressable } from '@/components/SpringPressable';
import { CloudberryColors, FontFamily, Radius, Spacing } from '@/constants/theme';
import { usePlayer } from '@/context/PlayerContext';

export function QueueModal() {
  const {
    isQueueOpen,
    closeQueue,
    queue,
    currentIndex,
    currentTrack,
    isPlaying,
    playTrack,
    removeFromQueue,
    moveQueueItem,
    clearUpcomingQueue,
  } = usePlayer();
  const insets = useSafeAreaInsets();

  if (!isQueueOpen) return null;

  const upcoming = queue.slice(currentIndex + 1);

  return (
    <Modal
      visible={isQueueOpen}
      animationType="slide"
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={closeQueue}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeQueue} />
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
              <SpringPressable onPress={closeQueue} style={styles.closeBtn}>
                <SymbolView
                  name={{ ios: 'xmark', android: 'close', web: 'close' }}
                  size={18}
                  tintColor={CloudberryColors.text}
                />
              </SpringPressable>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
            {currentTrack && (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>NOW PLAYING</Text>
                <View style={styles.nowCard}>
                  {currentTrack.artwork ? (
                    <Image
                      source={{ uri: currentTrack.artwork }}
                      style={styles.thumb}
                      contentFit="cover"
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

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>NEXT UP ({upcoming.length})</Text>

              {upcoming.length === 0 ? (
                <Text style={styles.emptyText}>
                  No upcoming tracks in queue. Add songs from any playlist or search!
                </Text>
              ) : (
                upcoming.map((track, offset) => {
                  const realIndex = currentIndex + 1 + offset;
                  return (
                    <SpringPressable
                      key={`${track.id}-${realIndex}`}
                      onPress={() => playTrack(track, queue)}
                      hoverScale={1.01}
                      hoverLift={-1}
                      style={styles.queueRow}>
                      {track.artwork ? (
                        <Image
                          source={{ uri: track.artwork }}
                          style={styles.thumb}
                          contentFit="cover"
                        />
                      ) : (
                        <View
                          style={[
                            styles.thumbFallback,
                            { backgroundColor: track.accentColor },
                          ]}>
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
                          onPress={() => moveQueueItem(realIndex, realIndex - 1)}
                          disabled={offset === 0}
                          hitSlop={6}
                          style={offset === 0 && styles.disabled}>
                          <SymbolView
                            name={{ ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' }}
                            size={16}
                            tintColor={CloudberryColors.textSecondary}
                          />
                        </Pressable>
                        <Pressable
                          onPress={() => moveQueueItem(realIndex, realIndex + 1)}
                          disabled={offset === upcoming.length - 1}
                          hitSlop={6}
                          style={offset === upcoming.length - 1 && styles.disabled}>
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
                        <Pressable onPress={() => removeFromQueue(realIndex)} hitSlop={6}>
                          <SymbolView
                            name={{ ios: 'trash', android: 'delete', web: 'delete' }}
                            size={16}
                            tintColor={CloudberryColors.danger}
                          />
                        </Pressable>
                      </View>
                    </SpringPressable>
                  );
                })
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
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
    gap: Spacing.four,
    paddingBottom: Spacing.four,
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
  emptyText: {
    fontFamily: FontFamily.regular,
    color: CloudberryColors.textSecondary,
    fontSize: 13.5,
    paddingVertical: Spacing.two,
  },
});
