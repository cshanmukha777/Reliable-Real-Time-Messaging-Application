import { z } from 'zod';

export const notificationDeviceSchema = z.strictObject({
  installationId: z.uuid(),
  token: z.string().regex(/^ExponentPushToken\[[A-Za-z0-9_-]{1,256}\]$/),
  platform: z.enum(['ios', 'android']),
});
export type NotificationDevice = z.infer<typeof notificationDeviceSchema>;

export const notificationPreferenceSchema = z.strictObject({
  enabled: z.boolean(),
});
export type NotificationPreference = z.infer<
  typeof notificationPreferenceSchema
>;
export const conversationNotificationPreferenceSchema = z.strictObject({
  muted: z.boolean(),
});
export type ConversationNotificationPreference = z.infer<
  typeof conversationNotificationPreferenceSchema
>;

export const pushTargetSchema = z.strictObject({
  v: z.literal(1),
  eventId: z.string().regex(/^[a-f0-9]{24}$/i),
  conversationId: z.string().regex(/^[a-f0-9]{24}$/i),
  messageId: z
    .string()
    .regex(/^[a-f0-9]{24}$/i)
    .optional(),
});
export type PushTarget = z.infer<typeof pushTargetSchema>;
