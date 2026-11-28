import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import { router, usePathname } from 'expo-router';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { pushTargetSchema } from '@chatapp/contracts';
import type { SessionManager } from '../auth/session-manager';
import { useSession } from '../auth/session-provider';
import {
  readNotificationPreferences,
  saveNotificationPreferences,
} from './preferences';
import { useMessaging } from '../messaging/use-api';
import { registerPushToken, unregisterPushDevice } from './api';
import { NotificationDestinations } from './destination';

let notificationsEnabled = false;
let presentationRevision = 0;
let visibleConversation: string | null = null;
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
      shouldShowBanner:
        target.success && notificationsEnabled && !viewing && !duplicate,
      shouldShowList:
        target.success && notificationsEnabled && !viewing && !duplicate,
      shouldPlaySound:
        target.success && notificationsEnabled && !viewing && !duplicate,
      shouldSetBadge: false,
    };
  },
});

export function NotificationRuntime() {
  const { manager, state } = useSession();
  const pathname = usePathname();
  const { api } = useMessaging();
  const destinations = useRef(new NotificationDestinations()).current;
  const [pending, setPending] = useState<{
    response: Notifications.NotificationResponse;
    manager: SessionManager;
    userId: string | null;
  } | null>(null);
  const userId = state.phase === 'authenticated' ? state.user.id : null;

  useLayoutEffect(() => {
    const match = /^\/conversation\/([a-f0-9]{24})$/i.exec(pathname);
    visibleConversation = match?.[1] ?? null;
    return () => {
      visibleConversation = null;
    };
  }, [pathname]);

  useLayoutEffect(() => {
    notificationsEnabled = false;
    foregroundEvents.clear();
    return () => {
      notificationsEnabled = false;
      destinations.cancel();
    };
  }, [destinations, manager, userId]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    let revision = 0;
    async function synchronizeToken(
      deviceToken?: Notifications.DevicePushToken,
    ) {
      const run = ++revision;
      const presentation = presentationRevision;
      const current = () => {
        const session = manager.snapshot();
        return (
          active &&
          run === revision &&
          presentation === presentationRevision &&
          session.phase === 'authenticated' &&
          session.user.id === userId
        );
      };
      try {
        const [preferences, server, permission] = await Promise.all([
          readNotificationPreferences(),
          api.notificationPreference(),
          Notifications.getPermissionsAsync(),
        ]);
        if (!current()) return;
        notificationsEnabled = server.enabled && permission.granted;
        if (server.enabled !== preferences.enabled)
          await saveNotificationPreferences(preferences, {
            enabled: server.enabled,
          });
        if (!current()) return;
        if (!permission.granted || !server.enabled) {
          await manager.authorized((access) =>
            unregisterPushDevice(
              manager.origin,
              preferences.installationId,
              access,
            ),
          );
          return;
        }
        const projectId =
          Constants.easConfig?.projectId ??
          Constants.expoConfig?.extra?.eas?.projectId;
        const platform = Platform.OS;
        if (
          !projectId ||
          !Constants.isDevice ||
          (platform !== 'ios' && platform !== 'android')
        )
          return;
        const token = await Notifications.getExpoPushTokenAsync({
          projectId,
          ...(deviceToken && { devicePushToken: deviceToken }),
        });
        if (current())
          await registerPushToken(manager, preferences, token.data, platform);
      } catch {
        // Reconcile again on foreground or token change. Messaging can continue.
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
      active = false;
      tokenSubscription.remove();
      appStateSubscription.remove();
    };
  }, [api, manager, userId]);

  useEffect(() => {
    const receive = (response: Notifications.NotificationResponse) => {
      if (response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER)
        setPending({
          response,
          manager,
          userId: (() => {
            const session = manager.snapshot();
            return session.phase === 'authenticated' ? session.user.id : null;
          })(),
        });
      try {
        Notifications.clearLastNotificationResponse();
      } catch {
        // Older development clients may lack the native clear method.
      }
    };
    const subscription =
      Notifications.addNotificationResponseReceivedListener(receive);
    const last = Notifications.getLastNotificationResponse();
    if (last) receive(last);
    return () => subscription.remove();
  }, [manager]);

  useEffect(() => {
    if (!pending || !userId) return;
    // Consume this tap with the current account. A later account must have a
    // fresh tap, even if account switching interrupts the API request.
    setPending(null);
    if (
      pending.manager !== manager ||
      (pending.userId && pending.userId !== userId)
    )
      return;
    void destinations.open(
      pending.response.notification.request.content.data,
      (id, signal) => api.details(id, signal),
      () => {
        const current = manager.snapshot();
        return current.phase === 'authenticated' && current.user.id === userId;
      },
      (id) => {
        if (!id) {
          router.dismissTo('/');
          Alert.alert(
            'Conversation unavailable',
            'This notification could not be opened.',
          );
        } else if (visibleConversation !== id) {
          router.navigate({ pathname: '/conversation/[id]', params: { id } });
        }
      },
    );
  }, [api, destinations, manager, pending, userId]);

  return null;
}

export function setNotificationPresentation(enabled: boolean) {
  presentationRevision++;
  notificationsEnabled = enabled;
}
