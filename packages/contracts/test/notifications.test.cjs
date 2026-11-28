const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  notificationDeviceSchema,
  notificationPreferenceSchema,
  pushTargetSchema,
} = require('../dist/index.js');

test('push device contract accepts only Expo token and supported native platform', () => {
  const valid = {
    installationId: '550e8400-e29b-41d4-a716-446655440000',
    token: 'ExponentPushToken[abc_123]',
    platform: 'ios',
  };
  assert.equal(notificationDeviceSchema.parse(valid).platform, 'ios');
  assert.equal(
    notificationDeviceSchema.safeParse({ ...valid, platform: 'web' }).success,
    false,
  );
  assert.equal(
    notificationDeviceSchema.safeParse({ ...valid, token: 'not-a-token' })
      .success,
    false,
  );
  assert.equal(
    notificationDeviceSchema.safeParse({ ...valid, refreshToken: 'secret' })
      .success,
    false,
  );
});

test('notification preference and opaque navigation payloads are bounded contracts', () => {
  assert.equal(
    notificationPreferenceSchema.parse({ enabled: false }).enabled,
    false,
  );
  assert.equal(
    notificationPreferenceSchema.safeParse({ enabled: 'yes' }).success,
    false,
  );
  assert.equal(
    pushTargetSchema.safeParse({
      v: 1,
      eventId: 'a'.repeat(24),
      conversationId: 'b'.repeat(24),
    }).success,
    true,
  );
  assert.equal(
    pushTargetSchema.safeParse({
      v: 1,
      eventId: '../secret',
      conversationId: 'b'.repeat(24),
      body: 'private content',
    }).success,
    false,
  );
});

test('a push target rejects missing or unknown payload versions', () => {
  const target = { eventId: 'a'.repeat(24), conversationId: 'b'.repeat(24) };
  assert.equal(pushTargetSchema.safeParse(target).success, false);
  assert.equal(pushTargetSchema.safeParse({ ...target, v: 2 }).success, false);
});
