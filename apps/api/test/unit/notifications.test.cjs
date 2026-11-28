const assert = require('node:assert/strict');
const { test } = require('node:test');
const { pushTargetSchema } = require('@chatapp/contracts');
const {
  buildOpaquePush,
  isPushEligible,
} = require('../../src/notifications/policy.ts');

const eligible = (overrides = {}) =>
  isPushEligible({
    recipientId: 'a'.repeat(24),
    senderId: 'b'.repeat(24),
    eventType: 'message.created',
    activeMember: true,
    notificationsEnabled: true,
    conversationMuted: false,
    activeConversation: false,
    messageExists: true,
    messageDeleted: false,
    messageSequence: 8,
    visibleFrom: 4,
    ...overrides,
  });

test('push policy excludes sender, revoked or hidden membership, muted and active conversations', () => {
  assert.equal(eligible(), true);
  assert.equal(eligible({ senderId: 'a'.repeat(24) }), false);
  assert.equal(eligible({ activeMember: false }), false);
  assert.equal(eligible({ conversationMuted: true }), false);
  assert.equal(eligible({ activeConversation: true }), false);
  assert.equal(eligible({ messageDeleted: true }), false);
  assert.equal(eligible({ messageSequence: 3 }), false);
  assert.equal(eligible({ notificationsEnabled: false }), false);
});

test('group grant can notify only a currently active eligible member', () => {
  assert.equal(
    eligible({ eventType: 'membership.granted', messageExists: false }),
    true,
  );
  assert.equal(eligible({ eventType: 'membership.revoked' }), false);
});

test('push payload is stable, opaque and contains no message content', () => {
  const payload = buildOpaquePush({
    eventId: 'c'.repeat(24),
    conversationId: 'd'.repeat(24),
    messageId: 'e'.repeat(24),
  });
  assert.equal(payload.body, 'You have a new message.');
  assert.deepEqual(payload.data, {
    v: 1,
    eventId: 'c'.repeat(24),
    conversationId: 'd'.repeat(24),
    messageId: 'e'.repeat(24),
  });
  assert.deepEqual(pushTargetSchema.parse(payload.data), payload.data);
  assert.equal(payload.collapseId, payload.data.eventId);
  assert.equal(JSON.stringify(payload).includes('message body'), false);
});
