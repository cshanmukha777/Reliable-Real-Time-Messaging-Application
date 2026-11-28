const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { mkdir, mkdtemp, rm, writeFile } = require('node:fs/promises');
const { createServer } = require('node:net');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

const evidence = resolve(process.env.CHATAPP_SMOKE_EVIDENCE || 'dist/smoke');
const deadline = () => Date.now() + 30_000;
async function waitFor(description, attempt) {
  const until = deadline();
  let last;
  while (Date.now() < until) {
    try {
      const result = await attempt();
      if (result) return result;
    } catch (error) {
      last = error;
    }
    await delay(150);
  }
  throw new Error(`Timed out waiting for ${description}`, { cause: last });
}

async function obtainPort() {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  server.close();
  await once(server, 'close');
  return port;
}

async function launch(profile, verify, requireSignIn = true) {
  const port = await obtainPort();
  const binary = require('electron');
  const child = spawn(
    binary,
    [
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      '--disable-dev-shm-usage',
      '--disable-gpu',
      resolve(__dirname, '..'),
    ],
    { stdio: ['ignore', 'inherit', 'inherit'] },
  );
  const done = once(child, 'exit');
  let socket;
  try {
    const target = await waitFor('Electron renderer', async () => {
      if (child.exitCode !== null || child.signalCode !== null)
        throw new Error('Electron exited');
      const page = await (
        await fetch(`http://127.0.0.1:${port}/json/list`, {
          signal: AbortSignal.timeout(1000),
        })
      ).json();
      return page.find(
        ({ type, url }) =>
          type === 'page' && url.startsWith('https://chatapp.invalid/'),
      );
    });
    socket = new WebSocket(target.webSocketDebuggerUrl);
    await once(socket, 'open');
    let id = 0;
    const call = async (method, params = {}) => {
      const token = ++id;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          socket.removeEventListener('message', receive);
          reject(new Error(`DevTools did not answer ${method}`));
        }, 8000);
        function receive(event) {
          const response = JSON.parse(event.data);
          if (response.id !== token) return;
          clearTimeout(timer);
          socket.removeEventListener('message', receive);
          if (response.error) reject(new Error(response.error.message));
          else resolve(response.result);
        }
        socket.addEventListener('message', receive);
        socket.send(JSON.stringify({ id: token, method, params }));
      });
    };
    const evaluate = async (expression) => {
      const result = await call('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      if (result.exceptionDetails)
        throw new Error(
          result.exceptionDetails.exception?.description ||
            result.exceptionDetails.text,
        );
      return result.result.value;
    };
    const hasText = (text) =>
      evaluate(`document.body.innerText.includes(${JSON.stringify(text)})`);
    const click = async (label, prefix = false) => {
      const value = JSON.stringify(label);
      const point = await waitFor(label, () =>
        evaluate(`(() => {
        const element = [...document.querySelectorAll('button, [role=button]')].find(
          (item) => item.getAttribute('aria-label') === ${value} || item.innerText.trim() === ${value} ||
            (${prefix} && (item.getAttribute('aria-label') ?? '').startsWith(${value}))
        );
        if (!element || element.disabled || element.getAttribute('aria-disabled') === 'true') return null;
        element.scrollIntoView({ block: 'center' });
        const rect = element.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      })()`),
      );
      const mouse = { ...point, button: 'left', clickCount: 1 };
      await call('Input.dispatchMouseEvent', {
        ...mouse,
        type: 'mousePressed',
      });
      await call('Input.dispatchMouseEvent', {
        ...mouse,
        type: 'mouseReleased',
      });
    };
    const screenshot = async (name) => {
      const image = await call('Page.captureScreenshot', { format: 'png' });
      await writeFile(join(evidence, name), Buffer.from(image.data, 'base64'));
    };
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (
        message.method === 'Runtime.consoleAPICalled' &&
        message.params.args[0]?.value === 'Desktop account setup'
      )
        console.error(...message.params.args.map(({ value }) => value));
      if (
        message.method === 'Network.responseReceived' &&
        message.params.response.url.endsWith('/v1/auth/login')
      )
        console.log(`Electron sign-in HTTP ${message.params.response.status}`);

      if (message.method === 'Runtime.exceptionThrown')
        console.error(
          message.params.exceptionDetails.exception?.description ||
            message.params.exceptionDetails.text,
        );
      if (
        message.method === 'Log.entryAdded' &&
        message.params.entry.level === 'error'
      )
        console.error(message.params.entry.text);
    });
    await call('Page.bringToFront');
    await call('Runtime.enable');
    await call('Log.enable');
    await call('Network.enable');
    if (requireSignIn)
      await waitFor('sign-in screen', () => hasText('Sign in'));
    else
      await waitFor('preload bridge', () =>
        evaluate('typeof window.chatappDesktop === "object"'),
      );
    assert.deepEqual(
      await evaluate(`(async () => {
      const bridge = window.chatappDesktop;
      let invalidRejected = false;
      try { await bridge.pick('invalid'); } catch { invalidRejected = true; }
      return {
        platform: (await bridge.info()).platform,
        exposedNode: typeof window.require,
        exposedRawIpc: typeof bridge.invoke,
        isolated: window.crossOriginIsolated,
        privateFs: typeof navigator.storage.getDirectory,
        invalidRejected,
      };
    })()`),
      {
        platform: process.platform,
        exposedNode: 'undefined',
        exposedRawIpc: 'undefined',
        isolated: true,
        privateFs: 'function',
        invalidRejected: true,
      },
    );
    await verify({ hasText, click, screenshot, call, evaluate });
  } finally {
    socket?.close();
    child.kill();
    await Promise.race([done, delay(3000)]);
    if (child.exitCode === null && child.signalCode === null)
      child.kill('SIGKILL');
  }
}

async function main() {
  await mkdir(evidence, { recursive: true });
  const profile = await mkdtemp(join(tmpdir(), 'chatapp-smoke-'));
  try {
    await launch(profile, async ({ hasText, click, screenshot, evaluate }) => {
      await screenshot('linux-sign-in.png');
      await click('Connection settings');
      await click('Run SQLite check');
      await waitFor('SQLite write/read confirmation', () =>
        hasText('Verified the record after closing and reopening SQLite.'),
      );
      await evaluate(
        `document.querySelector('[aria-label="Run SQLite check"]')?.scrollIntoView({ block: "center" })`,
      );
      await screenshot('linux-sqlite-write.png');
    });
    await launch(profile, async ({ hasText, click, screenshot, evaluate }) => {
      await click('Connection settings');
      await waitFor('SQLite restoration after Electron restart', () =>
        hasText('Found the previously saved probe.'),
      );
      await evaluate(
        `document.querySelector('[aria-label="Run SQLite check"]')?.scrollIntoView({ block: "center" })`,
      );
      await screenshot('linux-sqlite-reopened.png');
    });
    console.log(
      'Electron renderer, IPC validation and SQLite restart smoke passed.',
    );
  } finally {
    await rm(profile, { recursive: true, force: true });
  }
}

module.exports = { evidence, launch, waitFor };

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
