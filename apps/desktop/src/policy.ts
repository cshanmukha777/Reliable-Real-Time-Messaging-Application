import { isUtf8 } from 'node:buffer';
import { extname, resolve, sep } from 'node:path';
import type { FileBytes } from './bridge';

export const rendererOrigin = 'https://chatapp.invalid';
export const maxBytes = 10 * 1024 * 1024;
export const idPattern = /^[a-f0-9]{24}$/;
export const scopePattern = /^[a-f0-9]{64}$/;

export function isRenderer(url: string) {
  try {
    const parsed = new URL(url);
    return (
      parsed.origin === rendererOrigin && !parsed.username && !parsed.password
    );
  } catch {
    return false;
  }
}

export function trustedFrame(
  owner: object | undefined,
  sender: object,
  main: object,
  frame: { url: string } | null,
) {
  return Boolean(
    owner === sender && frame && frame === main && isRenderer(frame.url),
  );
}

export function permitsLoopback(
  enabled: boolean,
  permission: string,
  url: string,
  isMainFrame: boolean,
) {
  return (
    enabled &&
    isMainFrame &&
    isRenderer(url) &&
    (permission === 'loopback-network' || permission === 'local-network-access')
  );
}

export function rendererPath(root: string, url: string) {
  if (!isRenderer(url)) return null;
  const pathname = decodeURIComponent(new URL(url).pathname);
  if (pathname.includes('\\') || pathname.includes('\0')) return null;
  const name = pathname.slice(1);
  if (name.startsWith('/')) return null;
  if (name.split('/').some((part) => part.startsWith('.'))) return null;
  const route =
    /^(?:|settings|notifications|sign-in|register|profile|new-conversation|conversation\/[a-f0-9]{24}(?:\/(?:search|members))?)\/?$/.test(
      name,
    );
  const file = resolve(root, route ? 'index.html' : name);
  return file.startsWith(resolve(root) + sep) ? file : null;
}

export function deepLink(value: string) {
  const match = /^chatapp-desktop:\/\/conversation\/([a-f0-9]{24})$/.exec(
    value,
  );
  return match?.[1] ? { conversationId: match[1] } : null;
}

export const mimeTypes: Readonly<Record<string, string>> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
};

export function validatedFile(value: unknown): FileBytes {
  if (!value || typeof value !== 'object') throw new Error('INVALID_FILE');
  const { fileName, mimeType, bytes } = value as FileBytes;
  if (
    typeof fileName !== 'string' ||
    fileName.trim() !== fileName ||
    fileName.length < 1 ||
    fileName.length > 120 ||
    /[\\/:*?"<>|\u0000-\u001f\u007f]/.test(fileName) ||
    fileName.startsWith('.') ||
    !Object.hasOwn(mimeTypes, extname(fileName).toLowerCase()) ||
    mimeType !== mimeTypes[extname(fileName).toLowerCase()] ||
    !(bytes instanceof Uint8Array) ||
    bytes.length === 0 ||
    bytes.length > maxBytes
  )
    throw new Error('INVALID_FILE');
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const starts = (signature: number[]) =>
    Buffer.from(signature).equals(data.subarray(0, signature.length));
  const ascii = (text: string, offset = 0) =>
    data.subarray(offset, offset + text.length).equals(Buffer.from(text));
  const valid =
    (mimeType === 'image/jpeg' && starts([255, 216, 255])) ||
    (mimeType === 'image/png' && starts([137, 80, 78, 71, 13, 10, 26, 10])) ||
    (mimeType === 'image/webp' && ascii('RIFF') && ascii('WEBP', 8)) ||
    (mimeType === 'application/pdf' && ascii('%PDF-')) ||
    (mimeType === 'text/plain' && !data.includes(0) && isUtf8(data));
  if (!valid) throw new Error('INVALID_FILE');
  return { fileName, mimeType, bytes };
}

export function validCredential(value: unknown, origins: string[]) {
  if (typeof value !== 'string' || value.length > 4096) return false;
  try {
    const data = JSON.parse(value);
    const token = /^[A-Za-z0-9_-]{43}$/;
    return (
      Object.keys(data).every((key) =>
        [
          'origin',
          'userId',
          'refreshToken',
          'pendingOperation',
          'retired',
        ].includes(key),
      ) &&
      origins.includes(data.origin) &&
      typeof data.userId === 'string' &&
      idPattern.test(data.userId) &&
      typeof data.refreshToken === 'string' &&
      token.test(data.refreshToken) &&
      (data.pendingOperation === undefined ||
        (typeof data.pendingOperation === 'string' &&
          token.test(data.pendingOperation))) &&
      (data.retired === undefined || data.retired === true)
    );
  } catch {
    return false;
  }
}
