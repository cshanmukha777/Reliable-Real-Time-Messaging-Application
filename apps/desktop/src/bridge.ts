export type DesktopAction =
  | 'new'
  | 'search'
  | 'preferences'
  | 'notifications'
  | 'composer'
  | 'resume';
export type Destination = { conversationId: string; scope?: string };
export type FileBytes = {
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
};
export type DesktopInfo = {
  version: string;
  platform: string;
  persistentCredentials: boolean;
  notifications: boolean;
};
export type DesktopBridge = {
  info(): Promise<DesktopInfo>;
  readCredential(): Promise<string | null>;
  writeCredential(value: string): Promise<void>;
  clearCredential(): Promise<void>;
  pick(imageOnly: boolean): Promise<FileBytes | null>;
  save(file: FileBytes): Promise<boolean>;
  setPresence(value: {
    status: 'offline' | 'connecting' | 'replaying' | 'live' | 'retrying';
    unread: boolean;
  }): Promise<void>;
  setScope(scope: string | null): Promise<void>;
  notify(value: {
    conversationId: string;
    messageId: string;
    scope: string;
  }): Promise<void>;
  onAction(listener: (action: DesktopAction) => void): () => void;
  onDestination(listener: (destination: Destination) => void): () => void;
};

type HandlerArgs<K extends keyof DesktopBridge> = Parameters<DesktopBridge[K]>;
type HandlerResult<K extends keyof DesktopBridge> = Awaited<
  ReturnType<DesktopBridge[K]>
>;
export type RequestName = Exclude<
  keyof DesktopBridge,
  'onAction' | 'onDestination'
>;
export type RequestHandler<K extends RequestName> = (
  ...args: HandlerArgs<K>
) => HandlerResult<K> | Promise<HandlerResult<K>>;
export type Response<T> = { ok: true; value: T } | { ok: false; error: string };
