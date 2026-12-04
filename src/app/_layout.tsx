import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ReducedMotionConfig, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AddToPlaylistModal } from '@/components/AddToPlaylistModal';
import { AudioStudioModal } from '@/components/AudioStudioModal';
import { MiniPlayer } from '@/components/MiniPlayer';
import { NowPlayingSheet } from '@/components/NowPlayingSheet';
import { QueueModal } from '@/components/QueueModal';
import { ToastBanner } from '@/components/ToastBanner';
import { TrackOptionsSheet } from '@/components/TrackOptionsSheet';
import { CloudberryColors } from '@/constants/theme';
import { LibraryProvider } from '@/context/LibraryContext';
import { PlayerProvider } from '@/context/PlayerContext';

SplashScreen.preventAutoHideAsync();

const CloudberryLightTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: CloudberryColors.primaryBright,
    background: CloudberryColors.background,
    card: '#FFFFFF',
    text: CloudberryColors.text,
    border: CloudberryColors.border,
  },
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <ReducedMotionConfig mode={ReduceMotion.Never} />
      <SafeAreaProvider>
        <ThemeProvider value={CloudberryLightTheme}>
          <LibraryProvider>
            <PlayerProvider>
              <StatusBar style="dark" />
              <Stack
                screenOptions={{
                  headerShown: false,
                  animation: 'slide_from_right',
                  contentStyle: { backgroundColor: CloudberryColors.background },
                }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="collection/[id]" />
                <Stack.Screen name="artist/[name]" />
              </Stack>

              <MiniPlayer />
              <ToastBanner />
              <NowPlayingSheet />
              <QueueModal />
              <AudioStudioModal />
              <TrackOptionsSheet />
              <AddToPlaylistModal />
            </PlayerProvider>
          </LibraryProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: CloudberryColors.background,
  },
});
