import { fetch } from 'expo/fetch';
import { notificationDeviceSchema } from '@chatapp/contracts';
import type { NativeNotificationPreferences } from './preferences';

export interface NotificationSession {
  readonly origin: string;
  authorized<T>(request: (token: string) => Promise<T>): Promise<T>;
}

export async function registerPushToken(
  session: NotificationSession,
  prefs: NativeNotificationPreferences,
  token: string,
  platform: 'ios' | 'android',
) {
  const body = notificationDeviceSchema.parse({
    installationId: prefs.installationId,
    token,
    platform,
  });
  const url = `${session.origin}/v1/notifications/devices`;
  return session.authorized(async (access) => {
    const response = await fetch(url, {
      method: 'PUT',
      redirect: 'error',
      credentials: 'omit',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${access}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) throw new Error('Push registration unavailable.');
  });
}

export async function unregisterPushDevice(
  origin: string,
  installationId: string,
  accessToken: string,
) {
  const response = await fetch(
    `${origin}/v1/notifications/devices/${encodeURIComponent(installationId)}`,
    {
      method: 'DELETE',
      redirect: 'error',
      credentials: 'omit',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(5000),
    },
  );
  if (!response.ok && response.status !== 404)
    throw new Error('Could not unregister push device.');
}
