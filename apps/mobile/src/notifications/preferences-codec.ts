import { z } from 'zod';

export const notificationPreferencesSchema = z.strictObject({
  version: z.literal(1),
  installationId: z.uuid(),
  enabled: z.boolean(),
  explanationSeen: z.boolean(),
});
export type NativeNotificationPreferences = z.infer<
  typeof notificationPreferencesSchema
>;

export function isValidNotificationPreferences(raw: string | null) {
  if (raw === null) return false;
  try {
    return notificationPreferencesSchema.safeParse(JSON.parse(raw)).success;
  } catch {
    return false;
  }
}

export function decodeNotificationPreferences(
  raw: string | null,
  createId: () => string,
) {
  if (raw) {
    try {
      const parsed = notificationPreferencesSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
    } catch {
      // Invalid, non-sensitive preferences return to a safe opt-out.
    }
  }
  return {
    version: 1 as const,
    installationId: createId(),
    enabled: false,
    explanationSeen: false,
  };
}
