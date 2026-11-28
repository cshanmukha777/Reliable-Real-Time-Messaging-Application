import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import {
  decodeNotificationPreferences,
  isValidNotificationPreferences,
  notificationPreferencesSchema,
  type NativeNotificationPreferences,
} from './preferences-codec';
export type { NativeNotificationPreferences } from './preferences-codec';

const key = 'chatapp.native-notifications.v1';
export async function readNotificationPreferences() {
  const raw = await AsyncStorage.getItem(key);
  const result = decodeNotificationPreferences(raw, randomUUID);
  if (!isValidNotificationPreferences(raw))
    await AsyncStorage.setItem(key, JSON.stringify(result));
  return result;
}

export async function saveNotificationPreferences(
  current: NativeNotificationPreferences,
  update: Partial<Omit<NativeNotificationPreferences, 'version'>>,
) {
  const next = notificationPreferencesSchema.parse({ ...current, ...update });
  await AsyncStorage.setItem(key, JSON.stringify(next));
  return next;
}
