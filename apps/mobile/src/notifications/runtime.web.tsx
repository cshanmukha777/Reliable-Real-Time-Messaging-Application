import { useEffect } from 'react';
import { router } from 'expo-router';
import { desktopBridge, desktopBuild } from '../desktop';

export function NotificationRuntime() {
  useEffect(() => {
    if (!desktopBuild) return;
    return desktopBridge().onAction((action) => {
      if (action === 'preferences') router.navigate('/settings');
      if (action === 'notifications') router.navigate('/notifications');
    });
  }, []);
  return null;
}

export function setNotificationPresentation() {}
