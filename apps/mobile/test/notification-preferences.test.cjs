const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  decodeNotificationPreferences,
  isValidNotificationPreferences,
} = require('../src/notifications/preferences-codec.ts');

const id = '550e8400-e29b-41d4-a716-446655440000';

test('versioned non-sensitive notification preference survives JSON restart', () => {
  const original = {
    version: 1,
    installationId: id,
    enabled: true,
    explanationSeen: true,
  };
  const encoded = JSON.stringify(original);
  assert.equal(isValidNotificationPreferences(encoded), true);
  assert.deepEqual(
    decodeNotificationPreferences(encoded, () => 'unused'),
    original,
  );
  assert.equal(encoded.includes('token'), false);
  assert.equal(encoded.includes('password'), false);
});

test('corrupt and unexpected preference JSON recovers to opt-out defaults', () => {
  const recovered = decodeNotificationPreferences('{bad json', () => id);
  assert.deepEqual(recovered, {
    version: 1,
    installationId: id,
    enabled: false,
    explanationSeen: false,
  });
  assert.equal(isValidNotificationPreferences('{"enabled":true}'), false);
});
