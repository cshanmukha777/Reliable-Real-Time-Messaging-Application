import { randomUUID } from 'expo-crypto';
import { createStaging } from './staging';
import { takePickedFile } from '../messaging/desktop-picked-file';

export function accountFiles(digest: string) {
  const root = `stage-${digest}/`;
  const directory = async () =>
    (await navigator.storage.getDirectory()).getDirectoryHandle(
      root.slice(0, -1),
      { create: true },
    );
  const name = (path: string) => {
    const value = path.slice(root.length);
    if (!path.startsWith(root) || !/^[a-f0-9-]{36}(?:\.part)?$/i.test(value))
      throw new Error('Invalid staged file');
    return value;
  };
  const handle = async (path: string, create = false) =>
    (await directory()).getFileHandle(name(path), { create });
  const get = async (path: string) => (await handle(path)).getFile();
  const write = async (path: string, bytes: Blob) => {
    const output = await (await handle(path, true)).createWritable();
    try {
      await output.write(bytes);
      await output.close();
    } catch (error) {
      await output.abort().catch(() => undefined);
      throw error;
    }
  };
  const stage = createStaging(
    root,
    {
      initialize: async () => {
        await directory();
      },
      copy: (from, to) => write(to, takePickedFile(from)),
      move: async (from, to) => write(to, await get(from)),
      remove: async (path) => {
        try {
          await (await directory()).removeEntry(name(path));
        } catch (error) {
          if (
            !(error instanceof DOMException && error.name === 'NotFoundError')
          )
            throw error;
        }
      },
      list: async () => {
        const names: string[] = [];
        const folder = (await directory()) as FileSystemDirectoryHandle & {
          values(): AsyncIterable<FileSystemHandle>;
        };
        for await (const item of folder.values())
          if (item.kind === 'file') names.push(item.name);
        return names;
      },
      info: async (path, checksum) => {
        try {
          const file = await get(path);
          const hash = checksum
            ? await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
            : undefined;
          return {
            size: file.size,
            updatedAt: file.lastModified,
            ...(hash && {
              checksum: Array.from(new Uint8Array(hash), (byte) =>
                byte.toString(16).padStart(2, '0'),
              ).join(''),
            }),
          };
        } catch (error) {
          if (error instanceof DOMException && error.name === 'NotFoundError')
            return null;
          throw error;
        }
      },
    },
    randomUUID,
  );
  return {
    ...stage,
    preview: async (id: string, mime: string) =>
      URL.createObjectURL(
        new Blob([await get(stage.path(id))], { type: mime }),
      ),
  };
}
