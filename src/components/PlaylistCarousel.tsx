import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { type ComponentRef, memo, useCallback, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { SpringPressable } from '@/components/SpringPressable';
import { CloudberryColors, FontFamily, Radius, Spacing } from '@/constants/theme';
import type { Collection } from '@/types/music';
import { resolveArtworkSource } from '@/utils/artworkSource';
import { buildPlaylistTheme } from '@/utils/playlistTheme';

type PlaylistCarouselProps = {
  title: string;
  playlists: Collection[];
  cardWidth?: number;
  showHoverPlay?: boolean;
};

export const PlaylistCarousel = memo(function PlaylistCarousel({
  title,
  playlists,
  cardWidth,
  showHoverPlay = false,
}: PlaylistCarouselProps) {
  const { width: windowWidth } = useWindowDimensions();
  const resolvedCardWidth = cardWidth ?? (windowWidth < 520 ? 154 : 168);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollXRef = useRef(0);
  const viewportWidthRef = useRef(0);
  const contentWidthRef = useRef(0);

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(playlists.length > 2);

  const syncArrows = useCallback(() => {
    const maxScroll = Math.max(0, contentWidthRef.current - viewportWidthRef.current);
    setCanScrollLeft(scrollXRef.current > 6);
    setCanScrollRight(maxScroll > 6 && scrollXRef.current < maxScroll - 6);
  }, []);

  const handleStep = useCallback(
    (direction: -1 | 1) => {
      const maxScroll = Math.max(0, contentWidthRef.current - viewportWidthRef.current);
      if (maxScroll <= 0) return;
      const step = Math.max(
        resolvedCardWidth + 12,
        Math.floor(viewportWidthRef.current * 0.78),
      );
      const nextX = Math.max(0, Math.min(maxScroll, scrollXRef.current + direction * step));
      scrollRef.current?.scrollTo({ x: nextX, animated: true });
      scrollXRef.current = nextX;
      syncArrows();
    },
    [resolvedCardWidth, syncArrows],
  );

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <View style={styles.arrowGroup}>
          <Pressable
            onPress={() => handleStep(-1)}
            disabled={!canScrollLeft}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Scroll ${title} left`}
            style={({ pressed }) => [
              styles.headerArrowBtn,
              !canScrollLeft && styles.arrowDisabled,
              pressed && canScrollLeft && styles.arrowPressed,
              Platform.OS === 'web' && canScrollLeft && styles.webCursor,
            ]}>
            <SymbolView
              name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
              size={16}
              tintColor={CloudberryColors.text}
            />
          </Pressable>

          <Pressable
            onPress={() => handleStep(1)}
            disabled={!canScrollRight}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Scroll ${title} right`}
            style={({ pressed }) => [
              styles.headerArrowBtn,
              !canScrollRight && styles.arrowDisabled,
              pressed && canScrollRight && styles.arrowPressed,
              Platform.OS === 'web' && canScrollRight && styles.webCursor,
            ]}>
            <SymbolView
              name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
              size={16}
              tintColor={CloudberryColors.primaryBright}
            />
          </Pressable>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        scrollEventThrottle={1}
        onLayout={(e) => {
          viewportWidthRef.current = e.nativeEvent.layout.width;
          syncArrows();
        }}
        onContentSizeChange={(w) => {
          contentWidthRef.current = w;
          syncArrows();
        }}
        onScroll={(e) => {
          scrollXRef.current = e.nativeEvent.contentOffset.x;
          syncArrows();
        }}
        contentContainerStyle={styles.rowContent}>
        {playlists.map((playlist) => {
          const theme = playlist.themeColor
            ? buildPlaylistTheme(playlist.themeColor)
            : null;
          const artSource = resolveArtworkSource(playlist.artwork);

          return (
            <SpringPressable
              key={playlist.id}
              haptic
              hoverScale={1.03}
              hoverLift={-4}
              containerStyle={{ width: resolvedCardWidth }}
              onPress={() =>
                router.push({
                  pathname: '/collection/[id]',
                  params: { id: playlist.id },
                })
              }
              hoverOverlay={
                showHoverPlay ? (
                  <View style={styles.cardHoverOverlay}>
                    <View
                      style={[
                        styles.hoverPlayCircle,
                        theme ? { backgroundColor: theme.accent } : null,
                      ]}>
                      <SymbolView
                        name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
                        size={18}
                        tintColor={theme?.onAccent ?? '#FFFFFF'}
                      />
                    </View>
                  </View>
                ) : undefined
              }
              style={[styles.card, theme ? { borderColor: theme.border } : null]}>
              {artSource ? (
                <Image
                  source={artSource}
                  style={styles.art}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              ) : (
                <LinearGradient colors={playlist.gradientColors} style={styles.artFallback}>
                  <SymbolView
                    name={{ ios: 'music.note.list', android: 'queue_music', web: 'queue_music' }}
                    size={30}
                    tintColor={theme?.onAccent ?? '#FFFFFF'}
                  />
                </LinearGradient>
              )}
              <Text style={styles.cardTitle} numberOfLines={1}>
                {playlist.title}
              </Text>
              <Text style={styles.cardSub} numberOfLines={1}>
                {playlist.tracks.length} songs
              </Text>
            </SpringPressable>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  webCursor: {
    cursor: 'pointer' as never,
  },
  section: {
    gap: Spacing.two,
  },
  headerRow: {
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
  arrowGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerArrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: CloudberryColors.surfaceElevated,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowDisabled: {
    opacity: 0.35,
  },
  arrowPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.92 }],
  },
  rowContent: {
    gap: 12,
    paddingVertical: 4,
    paddingRight: 12,
  },
  card: {
    width: '100%',
    backgroundColor: CloudberryColors.surfaceElevated,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    padding: Spacing.two,
    gap: 8,
    shadowColor: '#1C7ED6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.09,
    shadowRadius: 12,
    elevation: 4,
    overflow: 'hidden',
  },
  art: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: Radius.md,
  },
  artFallback: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHoverOverlay: {
    flex: 1,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    padding: Spacing.two,
  },
  hoverPlayCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: CloudberryColors.primaryBright,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#11223A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  cardTitle: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    letterSpacing: -0.2,
  },
  cardSub: {
    color: CloudberryColors.textSecondary,
    fontFamily: FontFamily.semibold,
    fontSize: 12,
  },
});
