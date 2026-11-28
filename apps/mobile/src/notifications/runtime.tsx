import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { router, usePathname } from 'expo-router';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { fetch } from 'expo/fetch';
import {
  conversationSchema,
  notificationPreferenceSchema,
  pushTargetSchema,
} from '@chatapp/contracts';
import { useSession } from '../auth/session-provider';
import {
  readNotificationPreferences,
  saveNotificationPreferences,
} from './preferences';

let notificationsEnabled = false;
let visibleConversation: string | null = null;
const handledEvents = new Set<string>();
const foregroundEvents = new Map<string, number>();

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const target = pushTargetSchema.safeParse(
      notification.request.content.data,
    );
    const viewing =
      target.success && visibleConversation === target.data.conversationId;
    const eventId = target.success ? target.data.eventId : null;
    const now = Date.now();
    for (const [id, seenAt] of foregroundEvents)
      if (now - seenAt > 120_000) foregroundEvents.delete(id);
    const duplicate = eventId ? foregroundEvents.has(eventId) : false;
    if (eventId) foregroundEvents.set(eventId, now);
    return {
      shouldShowBanner: notificationsEnabled && !viewing && !duplicate,
      shouldShowList: notificationsEnabled && !viewing && !duplicate,
      shouldPlaySound: notificationsEnabled && !viewing && !duplicate,
      shouldSetBadge: false,
    };
  },
});

export function NotificationRuntime() {
  const { manager, state } = useSession();
  const pathname = usePathname();
  const pending = useRef<Notifications.NotificationResponse | null>(null);
  const busy = useRef(false);
  const [responseVersion, setResponseVersion] = useState(0);

  useEffect(() => {
    const match = /^\/conversation\/([a-f0-9]{24})$/i.exec(pathname);
    visibleConversation = match?.[1] ?? null;
  }, [pathname]);

  useEffect(() => {
    let mounted = true;
    async function synchronizeToken(
      deviceToken?: Notifications.DevicePushToken,
    ) {
      if (state.phase !== 'authenticated') {
        notificationsEnabled = false;
        return;
      }
      try {
        const preferences = await readNotificationPreferences();
        const serverPreference = await manager.authorized(async (access) => {
          const response = await fetch(
            `${manager.origin}/v1/notifications/preferences`,
            {
              redirect: 'error',
              credentials: 'omit',
              headers: {
                Accept: 'application/json',
                Authorization: `Bearer ${access}`,
              },
              signal: AbortSignal.timeout(10_000),
            },
          );
          if (!response.ok) throw new Error('preference unavailable');
          return notificationPreferenceSchema.parse(await response.json());
        });
        if (preferences.enabled !== serverPreference.enabled) {
          const next = await saveNotificationPreferences(preferences, {
            enabled: serverPreference.enabled,
          });
          notificationsEnabled = next.enabled;
        } else notificationsEnabled = serverPreference.enabled;
        if (!serverPreference.enabled) return;
        const permission = await Notifications.getPermissionsAsync();
        if (!permission.granted) return;
        const projectId =
          Constants.easConfig?.projectId ??
          Constants.expoConfig?.extra?.eas?.projectId;
        if (!projectId || !Constants.isDevice) return;
        const token = await Notifications.getExpoPushTokenAsync({
          projectId,
          ...(deviceToken && { devicePushToken: deviceToken }),
        });
        if (!mounted) return;
        await manager.authorized(async (access) => {
          const response = await fetch(
            `${manager.origin}/v1/notifications/devices`,
            {
              method: 'PUT',
              redirect: 'error',
              credentials: 'omit',
              headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                Authorization: `Bearer ${access}`,
              },
              body: JSON.stringify({
                installationId: preferences.installationId,
                token: token.data,
                platform: Platform.OS,
              }),
              signal: AbortSignal.timeout(12_000),
            },
          );
          if (!response.ok) throw new Error('registration unavailable');
        });
      } catch {
        // The app and in-app real-time messaging remain usable without push.
      }
    }
    void synchronizeToken();
    const tokenSubscription = Notifications.addPushTokenListener((token) => {
      void synchronizeToken(token);
    });
    const appStateSubscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void synchronizeToken();
    });
    return () => {
      mounted = false;
      tokenSubscription.remove();
      appStateSubscription.remove();
    };
  }, [
    manager,
    state.phase,
    state.phase === 'authenticated' ? state.user.id : '',
  ]);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        pending.current = response;
        setResponseVersion((version) => version + 1);
      },
    );
    const last = Notifications.getLastNotificationResponse();
    if (last) {
      pending.current = last;
      setResponseVersion((version) => version + 1);
    }
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (state.phase !== 'authenticated' || !pending.current || busy.current)
      return;
    const response = pending.current;
    pending.current = null;
    const parsed = pushTargetSchema.safeParse(
      response.notification.request.content.data,
    );
    if (!parsed.success) {
      void Notifications.clearLastNotificationResponseAsync();
      return;
    }
    if (handledEvents.has(parsed.data.eventId)) return;
    const target = parsed.data;
    busy.current = true;
    handledEvents.add(target.eventId);
    if (handledEvents.size > 100)
      handledEvents.delete(handledEvents.values().next().value ?? '');
    if (visibleConversation === target.conversationId) {
      busy.current = false;
      void Notifications.clearLastNotificationResponseAsync();
      return;
    }
    void manager
      .authorized(async (access) => {
        const url = `${manager.origin}/v1/conversations/${target.conversationId}`;
        const result = await fetch(url, {
          redirect: 'error',
          credentials: 'omit',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${access}`,
          },
          signal: AbortSignal.timeout(12_000),
        });
        if (!result.ok) throw new Error('Conversation unavailable.');
        return conversationSchema.parse(await result.json());
      })
      .then(() => {
        router.replace(`/conversation/${target.conversationId}` as never);
      })
      .catch(() => {
        router.replace('/' as never);
      })
      .finally(() => {
        busy.current = false;
        void Notifications.clearLastNotificationResponseAsync();
      });
  }, [
    manager,
    responseVersion,
    state.phase,
    state.phase === 'authenticated' ? state.user.id : '',
  ]);

  return null;
}

export function setNotificationPresentation(enabled: boolean) {
  notificationsEnabled = enabled;
}
