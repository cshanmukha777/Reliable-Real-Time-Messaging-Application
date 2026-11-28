import { retryDelay } from '../retry-after.ts';
import {
  API_VERSION,
  accountSnapshotSchema,
  conversationSnapshotSchema,
  replayPageSchema,
  type ReceiptStage,
  attachmentSchema,
  conversationPageSchema,
  conversationSchema,
  conversationNotificationPreferenceSchema,
  notificationPreferenceSchema,
  downloadGrantSchema,
  errorResponseSchema,
  messagePageSchema,
  messageSchema,
  peopleSchema,
  reconciliationPageSchema,
  recoverableUploadSchema,
  searchPageSchema,
  uploadGrantSchema,
  type GroupInput,
  type MessageInput,
  type UploadInput,
} from '@chatapp/contracts';
import { z, type ZodType } from 'zod';

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
interface Session {
  origin: string;
  authorized<T>(request: (token: string) => Promise<T>): Promise<T>;
}
type Transport = (
  url: string,
  options: RequestInit,
) => Promise<
  Pick<Response, 'ok' | 'status' | 'url' | 'redirected' | 'json'> &
    Partial<Pick<Response, 'headers'>>
>;

export class MessagingError extends Error {
  readonly status: number;
  readonly code: string;

  readonly retryAfter?: number;

  constructor(status: number, code: string, retryAfter?: number) {
    super('Messaging request failed.');
    this.status = status;
    this.code = code;
    if (retryAfter !== undefined) this.retryAfter = retryAfter;
  }
}

export class MessagingApi {
  private readonly session: Session;
  private readonly transport: Transport;

  constructor(session: Session, transport: Transport) {
    this.session = session;
    this.transport = transport;
  }

  private run<T>(
    method: Method,
    path: string,
    schema: ZodType<T>,
    body?: object,
    signal?: AbortSignal,
  ): Promise<T> {
    const url = `${this.session.origin}/${API_VERSION}/${path}`;
    return this.session.authorized(async (token) => {
      if (signal?.aborted) throw new Error('SCOPE_PAUSED');
      const controller = new AbortController();
      const abort = () => controller.abort();
      signal?.addEventListener('abort', abort, { once: true });
      const timer = setTimeout(() => controller.abort(), 22000);
      try {
        const response = await this.transport(url, {
          method,
          credentials: 'omit',
          redirect: 'error',
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            ...(body && { 'Content-Type': 'application/json' }),
          },
          ...(body && { body: JSON.stringify(body) }),
        });
        if (response.redirected || response.url !== url)
          throw new MessagingError(0, 'UNEXPECTED_ORIGIN');
        const value: unknown =
          response.status === 204
            ? null
            : await response.json().catch(() => null);
        if (!response.ok) {
          const error = errorResponseSchema.safeParse(value);
          throw new MessagingError(
            response.status,
            error.success ? error.data.code : 'REQUEST_FAILED',
            retryDelay(response.headers?.get('Retry-After')),
          );
        }
        return schema.parse(value);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
      }
    });
  }

  notificationPreference(enabled?: boolean) {
    return this.run(
      enabled === undefined ? 'GET' : 'PUT',
      'notifications/preferences',
      notificationPreferenceSchema,
      enabled === undefined ? undefined : { enabled },
    );
  }

  conversationMute(id: string, muted?: boolean, signal?: AbortSignal) {
    return this.run(
      muted === undefined ? 'GET' : 'PUT',
      `${thread(id)}/notification-preference`,
      conversationNotificationPreferenceSchema,
      muted === undefined ? undefined : { muted },
      signal,
    );
  }

  discover(term: string) {
    return this.run(
      'GET',
      `users/discover?${new URLSearchParams({ q: term })}`,
      peopleSchema,
    );
  }
  list(cursor?: string) {
    return this.run(
      'GET',
      `conversations${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`,
      conversationPageSchema,
    );
  }
  direct(userId: string) {
    return this.run('POST', 'conversations/direct', conversationSchema, {
      userId,
    });
  }
  group(input: GroupInput) {
    return this.run('POST', 'conversations/group', conversationSchema, input);
  }
  details(id: string, signal?: AbortSignal) {
    return this.run('GET', thread(id), conversationSchema, undefined, signal);
  }
  history(id: string, cursor?: string) {
    return this.run(
      'GET',
      `${thread(id)}/messages${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`,
      messagePageSchema,
    );
  }
  search(id: string, term: string, cursor?: string) {
    const query = new URLSearchParams({ q: term, ...(cursor && { cursor }) });
    return this.run('GET', `${thread(id)}/search?${query}`, searchPageSchema);
  }
  send(id: string, input: MessageInput, signal?: AbortSignal) {
    return this.run(
      'POST',
      `${thread(id)}/messages`,
      messageSchema,
      input,
      signal,
    );
  }
  remove(id: string, messageId: string) {
    return this.run(
      'DELETE',
      `${thread(id)}/messages/${encodeURIComponent(messageId)}`,
      z.null(),
    );
  }
  member(id: string, userId: string, role: 'ADMIN' | 'MEMBER' | null) {
    return this.run(
      role ? 'PATCH' : 'DELETE',
      `${thread(id)}/members/${encodeURIComponent(userId)}`,
      conversationSchema,
      role ? { role } : undefined,
    );
  }
  upload(id: string, input: UploadInput) {
    return this.run(
      'POST',
      `${thread(id)}/attachments`,
      uploadGrantSchema,
      input,
    );
  }
  reconcile(id: string, cursor?: string, signal?: AbortSignal, limit?: number) {
    const query = new URLSearchParams({
      reconcile: '1',
      ...(cursor && { cursor }),
      ...(limit && { limit: String(limit) }),
    });
    return this.run(
      'GET',
      `${thread(id)}/messages?${query}`,
      reconciliationPageSchema,
      undefined,
      signal,
    );
  }
  recoverUpload(
    id: string,
    operation: string,
    input: UploadInput,
    signal: AbortSignal,
  ) {
    return this.run(
      'POST',
      `${thread(id)}/attachments/recover/${operation}`,
      recoverableUploadSchema,
      input,
      signal,
    );
  }
  complete(id: string, attachmentId: string, signal?: AbortSignal) {
    return this.run(
      'POST',
      `${thread(id)}/attachments/${encodeURIComponent(attachmentId)}/complete`,
      attachmentSchema,
      undefined,
      signal,
    );
  }
  accountEvents(after: number, signal: AbortSignal) {
    return this.run(
      'GET',
      `sync/account?after=${after}`,
      replayPageSchema,
      undefined,
      signal,
    );
  }

  accountSnapshot(signal: AbortSignal, cursor?: string, watermark?: number) {
    const query = new URLSearchParams({
      limit: '50',
      ...(cursor && { cursor }),
      ...(watermark !== undefined && { watermark: String(watermark) }),
    });
    return this.run(
      'GET',
      `sync/account/snapshot?${query}`,
      accountSnapshotSchema,
      undefined,
      signal,
    );
  }

  conversationEvents(id: string, after: number, signal: AbortSignal) {
    return this.run(
      'GET',
      `${thread(id)}/events?after=${after}`,
      replayPageSchema,
      undefined,
      signal,
    );
  }

  conversationSnapshot(id: string, signal: AbortSignal, older?: string) {
    const query = older ? `?cursor=${encodeURIComponent(older)}` : '';
    return this.run(
      'GET',
      `${thread(id)}/events/snapshot${query}`,
      conversationSnapshotSchema,
      undefined,
      signal,
    );
  }

  acknowledge(
    id: string,
    messageId: string,
    stage: ReceiptStage,
    signal: AbortSignal,
  ) {
    return this.run(
      'POST',
      `${thread(id)}/messages/${encodeURIComponent(messageId)}/receipt`,
      z.null(),
      { stage },
      signal,
    );
  }

  download(id: string, attachmentId: string) {
    return this.run(
      'POST',
      `${thread(id)}/attachments/${encodeURIComponent(attachmentId)}/download`,
      downloadGrantSchema,
    );
  }
}

function thread(id: string) {
  return `conversations/${encodeURIComponent(id)}`;
}
