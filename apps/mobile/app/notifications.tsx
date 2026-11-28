import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform, View } from 'react-native';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { fetch } from 'expo/fetch';
import {
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  Divider,
  IconButton,
  Surface,
} from '../src/components/primitives';
import { LoadingState } from '../src/components/feedback';
import { useSession } from '../src/auth/session-provider';
import {
  readNotificationPreferences,
  saveNotificationPreferences,
  type NativeNotificationPreferences,
} from '../src/notifications/preferences';
import { registerPushToken } from '../src/notifications/api';
import { setNotificationPresentation } from '../src/notifications/runtime';
import { useTheme } from '../src/design/theme';
import { space } from '../src/design/tokens';

export default function NotificationSettings() {
  const { manager, state } = useSession();
  const { colors } = useTheme();
  const [preferences, setPreferences] =
    useState<NativeNotificationPreferences | null>(null);
  const [granted, setGranted] = useState(false);
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const projectId =
    Constants.easConfig?.projectId ??
    Constants.expoConfig?.extra?.eas?.projectId;

  const refresh = useCallback(async () => {
    const [saved, permission] = await Promise.all([
      readNotificationPreferences(),
      Notifications.getPermissionsAsync(),
    ]);
    setPreferences(saved);
    setGranted(permission.granted);
    setCanAskAgain(permission.canAskAgain);
    setNotificationPresentation(saved.enabled && permission.granted);
  }, []);

  useEffect(() => {
    void refresh().catch(() =>
      setMessage('Could not read notification settings.'),
    );
    const subscription = AppState.addEventListener('change', (value) => {
      if (value === 'active') void refresh().catch(() => undefined);
    });
    return () => subscription.remove();
  }, [refresh]);

  async function setServerPreference(enabled: boolean) {
    await manager.authorized(async (access) => {
      const url = `${manager.origin}/v1/notifications/preferences`;
      const response = await fetch(url, {
        method: 'PUT',
        redirect: 'error',
        credentials: 'omit',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${access}`,
        },
        body: JSON.stringify({ enabled }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error('Server preference unavailable.');
    });
  }

  async function enable() {
    if (!preferences || busy) return;
    setBusy(true);
    setMessage('');
    try {
      if (!projectId || !Constants.isDevice) {
        setMessage(
          'Push setup needs an EAS project and a physical device build. ChatApp remains usable without push.',
        );
        return;
      }
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('messages', {
          name: 'Messages',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 200, 100, 200],
          lightColor: colors.accent,
        });
      }
      let permission = await Notifications.getPermissionsAsync();
      if (!permission.granted && permission.canAskAgain) {
        await saveNotificationPreferences(preferences, {
          explanationSeen: true,
        });
        permission = await Notifications.requestPermissionsAsync({
          ios: { allowAlert: true, allowBadge: false, allowSound: true },
        });
      }
      setGranted(permission.granted);
      setCanAskAgain(permission.canAskAgain);
      if (!permission.granted) {
        const next = await saveNotificationPreferences(preferences, {
          enabled: false,
          explanationSeen: true,
        });
        setPreferences(next);
        setNotificationPresentation(false);
        setMessage(
          'Notifications are off. ChatApp conversations still work normally.',
        );
        return;
      }
      await setServerPreference(false);
      const token = await Notifications.getExpoPushTokenAsync({ projectId });
      await registerPushToken(
        manager,
        preferences,
        token.data,
        Platform.OS as 'ios' | 'android',
      );
      await setServerPreference(true);
      const next = await saveNotificationPreferences(preferences, {
        enabled: true,
        explanationSeen: true,
      });
      setPreferences(next);
      setNotificationPresentation(true);
      setMessage('Push notifications are enabled for this device.');
    } catch {
      setMessage(
        'Push registration failed. Check your connection and try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    if (!preferences || busy) return;
    setBusy(true);
    setMessage('');
    try {
      await manager.authorized(async (access) => {
        const url = `${manager.origin}/v1/notifications/devices/${encodeURIComponent(preferences.installationId)}`;
        const response = await fetch(url, {
          method: 'DELETE',
          redirect: 'error',
          credentials: 'omit',
          headers: { Authorization: `Bearer ${access}` },
          signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok && response.status !== 404) throw new Error();
      });
      await setServerPreference(false);
      const next = await saveNotificationPreferences(preferences, {
        enabled: false,
      });
      setPreferences(next);
      setNotificationPresentation(false);
      setMessage('Push notifications are off for this device.');
    } catch {
      setMessage('Could not update the server preference. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!preferences)
    return (
      <AppScreen>
        <LoadingState label="Reading notification settings…" />
      </AppScreen>
    );
  const nativeGranted = granted && Constants.isDevice;
  const status = !projectId
    ? 'EAS project is not configured for this build.'
    : !Constants.isDevice
      ? 'Push delivery requires a physical iOS or Android device.'
      : granted
        ? preferences.enabled
          ? 'Allowed and enabled on this device.'
          : 'Allowed by the system; ChatApp delivery is off.'
        : canAskAgain
          ? 'Permission has not been granted.'
          : 'Permission is blocked in system settings.';

  return (
    <AppScreen scroll>
      <AppHeader
        title="Notifications"
        leading={
          <IconButton
            label="Back"
            icon="ArrowLeft"
            onPress={() => router.back()}
          />
        }
      />
      <Divider />
      <View style={{ padding: space.gutter, gap: space.md }}>
        <Surface>
          <AppText variant="section">
            A quiet signal when a message arrives
          </AppText>
          <AppText variant="body" tone="secondary">
            ChatApp uses notifications to let you know about messages when you
            are away. Notification previews contain no message text. You can
            keep chatting if you decline.
          </AppText>
          <AppText variant="caption" tone="muted">
            Device status: {status}
          </AppText>
        </Surface>
        {!!message && (
          <AppText
            variant="secondary"
            accessibilityRole="status"
            style={{ color: colors.secondary }}
          >
            {message}
          </AppText>
        )}
        {state.phase === 'authenticated' ? (
          !projectId ? (
            <AppButton
              label="Push setup unavailable"
              kind="secondary"
              disabled
            />
          ) : preferences.enabled ? (
            <AppButton
              label="Turn off notifications"
              kind="secondary"
              disabled={busy}
              loading={busy}
              onPress={() => void disable()}
            />
          ) : nativeGranted ? (
            <AppButton
              label="Enable notifications"
              disabled={busy}
              loading={busy}
              onPress={() => void enable()}
            />
          ) : canAskAgain ? (
            <AppButton
              label="Continue to permission"
              disabled={busy}
              loading={busy}
              onPress={() => void enable()}
            />
          ) : (
            <AppButton
              label="Open system settings"
              kind="secondary"
              onPress={() => void Linking.openSettings()}
            />
          )
        ) : (
          <AppText variant="secondary" tone="warning">
            Sign in to register this device for notifications.
          </AppText>
        )}
      </View>
    </AppScreen>
  );
}
