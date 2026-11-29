import { desktopBridge } from '../desktop';
import { credentialStorage } from './credential-storage';

export const nativeCredentials = credentialStorage({
  get: () => desktopBridge().readCredential(),
  set: (value) => desktopBridge().writeCredential(value),
  remove: () => desktopBridge().clearCredential(),
});
