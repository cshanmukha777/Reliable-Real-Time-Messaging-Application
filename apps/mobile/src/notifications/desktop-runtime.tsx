import { useEffect, useRef, useState } from 'react';
import { router, usePathname } from 'expo-router';
import { mongoIdSchema } from '@chatapp/contracts';
import { accountStorageDigest } from '../auth/account-storage';
import { useSession } from '../auth/session-provider';
import { desktopBridge, windowIsActive } from '../desktop';
import { useMessaging } from '../messaging/use-api';
import { useOffline } from '../offline/provider';
import { AppText } from '../components/primitives';
import { desktopNotifications } from './desktop-settings';

export function DesktopRuntime() {
  const { accountScope, manager } = useSession();
  const { api } = useMessaging();
  const { store, realtime, worker, onIncoming } = useOffline();
  const userId = accountScope?.userId;
  const pathname = usePathname();
  const lastPath = useRef(pathname);
  const unread = useRef(new Set<string>());
  const [error, setError] = useState('');
  lastPath.current = pathname;

  useEffect(() => {
    if (!userId) return;
    const bridge = desktopBridge();
    const controller = new AbortController();
    const current = () => {
      const session = manager.snapshot();
      return (
        !controller.signal.aborted &&
        session.phase === 'authenticated' &&
        session.user.id === userId
      );
    };
    const scope = accountStorageDigest({
      backendOrigin: manager.origin,
      userId,
    });
    const visible = (id: string) =>
      windowIsActive() && lastPath.current === `/conversation/${id}`;
    const report = () => {
      if (!current()) return;
      for (const id of unread.current)
        if (visible(id)) unread.current.delete(id);
      void bridge
        .setPresence({
          status: realtime.status(),
          unread: unread.current.size > 0,
        })
        .catch(() => undefined);
    };
    const unsubscribe = bridge.onDestination((destination) => {
      void (async () => {
        const parsed = mongoIdSchema.safeParse(destination.conversationId);
        if (
          !parsed.success ||
          !current() ||
          (destination.scope && destination.scope !== (await scope))
        )
          return;
        setError('');
        await api.details(parsed.data, controller.signal);
        if (current())
          router.navigate({
            pathname: '/conversation/[id]',
            params: { id: parsed.data },
          });
      })().catch(() => {
        if (current()) setError('That conversation is unavailable.');
      });
    });
    const receive = onIncoming((message) => {
      if (!current()) return;
      if (!visible(message.conversationId)) {
        if (unread.current.size < 1000)
          unread.current.add(message.conversationId);
        report();
      }
      if (
        !desktopNotifications() ||
        visible(message.conversationId) ||
        Date.now() - Date.parse(message.createdAt) > 120_000
      )
        return;
      void (async () => {
        const [key, mute] = await Promise.all([
          scope,
          api.conversationMute(
            message.conversationId,
            undefined,
            controller.signal,
          ),
        ]);
        if (
          current() &&
          !mute.muted &&
          !visible(message.conversationId) &&
          desktopNotifications()
        )
          await bridge.notify({
            scope: key,
            conversationId: message.conversationId,
            messageId: message.id,
          });
      })().catch(() => undefined);
    });
    const start = () => {
      realtime.retry();
      worker.wake();
    };
    const actions = bridge.onAction((action) => {
      if (!current()) return;
      if (action === 'resume') start();
      if (action === 'new') router.navigate('/new-conversation');
      if (action === 'composer')
        document.getElementById('chatapp-message-composer')?.focus();
      if (action === 'search') {
        const match = /^\/conversation\/([a-f0-9]{24})$/.exec(lastPath.current);
        if (match?.[1])
          router.navigate({
            pathname: '/conversation/[id]/search',
            params: { id: match[1] },
          });
        else
          document
            .querySelector<HTMLElement>('[aria-label="Search conversations"]')
            ?.focus();
      }
    });
    const status = store.subscribe(report);
    window.addEventListener('focus', report);
    window.addEventListener('online', start);
    void scope
      .then((key) => (current() ? bridge.setScope(key) : undefined))
      .then(report)
      .catch(() => {
        if (current()) setError('Desktop integration is unavailable.');
      });
    return () => {
      controller.abort();
      unread.current.clear();
      unsubscribe();
      actions();
      receive();
      status();
      window.removeEventListener('focus', report);
      window.removeEventListener('online', start);
      void bridge.setScope(null).catch(() => undefined);
    };
  }, [api, manager, userId, store, realtime, worker, onIncoming]);

  useEffect(() => {
    const match = /^\/conversation\/([a-f0-9]{24})$/.exec(pathname);
    if (match?.[1] && windowIsActive() && unread.current.delete(match[1])) {
      void desktopBridge()
        .setPresence({
          status: realtime.status(),
          unread: unread.current.size > 0,
        })
        .catch(() => undefined);
    }
  }, [pathname, realtime]);

  return error ? (
    <AppText accessibilityRole="alert" tone="error">
      {error}
    </AppText>
  ) : null;
}
