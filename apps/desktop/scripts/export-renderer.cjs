const { spawnSync } = require('node:child_process');
const { readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const output = resolve(__dirname, '../dist/renderer');
const local = process.env.CHATAPP_DESKTOP_ALLOW_LOOPBACK === '1';
function origin(value) {
  const url = new URL(value);
  if (
    url.origin !== value ||
    url.hostname === 'chatapp.invalid' ||
    (url.protocol !== 'https:' &&
      !(
        local &&
        url.protocol === 'http:' &&
        ['127.0.0.1', 'localhost'].includes(url.hostname)
      ))
  )
    throw new Error(
      'Desktop service configuration requires HTTPS origins or explicit loopback mode.',
    );
  return url.origin;
}
const api = origin(
  process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://api.example.com',
);
const parseList = (value) =>
  (value ?? '').split(',').filter(Boolean).map(origin);
const apiOrigins = [
  ...new Set([api, ...parseList(process.env.CHATAPP_DESKTOP_API_ORIGINS)]),
];
const storageOrigins = [
  ...new Set([api, ...parseList(process.env.CHATAPP_DESKTOP_SERVICE_ORIGINS)]),
];
const origins = [...new Set([...apiOrigins, ...storageOrigins])];
const cli = require.resolve('expo/bin/cli', { paths: [process.cwd()] });
const exported = spawnSync(
  process.execPath,
  [cli, 'export', '--platform', 'web', '--output-dir', output],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      EXPO_PUBLIC_API_BASE_URL: api,
      EXPO_PUBLIC_CHATAPP_DESKTOP: '1',
      EXPO_PUBLIC_DESKTOP_API_ORIGINS: apiOrigins.join(','),
      EXPO_PUBLIC_DESKTOP_STORAGE_ORIGINS: storageOrigins.join(','),
      EXPO_PUBLIC_ALLOW_LOCAL_HTTP: local ? 'true' : 'false',
    },
  },
);
if (exported.status !== 0) process.exit(exported.status ?? 1);
if (!readFileSync(resolve(output, 'index.html'), 'utf8').includes('_expo/'))
  throw new Error('Missing renderer entry point.');
writeFileSync(
  resolve(output, 'desktop-config.json'),
  JSON.stringify({ origins, apiOrigins, local }),
);
