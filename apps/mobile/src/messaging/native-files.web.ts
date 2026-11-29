import { desktopBridge } from '../desktop';
import { uploadInputSchema, type Attachment } from '@chatapp/contracts';
import type { MessagingApi } from './api';
import type { PickedFile } from './picker-input';
import { rememberPickedFile } from './desktop-picked-file';

export async function pickFile(photo: boolean): Promise<PickedFile | null> {
  const file = await desktopBridge().pick(photo);
  if (!file) return null;
  const input = uploadInputSchema.parse({
    fileName: file.fileName,
    mimeType: file.mimeType,
    size: file.bytes.length,
  });
  return {
    uri: rememberPickedFile(new Uint8Array(file.bytes), input.mimeType),
    input,
  };
}

function secureUrl(value: string) {
  const url = new URL(value);
  const allowed = (process.env.EXPO_PUBLIC_DESKTOP_STORAGE_ORIGINS ?? '').split(
    ',',
  );
  if (url.username || url.password || url.hash || !allowed.includes(url.origin))
    throw new Error(
      'The storage endpoint is outside this desktop build’s allowlist.',
    );
  return url.href;
}

export async function putStagedFile(
  grant: { url: string; headers: Record<string, string> },
  file: PickedFile,
  signal: AbortSignal,
  progress: (value: number) => void,
) {
  signal.throwIfAborted();
  const [folder, name] = file.uri.split('/');
  if (!folder || !name) throw new Error('FILE_MISSING');
  const root = await navigator.storage.getDirectory();
  const directory = await root.getDirectoryHandle(folder);
  const blob = await (await directory.getFileHandle(name)).getFile();
  const url = secureUrl(grant.url);
  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    const abort = () => request.abort();
    request.open('PUT', url);
    request.timeout = 90_000;
    for (const [name, value] of Object.entries(grant.headers))
      request.setRequestHeader(name, value);
    request.upload.onprogress = ({ loaded }) =>
      progress((100 * loaded) / file.input.size);
    request.onloadend = () => {
      signal.removeEventListener('abort', abort);
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new Error('UPLOAD_INCOMPLETE'));
    };
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) {
      signal.removeEventListener('abort', abort);
      reject(new Error('SCOPE_PAUSED'));
    } else request.send(blob);
  });
}

export async function downloadFile(
  api: MessagingApi,
  conversationId: string,
  file: Attachment,
) {
  const grant = await api.download(conversationId, file.id);
  const response = await fetch(secureUrl(grant.url), {
    redirect: 'error',
    signal: AbortSignal.timeout(90_000),
  });
  const stream = response.body?.getReader();
  if (!response.ok || !stream) throw new Error('Download failed.');
  const bytes = new Uint8Array(file.size);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await stream.read();
      if (done) break;
      if (value.length > bytes.length - length)
        throw new Error('Unexpected attachment size.');
      bytes.set(value, length);
      length += value.length;
    }
  } finally {
    await stream.cancel().catch(() => undefined);
  }
  if (length !== file.size) throw new Error('Unexpected attachment size.');
  return URL.createObjectURL(new Blob([bytes], { type: file.mimeType }));
}

const extensions = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
} satisfies Record<Attachment['mimeType'], string>;

export async function shareFile(uri: string, file: Attachment) {
  const ext = extensions[file.mimeType];
  const stem = file.fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[\\/:*?"<>|\x00-\x1f\x7f]/g, '_')
    .replace(/^\.+/, '')
    .trim();
  await desktopBridge().save({
    fileName: `${(stem || 'Attachment').slice(0, 115)}.${ext}`,
    mimeType: file.mimeType,
    bytes: new Uint8Array(await (await fetch(uri)).arrayBuffer()),
  });
}

export async function discardFile(uri: string) {
  URL.revokeObjectURL(uri);
}
