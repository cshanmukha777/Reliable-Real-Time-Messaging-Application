import type { DesktopBridge } from '../../desktop/src/bridge';

declare global {
  interface Window {
    chatappDesktop?: DesktopBridge;
  }
}

export const desktopBuild =
  process.env.EXPO_OS === 'web' &&
  process.env.EXPO_PUBLIC_CHATAPP_DESKTOP === '1';

export function desktopBridge(): DesktopBridge {
  const bridge =
    typeof window === 'undefined' ? undefined : window.chatappDesktop;
  if (!desktopBuild || !bridge)
    throw new Error('Open this build in ChatApp Desktop.');
  return bridge;
}

export function windowIsActive() {
  return (
    !desktopBuild ||
    (document.visibilityState === 'visible' && document.hasFocus())
  );
}
