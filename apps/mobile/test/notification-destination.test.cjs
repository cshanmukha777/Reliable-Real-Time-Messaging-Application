const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  NotificationDestinations,
} = require('../src/notifications/destination.ts');
const target = (id) => ({
  v: 1,
  eventId: id.repeat(24),
  conversationId: id.repeat(24),
});

test('authorizes valid notification destinations, rejects inaccessible items and deduplicates taps', async () => {
  const handler = new NotificationDestinations();
  const visited = [];
  const fetched = [];
  const check = async (id) => {
    fetched.push(id);
    if (id === 'b'.repeat(24)) throw new Error('Forbidden');
  };
  const tap = (data) =>
    handler.open(
      data,
      check,
      () => true,
      (id) => visited.push(id),
    );
  await tap({ ...target('a'), v: 2 });
  await tap(target('a'));
  await tap(target('a'));
  await tap(target('b'));
  assert.deepEqual(fetched, ['a'.repeat(24), 'b'.repeat(24)]);
  assert.deepEqual(visited, ['a'.repeat(24), null]);
});

test('a newer tap or session change cannot navigate to a stale destination', async () => {
  const handler = new NotificationDestinations();
  const visited = [];
  const navigate = (id) => visited.push(id);
  let signal;
  let finish;
  const checked = new Promise((resolve) => {
    finish = resolve;
  });
  const old = handler.open(
    target('a'),
    (_id, abort) => {
      signal = abort;
      return checked;
    },
    () => true,
    navigate,
  );
  await handler.open(
    target('b'),
    async () => {},
    () => true,
    navigate,
  );
  assert.equal(signal.aborted, true);
  finish();
  await old;
  await handler.open(
    target('c'),
    async () => {},
    () => false,
    navigate,
  );
  assert.deepEqual(visited, ['b'.repeat(24)]);
});
