const assert = require('node:assert/strict');
const {
  randomBytes,
  createCipheriv,
  createDecipheriv,
} = require('node:crypto');
const { mkdtempSync, readFileSync, rmSync, existsSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const test = require('node:test');
const {
  deepLink,
  isRenderer,
  permitsLoopback,
  rendererPath,
  trustedFrame,
  validCredential,
  validatedFile,
  maxBytes,
} = require('../dist/policy');
const { CredentialVault } = require('../dist/vault');

const origin = 'https://chatapp.invalid';
const id = 'a'.repeat(24);

test('only the owned top frame at the renderer origin can invoke IPC', () => {
  const owner = {};
  const frame = { url: origin + '/settings' };
  assert.equal(trustedFrame(owner, owner, frame, frame), true);
  assert.equal(trustedFrame(owner, {}, frame, frame), false);
  assert.equal(trustedFrame(owner, owner, frame, { url: frame.url }), false);
  frame.url = 'https://chatapp.invalid.example.org';
  assert.equal(trustedFrame(owner, owner, frame, frame), false);
  assert.equal(isRenderer('https://user@chatapp.invalid'), false);
  assert.equal(isRenderer('http://chatapp.invalid'), false);
  assert.equal(permitsLoopback(true, 'loopback-network', origin, true), true);
  assert.equal(permitsLoopback(false, 'loopback-network', origin, true), false);
  assert.equal(
    permitsLoopback(true, 'local-network-access', origin, false),
    false,
  );
  assert.equal(
    permitsLoopback(true, 'local-network-access', frame.url, true),
    false,
  );
  assert.equal(permitsLoopback(true, 'media', origin, true), false);
});

test('renderer serves known SPA paths and rejects escaped resource paths', () => {
  const root = resolve('renderer');
  assert.equal(
    rendererPath(root, origin + '/conversation/' + id + '/search'),
    join(root, 'index.html'),
  );
  assert.equal(
    rendererPath(root, origin + '/_expo/static/file.js'),
    join(root, '_expo', 'static', 'file.js'),
  );
  for (const path of [
    '/%2e%2e%2fsecret',
    '/%5c..%5cprivate',
    '/.env',
    '//etc/passwd',
    '/%00bad',
  ]) {
    assert.equal(rendererPath(root, origin + path), null);
  }
});

test('only canonical conversation deep links carry an identifier', () => {
  const url = 'chatapp-desktop://conversation/' + id;
  assert.deepEqual(deepLink(url), { conversationId: id });
  for (const value of [
    url + '?next=x',
    url + '/x',
    url + '#x',
    url.replace('conversation/', 'conversation@other/'),
    'https://example.org',
  ]) {
    assert.equal(deepLink(value), null);
  }
});

test('native attachment guard enforces bounded bytes, safe names and plausible content', () => {
  const file = {
    fileName: 'Example.txt',
    mimeType: 'text/plain',
    bytes: new Uint8Array([65]),
  };
  assert.deepEqual(validatedFile(file), file);
  for (const payload of [
    null,
    { ...file, fileName: '../Example.txt' },
    { ...file, bytes: new Uint8Array(maxBytes + 1) },
    { ...file, fileName: 'Example.pdf', mimeType: 'application/pdf' },
    { ...file, bytes: Uint8Array.of(0) },
  ]) {
    assert.throws(() => validatedFile(payload), /INVALID_FILE/);
  }
});

test('only a valid, allowlisted credential record can be written', () => {
  const origin = 'https://api.example.com';
  const credential = {
    origin,
    userId: id,
    refreshToken: randomBytes(32).toString('base64url'),
  };
  assert.equal(validCredential(JSON.stringify(credential), [origin]), true);
  for (const payload of [
    { ...credential, origin: 'https://other.example.org' },
    { ...credential, accessToken: 'unexpected' },
    { ...credential, refreshToken: 'invalid' },
    null,
    [],
  ]) {
    assert.equal(validCredential(JSON.stringify(payload), [origin]), false);
  }
});

test('vault persists only encrypted bytes and unavailable encryption keeps credentials in memory', (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'chatapp-vault-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const path = join(folder, 'session.enc');
  const origin = 'https://api.example.com';
  const token = randomBytes(32).toString('base64url');
  const credential = JSON.stringify({
    origin,
    userId: id,
    refreshToken: token,
  });
  const key = randomBytes(32);
  let available = true;
  const encryption = {
    available: () => available,
    encrypt(value) {
      const nonce = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key, nonce);
      const ciphertext = Buffer.concat([
        cipher.update(value, 'utf8'),
        cipher.final(),
      ]);
      return Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]);
    },
    decrypt(value) {
      const cipher = createDecipheriv(
        'aes-256-gcm',
        key,
        value.subarray(0, 12),
      );
      cipher.setAuthTag(value.subarray(12, 28));
      return Buffer.concat([
        cipher.update(value.subarray(28)),
        cipher.final(),
      ]).toString('utf8');
    },
  };
  const reopen = () => new CredentialVault(path, [origin], encryption);
  const vault = reopen();
  vault.write(credential);
  assert.equal(readFileSync(path).includes(token), false);
  assert.equal(reopen().read(), credential);
  available = false;
  assert.equal(reopen().read(), null);
  vault.write(credential);
  assert.equal(vault.read(), credential);
  assert.equal(reopen().read(), null);
  assert.equal(existsSync(path), false);
  vault.clear();
  assert.equal(vault.read(), null);
});
