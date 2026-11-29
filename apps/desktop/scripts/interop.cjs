const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { mkdir, mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { evidence, launch, waitFor } = require('./smoke.cjs');

const api = 'http://127.0.0.1:3000/v1';
async function request(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(api + path, {
    method,
    headers: {
      ...(body && { 'content-type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    ...(body && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(5000),
  });
  assert(response.ok, `Test API response ${response.status} at ${path}`);
  return response.json();
}

function account(displayName) {
  return {
    displayName,
    email: `${randomUUID()}@example.com`,
    password: randomUUID(),
  };
}

async function enter(window, label, text) {
  const selector = JSON.stringify(
    `input[aria-label="${label}"], textarea[aria-label="${label}"]`,
  );
  await waitFor(label, () =>
    window.evaluate(`(() => {
    const field = document.querySelector(${selector});
    if (!field || field.disabled || field.readOnly) return false;
    field.focus();
    field.select();
    return document.activeElement === field;
  })()`),
  );
  await window.call('Input.insertText', { text });
  await waitFor(`${label} to receive the input`, () =>
    window.evaluate(
      `document.querySelector(${selector})?.value === ${JSON.stringify(text)}`,
    ),
  );
}

async function signIn(window, user) {
  const route = await waitFor('signed-in or sign-in screen', async () => {
    if (await window.hasText('Conversations')) return 'authenticated';
    if (await window.hasText('Sign in')) return 'sign-in';
    return null;
  });
  if (route === 'sign-in') {
    const status =
      await window.evaluate(`fetch(${JSON.stringify(api + '/health/ready')}, {
      headers: { 'content-type': 'application/json' }
    }).then(response => response.status, error => error.message)`);
    assert.equal(
      status,
      200,
      'Electron renderer must reach the API through Chromium CORS',
    );
    await enter(window, 'Email', user.email);
    await enter(window, 'Password', user.password);
    const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 };
    await window.call('Input.dispatchKeyEvent', { ...key, type: 'keyDown' });
    await window.call('Input.dispatchKeyEvent', { ...key, type: 'keyUp' });
  }
  try {
    await waitFor('authenticated conversation sidebar', () =>
      window.hasText('Conversations'),
    );
  } catch (error) {
    const diagnostic = await window.evaluate(`({
      route: location.pathname,
      screenText: document.body.innerText.slice(0, 400),
      inputLengths: [...document.querySelectorAll('input')].map((item) => item.value.length),
    })`);
    throw new Error(`Sign-in screen state: ${JSON.stringify(diagnostic)}`, {
      cause: error,
    });
  }
}

async function conversation(window, peer, id) {
  await window.click(peer, true);
  await waitFor('authorized conversation composer', () =>
    window.evaluate(`location.pathname === ${JSON.stringify('/conversation/' + id)} &&
      !!document.querySelector('textarea[aria-label="Message"]:not([readonly])')`),
  );
}

async function main() {
  const alice = account('Desktop Evaluator');
  const bob = account('Interoperability Peer');
  // Register in sequence so both fresh synthetic accounts have their own session.
  const sender = await request('/auth/register', {
    method: 'POST',
    body: alice,
  });
  const peer = await request('/auth/register', { method: 'POST', body: bob });
  const thread = await request('/conversations/direct', {
    method: 'POST',
    token: sender.accessToken,
    body: { userId: peer.user.id },
  });
  const path = `/conversations/${thread.id}/messages`;
  const sentByPeer = 'The peer sent this live from the API harness.';
  const queued = 'The desktop queued this while offline.';
  const draft = 'This unfinished draft survived the desktop restart.';
  const profile = await mkdtemp(join(tmpdir(), 'chatapp-interop-'));
  const peerHistory = () => request(path, { token: peer.accessToken });
  try {
    await mkdir(evidence, { recursive: true });
    await launch(profile, async (window) => {
      await signIn(window, alice);
      await conversation(window, bob.displayName, thread.id);
      const sentAt = performance.now();
      await request(path, {
        method: 'POST',
        token: peer.accessToken,
        body: {
          clientMessageId: randomUUID(),
          body: sentByPeer,
          attachmentIds: [],
        },
      });
      await waitFor('live peer message', () => window.hasText(sentByPeer));
      console.log(
        `Local peer POST to visible Electron message (one sample): ${Math.round(performance.now() - sentAt)} ms`,
      );
      await window.screenshot('linux-desktop-live-message.png');
      await window.call('Network.enable');
      await window.call('Network.emulateNetworkConditions', {
        offline: true,
        latency: 0,
        downloadThroughput: 0,
        uploadThroughput: 0,
      });
      await enter(window, 'Message', queued);
      const send = await window.evaluate(
        `document.querySelector('[aria-label="Queue message"]') ? 'Queue message' : 'Send message'`,
      );
      await window.click(send);
      await waitFor('persistent queued bubble', () =>
        window.evaluate(`!!document.querySelector('[aria-label^="Queued."]')`),
      );
      await enter(window, 'Message', draft);
      await waitFor('draft write completion', () =>
        window.evaluate(`document.querySelector('textarea[aria-label="Message"]')?.value === ${JSON.stringify(draft)} &&
          !document.body.innerText.includes('Saving draft') && !document.body.innerText.includes('could not be saved')`),
      );
      const before = await peerHistory();
      assert.equal(
        before.items.filter((item) => item.body === queued).length,
        0,
      );
      await window.screenshot('linux-desktop-offline-queue.png');
    });
    const restartAt = performance.now();
    await launch(
      profile,
      async (window) => {
        await signIn(window, alice);
        await conversation(window, bob.displayName, thread.id);
        await waitFor('restored draft', () =>
          window.evaluate(
            `document.querySelector('textarea[aria-label="Message"]')?.value === ${JSON.stringify(draft)}`,
          ),
        );
        await waitFor('one canonical desktop message at the peer', async () => {
          const page = await peerHistory();
          const messages = page.items.filter((item) => item.body === queued);
          assert(messages.length <= 1, 'Duplicate desktop message');
          return messages.length === 1;
        });
        console.log(
          `Relaunch, draft restore and canonical queue delivery (one sample): ${Math.round(performance.now() - restartAt)} ms`,
        );
        const final = await peerHistory();
        assert.equal(
          final.items.filter((item) => item.body === queued).length,
          1,
        );
        await window.screenshot('linux-desktop-restored-draft.png');
      },
      false,
    );
    console.log(
      'Electron and authenticated API peer exchanged messages. Relaunch restored the draft and delivered exactly one offline-queued message.',
    );
  } finally {
    await rm(profile, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
