import { contextBridge, ipcRenderer } from 'electron';
import type {
  DesktopBridge,
  RequestName,
  Response,
  Destination,
  DesktopAction,
} from './bridge';

async function invoke<T>(method: RequestName, ...args: unknown[]): Promise<T> {
  const answer: Response<T> = await ipcRenderer.invoke(
    `desktop:${method}`,
    ...args,
  );
  if (!answer.ok) throw new Error(answer.error);
  return answer.value;
}

function subscribe<T>(channel: string, listener: (value: T) => void) {
  const wrapped = (_event: Electron.IpcRendererEvent, value: T) =>
    listener(value);
  ipcRenderer.on(channel, wrapped);
  return () => ipcRenderer.removeListener(channel, wrapped);
}

const bridge: DesktopBridge = {
  info: () => invoke('info'),
  readCredential: () => invoke('readCredential'),
  writeCredential: (value) => invoke('writeCredential', value),
  clearCredential: () => invoke('clearCredential'),
  pick: (value) => invoke('pick', value),
  save: (value) => invoke('save', value),
  setPresence: (value) => invoke('setPresence', value),
  setScope: (value) => invoke('setScope', value),
  notify: (value) => invoke('notify', value),
  onAction: (listener) => subscribe<DesktopAction>('desktop:action', listener),
  onDestination: (listener) =>
    subscribe<Destination>('desktop:destination', listener),
};
contextBridge.exposeInMainWorld('chatappDesktop', bridge);
