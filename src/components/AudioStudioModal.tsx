import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SpringPressable } from '@/components/SpringPressable';
import {
  CloudberryColors,
  EQ_BAND_LABELS,
  EQ_PRESETS,
  FontFamily,
  formatTime,
  Radius,
  Spacing,
} from '@/constants/theme';
import { usePlayer } from '@/context/PlayerContext';
import type { PlaybackSpeed } from '@/types/music';

const SPEED_OPTIONS: PlaybackSpeed[] = [0.75, 0.85, 1, 1.15, 1.25, 1.5];
const SLEEP_MINUTES = [5, 15, 30, 60];

export function AudioStudioModal() {
  const {
    isStudioOpen,
    closeStudio,
    playbackRate,
    setPlaybackRate,
    abLoop,
    setLoopPointA,
    setLoopPointB,
    clearAbLoop,
    sleepTimerEndsAt,
    sleepAtEndOfTrack,
    setSleepTimer,
    eqPreset,
    eqBands,
    setEqPreset,
    setEqBand,
    spotifyConnected,
    spotifyClientId,
    connectSpotify,
    disconnectSpotify,
  } = usePlayer();
  const insets = useSafeAreaInsets();
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [showSpotifySetup, setShowSpotifySetup] = useState(false);
  const [clientIdInput, setClientIdInput] = useState(spotifyClientId);

  useEffect(() => {
    if (!isStudioOpen || sleepTimerEndsAt === null) return;
    const tick = () => {
      setRemainingSeconds(Math.max(0, Math.ceil((sleepTimerEndsAt - Date.now()) / 1000)));
    };
    const initTimer = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(timer);
    };
  }, [isStudioOpen, sleepTimerEndsAt]);

  if (!isStudioOpen) return null;

  return (
    <Modal
      visible={isStudioOpen}
      animationType="slide"
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={closeStudio}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeStudio} />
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
            <View style={styles.titleRow}>
              <SymbolView
                name={{ ios: 'slider.horizontal.3', android: 'tune', web: 'tune' }}
                size={20}
                tintColor={CloudberryColors.primaryBright}
              />
              <Text style={styles.title}>Audio Studio</Text>
            </View>
            <SpringPressable onPress={closeStudio} style={styles.closeBtn}>
              <SymbolView
                name={{ ios: 'xmark', android: 'close', web: 'close' }}
                size={18}
                tintColor={CloudberryColors.text}
              />
            </SpringPressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            {/* Playback Speed */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Playback Speed</Text>
                <Text style={styles.cardValue}>{playbackRate}x</Text>
              </View>
              <View style={styles.chipRow}>
                {SPEED_OPTIONS.map((rate) => {
                  const active = playbackRate === rate;
                  return (
                    <SpringPressable
                      key={rate}
                      onPress={() => setPlaybackRate(rate)}
                      style={[styles.chip, active && styles.chipActive]}>
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {rate}x
                      </Text>
                    </SpringPressable>
                  );
                })}
              </View>
            </View>

            {/* A-B Chorus Looper */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>A-B Chorus Looper</Text>
                {(abLoop.a !== null || abLoop.b !== null) && (
                  <Pressable onPress={clearAbLoop}>
                    <Text style={styles.clearLink}>Clear</Text>
                  </Pressable>
                )}
              </View>
              <Text style={styles.cardSubtitle}>
                Mark start (A) and end (B) timestamps while listening to repeat a favorite section.
              </Text>
              <View style={styles.abRow}>
                <SpringPressable
                  onPress={setLoopPointA}
                  containerStyle={styles.flexOne}
                  style={[styles.abBtn, abLoop.a !== null && styles.abBtnSet]}>
                  <Text style={styles.abBtnLabel}>
                    {abLoop.a !== null ? `A: ${formatTime(abLoop.a)}` : 'Set Point A'}
                  </Text>
                </SpringPressable>
                <SpringPressable
                  onPress={setLoopPointB}
                  containerStyle={styles.flexOne}
                  style={[styles.abBtn, abLoop.b !== null && styles.abBtnSet]}>
                  <Text style={styles.abBtnLabel}>
                    {abLoop.b !== null ? `B: ${formatTime(abLoop.b)}` : 'Set Point B'}
                  </Text>
                </SpringPressable>
              </View>
            </View>

            {/* Sleep Timer */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Sleep Timer</Text>
                {sleepTimerEndsAt !== null ? (
                  <Text style={styles.cardValue}>{formatTime(remainingSeconds)}</Text>
                ) : sleepAtEndOfTrack ? (
                  <Text style={styles.cardValue}>End of Track</Text>
                ) : (
                  <Text style={styles.cardMuted}>Off</Text>
                )}
              </View>
              <View style={styles.chipRow}>
                {SLEEP_MINUTES.map((mins) => (
                  <SpringPressable
                    key={mins}
                    onPress={() => setSleepTimer(mins)}
                    style={styles.chip}>
                    <Text style={styles.chipText}>{mins}m</Text>
                  </SpringPressable>
                ))}
                <SpringPressable
                  onPress={() => setSleepTimer('endOfTrack')}
                  style={[styles.chip, sleepAtEndOfTrack && styles.chipActive]}>
                  <Text style={[styles.chipText, sleepAtEndOfTrack && styles.chipTextActive]}>
                    End of Track
                  </Text>
                </SpringPressable>
                {(sleepTimerEndsAt !== null || sleepAtEndOfTrack) && (
                  <SpringPressable onPress={() => setSleepTimer(null)} style={styles.chipDanger}>
                    <Text style={styles.chipDangerText}>Cancel</Text>
                  </SpringPressable>
                )}
              </View>
            </View>

            {/* 5-Band EQ Profile */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>5-Band Equalizer Profile</Text>
                <Text style={styles.cardMuted}>Visual Curve</Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.eqPresetRow}>
                {EQ_PRESETS.map((preset) => {
                  const active = eqPreset === preset.id;
                  return (
                    <SpringPressable
                      key={preset.id}
                      onPress={() => setEqPreset(preset.id)}
                      style={[styles.chip, active && styles.chipActive]}>
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {preset.label}
                      </Text>
                    </SpringPressable>
                  );
                })}
              </ScrollView>

              <View style={styles.bandsRow}>
                {eqBands.map((db, idx) => {
                  const fillPct = ((db + 8) / 16) * 100;
                  return (
                    <View key={EQ_BAND_LABELS[idx]} style={styles.bandCol}>
                      <SpringPressable
                        onPress={() => setEqBand(idx, db + 2)}
                        style={styles.bandStepBtn}>
                        <Text style={styles.bandStepText}>+</Text>
                      </SpringPressable>
                      <View style={styles.bandMeterTrack}>
                        <View
                          style={[
                            styles.bandMeterFill,
                            { height: `${Math.round(fillPct)}%` },
                          ]}
                        />
                      </View>
                      <SpringPressable
                        onPress={() => setEqBand(idx, db - 2)}
                        style={styles.bandStepBtn}>
                        <Text style={styles.bandStepText}>-</Text>
                      </SpringPressable>
                      <Text style={styles.bandDb}>
                        {db > 0 ? `+${db}` : db}dB
                      </Text>
                      <Text style={styles.bandFreq}>{EQ_BAND_LABELS[idx]}</Text>
                    </View>
                  );
                })}
              </View>

              <Text style={styles.dspNote}>
                EQ curve drives Cloudberry&apos;s live visualizer & preset profile. Speed, A-B Loop, and Sleep Timer apply directly to audio playback.
              </Text>
            </View>

            {/* Full Song Playback via Spotify Web Playback SDK */}
            {Platform.OS === 'web' && (
              <View style={styles.card}>
                <Pressable
                  onPress={() => setShowSpotifySetup((v) => !v)}
                  style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>Full Song Playback (Spotify Premium)</Text>
                  <Text style={styles.cardValue}>
                    {spotifyConnected ? 'Connected' : showSpotifySetup ? 'Hide' : 'Setup'}
                  </Text>
                </Pressable>

                {spotifyConnected ? (
                  <View style={styles.spotifyConnectedRow}>
                    <Text style={styles.cardSubtitle}>
                      Full-length songs play directly inside Cloudberry using your Spotify Premium session.
                    </Text>
                    <SpringPressable onPress={disconnectSpotify} style={styles.chipDanger}>
                      <Text style={styles.chipDangerText}>Disconnect</Text>
                    </SpringPressable>
                  </View>
                ) : showSpotifySetup ? (
                  <View style={styles.spotifySetupBox}>
                    <Text style={styles.cardSubtitle}>
                      Enter your Spotify App Client ID (with {typeof window !== 'undefined' ? `${window.location.origin}/` : 'this URL'} as Redirect URI) to stream full-length Spotify tracks inside Cloudberry&apos;s UI. Or use &ldquo;Attach Full Audio File&rdquo; in any track&apos;s menu.
                    </Text>
                    <TextInput
                      value={clientIdInput}
                      onChangeText={setClientIdInput}
                      placeholder="Spotify Client ID"
                      placeholderTextColor={CloudberryColors.textMuted}
                      style={styles.input}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <SpringPressable
                      onPress={() => connectSpotify(clientIdInput)}
                      disabled={!clientIdInput.trim()}
                      style={[styles.connectBtn, !clientIdInput.trim() && styles.disabled]}>
                      <Text style={styles.connectBtnText}>Connect Spotify Premium</Text>
                    </SpringPressable>
                  </View>
                ) : null}
              </View>
            )}
          </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 34, 58, 0.38)',
    justifyContent: 'flex-end',
  },
  keyboardSheetWrap: {
    width: '100%',
  },
  sheet: {
    maxHeight: '85%',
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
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
  content: {
    gap: Spacing.three,
    paddingBottom: Spacing.four,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: CloudberryColors.border,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.text,
    fontSize: 15,
    letterSpacing: -0.2,
  },
  cardValue: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.primaryBright,
    fontSize: 13.5,
  },
  cardMuted: {
    fontFamily: FontFamily.semibold,
    color: CloudberryColors.textMuted,
    fontSize: 12,
  },
  cardSubtitle: {
    fontFamily: FontFamily.regular,
    color: CloudberryColors.textSecondary,
    fontSize: 12.5,
    lineHeight: 17,
  },
  clearLink: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.danger,
    fontSize: 12.5,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    backgroundColor: CloudberryColors.surfaceHighlight,
    borderColor: CloudberryColors.border,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  chipActive: {
    backgroundColor: CloudberryColors.primaryBright,
    borderColor: CloudberryColors.primaryBright,
  },
  chipText: {
    fontFamily: FontFamily.semibold,
    color: CloudberryColors.text,
    fontSize: 12.5,
  },
  chipTextActive: {
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
  },
  chipDanger: {
    backgroundColor: 'rgba(225, 29, 72, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    alignSelf: 'flex-start',
  },
  chipDangerText: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.danger,
    fontSize: 12.5,
  },
  abRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  abBtn: {
    backgroundColor: CloudberryColors.surfaceHighlight,
    borderColor: CloudberryColors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: 11,
    alignItems: 'center',
  },
  abBtnSet: {
    borderColor: CloudberryColors.primaryBright,
    backgroundColor: 'rgba(56, 152, 236, 0.16)',
  },
  abBtnLabel: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.text,
    fontSize: 13,
  },
  eqPresetRow: {
    gap: Spacing.two,
    paddingVertical: 2,
  },
  bandsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: Spacing.two,
  },
  bandCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  bandStepBtn: {
    width: 30,
    height: 24,
    borderRadius: 6,
    backgroundColor: CloudberryColors.surfaceHighlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bandStepText: {
    fontFamily: FontFamily.bold,
    color: CloudberryColors.text,
    fontSize: 14,
  },
  bandMeterTrack: {
    width: 10,
    height: 76,
    borderRadius: 5,
    backgroundColor: CloudberryColors.surfaceHighlight,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  bandMeterFill: {
    width: '100%',
    backgroundColor: CloudberryColors.primaryBright,
    borderRadius: 5,
  },
  bandDb: {
    fontFamily: FontFamily.semibold,
    color: CloudberryColors.textSecondary,
    fontSize: 11,
  },
  bandFreq: {
    fontFamily: FontFamily.medium,
    color: CloudberryColors.textMuted,
    fontSize: 10.5,
  },
  dspNote: {
    fontFamily: FontFamily.regular,
    color: CloudberryColors.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
  spotifyConnectedRow: {
    gap: Spacing.two,
  },
  spotifySetupBox: {
    gap: Spacing.two,
  },
  input: {
    fontFamily: FontFamily.medium,
    height: 42,
    backgroundColor: CloudberryColors.surfaceHighlight,
    borderColor: CloudberryColors.border,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.two,
    color: CloudberryColors.text,
    fontSize: 13.5,
  },
  connectBtn: {
    backgroundColor: CloudberryColors.primaryBright,
    borderRadius: Radius.pill,
    paddingVertical: 11,
    alignItems: 'center',
  },
  connectBtnText: {
    fontFamily: FontFamily.bold,
    color: '#FFFFFF',
    fontSize: 13.5,
  },
  disabled: {
    opacity: 0.45,
  },
});
