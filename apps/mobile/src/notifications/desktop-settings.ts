const storageKey = 'chatapp.desktop.notifications.v1';

export function desktopNotifications() {
  try {
    return localStorage.getItem(storageKey) === 'true';
  } catch {
    return false;
  }
}

export function setDesktopNotifications(enabled: boolean) {
  localStorage.setItem(storageKey, enabled ? 'true' : 'false');
}
