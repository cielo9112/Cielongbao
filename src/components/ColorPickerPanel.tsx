import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { CloudberryColors, FontFamily, Radius, Spacing } from '@/constants/theme';
import {
  buildPlaylistTheme,
  CURATED_PLAYLIST_COLORS,
  DEFAULT_PLAYLIST_THEME_HEX,
  hexToHsl,
  hslToHex,
  normalizeHex,
} from '@/utils/playlistTheme';

type GradientSliderProps = {
  label: string;
  valueLabel: string;
  ratio: number;
  colors: readonly [string, string, ...string[]];
  thumbColor: string;
  onRatioChange: (ratio: number) => void;
};

const HUE_GRADIENT = [
  '#FF0000',
  '#FFFF00',
  '#00FF00',
  '#00FFFF',
  '#0000FF',
  '#FF00FF',
  '#FF0000',
] as const;

function clampRatio(val: number): number {
  return Math.min(1, Math.max(0, val));
}

const GradientSlider = memo(function GradientSlider({
  label,
  valueLabel,
  ratio,
  colors,
  thumbColor,
  onRatioChange,
}: GradientSliderProps) {
  const barWidthRef = useRef(0);
  const startXRef = useRef(0);
  const onChangeRef = useRef(onRatioChange);

  useEffect(() => {
    onChangeRef.current = onRatioChange;
  }, [onRatioChange]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          const width = barWidthRef.current;
          if (width <= 0) return;
          const x = evt.nativeEvent.locationX;
          startXRef.current = x;
          onChangeRef.current(clampRatio(x / width));
        },
        onPanResponderMove: (_evt, gestureState) => {
          const width = barWidthRef.current;
          if (width <= 0) return;
          const nextX = startXRef.current + gestureState.dx;
          onChangeRef.current(clampRatio(nextX / width));
        },
      }),
    [],
  );

  const clamped = clampRatio(ratio);

  return (
    <View style={styles.sliderBlock}>
      <View style={styles.sliderHeader}>
        <Text style={styles.sliderLabel}>{label}</Text>
        <Text style={styles.sliderValue}>{valueLabel}</Text>
      </View>
      <View
        style={[styles.sliderTouchArea, Platform.OS === 'web' && styles.webCursor]}
        onLayout={(e) => {
          barWidthRef.current = e.nativeEvent.layout.width;
        }}
        {...panResponder.panHandlers}>
        <View pointerEvents="none" style={styles.sliderTrackClip}>
          <LinearGradient
            colors={colors}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </View>
        <View
          pointerEvents="none"
          style={[
            styles.sliderThumb,
            {
              left: `${clamped * 100}%`,
              backgroundColor: thumbColor,
            },
          ]}
        />
      </View>
    </View>
  );
});

type ColorPickerPanelProps = {
  value: string;
  onChange: (hex: string) => void;
  compact?: boolean;
};

export const ColorPickerPanel = memo(function ColorPickerPanel({
  value,
  onChange,
  compact = false,
}: ColorPickerPanelProps) {
  const initialHex = normalizeHex(value) ?? DEFAULT_PLAYLIST_THEME_HEX;
  const [hsl, setHsl] = useState(() => hexToHsl(initialHex));
  const [hexText, setHexText] = useState(initialHex);
  const [customExpanded, setCustomExpanded] = useState(false);
  const lastEmittedRef = useRef(initialHex);

  useEffect(() => {
    const incoming = normalizeHex(value);
    if (!incoming || incoming === lastEmittedRef.current) return;
    lastEmittedRef.current = incoming;
    setHsl(hexToHsl(incoming));
    setHexText(incoming);
  }, [value]);

  const activeHex = normalizeHex(value) ?? hslToHex(hsl.h, hsl.s, hsl.l);
  const theme = useMemo(() => buildPlaylistTheme(activeHex), [activeHex]);
  const slidersVisible = !compact || customExpanded;

  const emitColor = (nextHex: string, nextHsl?: { h: number; s: number; l: number }) => {
    lastEmittedRef.current = nextHex;
    if (nextHsl) setHsl(nextHsl);
    setHexText(nextHex);
    onChange(nextHex);
  };

  const handleHslChange = (nextH: number, nextS: number, nextL: number) => {
    const nextHex = hslToHex(nextH, nextS, nextL);
    emitColor(nextHex, { h: nextH, s: nextS, l: nextL });
  };

  const handleSwatchPress = (swatch: string) => {
    const normalized = normalizeHex(swatch) ?? DEFAULT_PLAYLIST_THEME_HEX;
    emitColor(normalized, hexToHsl(normalized));
  };

  const handleHexChange = (raw: string) => {
    const cleaned = raw.replace(/[^#0-9a-fA-F]/g, '').toUpperCase();
    setHexText(cleaned);
    const withHash = cleaned.startsWith('#') ? cleaned : `#${cleaned}`;
    if (withHash.length === 7) {
      const valid = normalizeHex(withHash);
      if (valid) {
        lastEmittedRef.current = valid;
        setHsl(hexToHsl(valid));
        onChange(valid);
      }
    }
  };

  const handleHexCommit = () => {
    const valid = normalizeHex(hexText);
    if (valid) {
      emitColor(valid, hexToHsl(valid));
    } else {
      setHexText(activeHex);
    }
  };

  const satColors = useMemo(
    () => [hslToHex(hsl.h, 0, hsl.l), hslToHex(hsl.h, 100, hsl.l)] as const,
    [hsl.h, hsl.l],
  );
  const lightColors = useMemo(
    () => ['#000000', hslToHex(hsl.h, hsl.s, 50), '#FFFFFF'] as const,
    [hsl.h, hsl.s],
  );

  return (
    <View style={styles.container}>
      {compact ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.compactSwatchRow}>
          {CURATED_PLAYLIST_COLORS.map((color) => {
            const selected = activeHex === color;
            return (
              <Pressable
                key={color}
                onPress={() => handleSwatchPress(color)}
                accessibilityLabel={`Select color ${color}`}
                style={[
                  styles.compactSwatch,
                  { backgroundColor: color },
                  selected && styles.swatchActive,
                ]}>
                {selected && <View style={styles.swatchInnerRing} />}
              </Pressable>
            );
          })}
          <Pressable
            onPress={() => setCustomExpanded((prev) => !prev)}
            style={[
              styles.customTogglePill,
              customExpanded && { borderColor: theme.border, backgroundColor: theme.surfaceTint },
            ]}>
            <SymbolView
              name={{ ios: 'paintpalette.fill', android: 'palette', web: 'palette' }}
              size={14}
              tintColor={customExpanded ? theme.readableAccent : CloudberryColors.text}
            />
            <Text
              style={[
                styles.customToggleText,
                customExpanded && { color: theme.readableAccent },
              ]}>
              {customExpanded ? 'Hide' : 'Custom'}
            </Text>
          </Pressable>
        </ScrollView>
      ) : (
        <View style={styles.swatchGrid}>
          {CURATED_PLAYLIST_COLORS.map((color) => {
            const selected = activeHex === color;
            return (
              <Pressable
                key={color}
                onPress={() => handleSwatchPress(color)}
                accessibilityLabel={`Select color ${color}`}
                style={[
                  styles.swatch,
                  { backgroundColor: color },
                  selected && styles.swatchActive,
                  Platform.OS === 'web' && styles.webCursor,
                ]}>
                {selected && <View style={styles.swatchInnerRing} />}
              </Pressable>
            );
          })}
        </View>
      )}

      {slidersVisible && (
        <View style={styles.slidersCard}>
          <View style={styles.hexRow}>
            <View
              style={[
                styles.previewDot,
                { backgroundColor: activeHex, borderColor: theme.border },
              ]}
            />
            <View style={styles.hexMeta}>
              <Text style={styles.hexTitle}>Custom Color</Text>
              <Text style={styles.hexSub}>Any shade across the full spectrum</Text>
            </View>
            <TextInput
              value={hexText}
              onChangeText={handleHexChange}
              onBlur={handleHexCommit}
              onSubmitEditing={handleHexCommit}
              maxLength={7}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder="#3898EC"
              placeholderTextColor={CloudberryColors.textMuted}
              style={styles.hexInput}
              accessibilityLabel="Hex color code"
            />
          </View>

          <GradientSlider
            label="Hue"
            valueLabel={`${hsl.h}°`}
            ratio={hsl.h / 360}
            colors={HUE_GRADIENT}
            thumbColor={hslToHex(hsl.h, 100, 50)}
            onRatioChange={(r) => handleHslChange(Math.round(r * 360), hsl.s, hsl.l)}
          />

          <GradientSlider
            label="Saturation"
            valueLabel={`${hsl.s}%`}
            ratio={hsl.s / 100}
            colors={satColors}
            thumbColor={activeHex}
            onRatioChange={(r) => handleHslChange(hsl.h, Math.round(r * 100), hsl.l)}
          />

          <GradientSlider
            label="Brightness"
            valueLabel={`${hsl.l}%`}
            ratio={hsl.l / 100}
            colors={lightColors}
            thumbColor={activeHex}
            onRatioChange={(r) => handleHslChange(hsl.h, hsl.s, Math.round(r * 100))}
          />
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  webCursor: {
    cursor: 'pointer' as never,
  },
  container: {
    gap: Spacing.two,
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(17, 34, 58, 0.12)',
  },
  compactSwatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  compactSwatch: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(17, 34, 58, 0.12)',
  },
  swatchActive: {
    borderWidth: 2.5,
    borderColor: CloudberryColors.ink,
  },
  swatchInnerRing: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  customTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 26,
    borderRadius: Radius.pill,
    backgroundColor: CloudberryColors.surfaceHighlight,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
  },
  customToggleText: {
    fontFamily: FontFamily.bold,
    fontSize: 12,
    color: CloudberryColors.text,
  },
  slidersCard: {
    backgroundColor: '#F7FBFF',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    padding: Spacing.two,
    paddingHorizontal: 12,
    gap: 8,
  },
  hexRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 2,
  },
  previewDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
  },
  hexMeta: {
    flex: 1,
  },
  hexTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: CloudberryColors.text,
  },
  hexSub: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: CloudberryColors.textSecondary,
  },
  hexInput: {
    width: 86,
    height: 34,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    paddingHorizontal: 8,
    textAlign: 'center',
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: CloudberryColors.text,
  },
  sliderBlock: {
    gap: 2,
  },
  sliderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sliderLabel: {
    fontFamily: FontFamily.semibold,
    fontSize: 11.5,
    color: CloudberryColors.textSecondary,
  },
  sliderValue: {
    fontFamily: FontFamily.bold,
    fontSize: 11.5,
    color: CloudberryColors.text,
    fontVariant: ['tabular-nums'],
  },
  sliderTouchArea: {
    height: 28,
    justifyContent: 'center',
    position: 'relative',
    marginHorizontal: 10,
  },
  sliderTrackClip: {
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(17, 34, 58, 0.14)',
  },
  sliderThumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    marginLeft: -11,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    shadowColor: '#11223A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 4,
    elevation: 4,
  },
});
