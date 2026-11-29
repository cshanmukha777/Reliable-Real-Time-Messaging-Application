import { desktopBuild } from '../../src/desktop';
import { DesktopLayout } from '../../src/messaging/desktop-layout';
import { OfflineProvider } from '../../src/offline/provider';
import { Stack } from 'expo-router';

export default function AppLayout() {
  const navigator = (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="profile" />
    </Stack>
  );
  return (
    <OfflineProvider>
      {desktopBuild ? <DesktopLayout>{navigator}</DesktopLayout> : navigator}
    </OfflineProvider>
  );
}
