import { Tabs } from 'expo-router/js-tabs';

import { SpotifyTabBar } from '@/components/SpotifyTabBar';

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <SpotifyTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: 'shift',
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="search" options={{ title: 'Search' }} />
      <Tabs.Screen name="library" options={{ title: 'Your Library' }} />
    </Tabs>
  );
}
