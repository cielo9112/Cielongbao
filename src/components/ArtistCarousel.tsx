import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { type ComponentRef, memo, useCallback, useRef, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { SpringPressable } from '@/components/SpringPressable';
import { CloudberryColors, FontFamily, Spacing } from '@/constants/theme';
import type { DownloadedArtistItem } from '@/data/downloadedArtists';
import { resolveArtworkSource } from '@/utils/artworkSource';

const CARD_GAP = 14;

type ArtistCircleCardProps = {
  artist: DownloadedArtistItem;
  cardWidth: number;
  avatarSize: number;
  onSelect: (artistName: string) => void;
};

const ArtistCircleCard = memo(function ArtistCircleCard({
  artist,
  cardWidth,
  avatarSize,
  onSelect,
}: ArtistCircleCardProps) {
  const imageUri = artist.artwork || artist.fallbackArtwork;
  const artSource = resolveArtworkSource(imageUri);
  const radius = avatarSize / 2;

  return (
    <SpringPressable
      haptic
      hoverScale={1.04}
      hoverLift={-3}
      containerStyle={{ width: cardWidth }}
      onPress={() => onSelect(artist.name)}
      accessibilityLabel={`${artist.name}, Artist`}
      style={styles.card}>
      <View
        style={[
          styles.avatarShadowWrap,
          { width: avatarSize, height: avatarSize, borderRadius: radius },
        ]}>
        <View
          style={[
            styles.avatarClip,
            { width: avatarSize, height: avatarSize, borderRadius: radius },
          ]}>
          {artSource ? (
            <Image
              source={artSource}
              style={styles.avatarImg}
              contentFit="cover"
              cachePolicy="memory-disk"
              recyclingKey={artist.id}
              transition={0}
            />
          ) : (
            <View style={styles.avatarFallback}>
              <SymbolView
                name={{ ios: 'person.fill', android: 'person', web: 'person' }}
                size={34}
                tintColor={CloudberryColors.primaryBright}
              />
            </View>
          )}
        </View>
      </View>

      <Text style={styles.artistName} numberOfLines={1}>
        {artist.name}
      </Text>
      <Text style={styles.artistSub} numberOfLines={1}>
        Artist
      </Text>
    </SpringPressable>
  );
});

type ArtistCarouselProps = {
  title: string;
  artists: DownloadedArtistItem[];
  onArtistPress?: (artistName: string) => void;
};

export const ArtistCarousel = memo(function ArtistCarousel({
  title,
  artists,
  onArtistPress,
}: ArtistCarouselProps) {
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = windowWidth < 520 ? 112 : 124;
  const avatarSize = cardWidth - 8;
  const itemStride = cardWidth + CARD_GAP;

  const listRef = useRef<ComponentRef<typeof FlatList<DownloadedArtistItem>>>(null);
  const scrollXRef = useRef(0);
  const viewportWidthRef = useRef(0);
  const contentWidthRef = useRef(0);

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(artists.length > 3);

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
        itemStride,
        Math.floor(viewportWidthRef.current * 0.78),
      );
      const nextX = Math.max(0, Math.min(maxScroll, scrollXRef.current + direction * step));
      listRef.current?.scrollToOffset({ offset: nextX, animated: true });
      scrollXRef.current = nextX;
      syncArrows();
    },
    [itemStride, syncArrows],
  );

  const handleSelectArtist = useCallback(
    (artistName: string) => {
      if (onArtistPress) {
        onArtistPress(artistName);
        return;
      }
      router.push({
        pathname: '/artist/[name]',
        params: { name: encodeURIComponent(artistName), downloadedOnly: '1' },
      });
    },
    [onArtistPress],
  );

  const getItemLayout = useCallback(
    (_data: ArrayLike<DownloadedArtistItem> | null | undefined, index: number) => ({
      length: itemStride,
      offset: itemStride * index,
      index,
    }),
    [itemStride],
  );

  const renderArtistItem = useCallback(
    ({ item }: { item: DownloadedArtistItem }) => (
      <View style={{ marginRight: CARD_GAP }}>
        <ArtistCircleCard
          artist={item}
          cardWidth={cardWidth}
          avatarSize={avatarSize}
          onSelect={handleSelectArtist}
        />
      </View>
    ),
    [avatarSize, cardWidth, handleSelectArtist],
  );

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {(canScrollLeft || canScrollRight) && (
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
        )}
      </View>

      <FlatList
        ref={listRef}
        data={artists}
        keyExtractor={(item) => item.id}
        renderItem={renderArtistItem}
        getItemLayout={getItemLayout}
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
        contentContainerStyle={styles.rowContent}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
      />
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
    paddingVertical: 6,
    paddingLeft: 2,
    paddingRight: 2,
  },
  card: {
    width: '100%',
    alignItems: 'center',
    gap: 6,
  },
  avatarShadowWrap: {
    backgroundColor: CloudberryColors.surfaceElevated,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.94)',
    shadowColor: '#1C7ED6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 4,
  },
  avatarClip: {
    overflow: 'hidden',
    backgroundColor: CloudberryColors.surfaceHighlight,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  artistName: {
    color: CloudberryColors.text,
    fontFamily: FontFamily.bold,
    fontSize: 13.5,
    letterSpacing: -0.2,
    textAlign: 'center',
    paddingHorizontal: 2,
  },
  artistSub: {
    color: CloudberryColors.textSecondary,
    fontFamily: FontFamily.semibold,
    fontSize: 11.5,
    textAlign: 'center',
    marginTop: -2,
  },
});
