import {
  ForbiddenException,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import type {
  ConversationNotificationPreference,
  NotificationDevice,
  NotificationPreference,
} from '@chatapp/contracts';
import { DatabaseService } from '../database/database.service';
import { RealtimeGateway } from '../realtime/gateway';
import { API_ENVIRONMENT } from '../config/config.module';
import type { ApiEnvironment } from '../config/environment';
import { Inject } from '@nestjs/common';
import { buildOpaquePush, isPushEligible } from './policy';

const expoEndpoint = 'https://exp.host/--/api/v2/push/send';
const expoReceiptsEndpoint = 'https://exp.host/--/api/v2/push/getReceipts';
type ExpoTicket = {
  status?: string;
  id?: string;
  message?: string;
  details?: { error?: string };
};

@Injectable()
export class Notifications implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(Notifications.name);
  private timer?: ReturnType<typeof setInterval>;
  private flight: Promise<void> | undefined;
  private readonly workerId = randomUUID();
  private nextReceiptSweep = 0;

  constructor(
    private readonly db: DatabaseService,
    private readonly gateway: RealtimeGateway,
    @Inject(API_ENVIRONMENT) private readonly environment: ApiEnvironment,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      if (!this.flight)
        this.flight = this.dispatch()
          .catch(() => {
            this.logger.warn('Push dispatch queue temporarily unavailable.');
          })
          .finally(() => {
            this.flight = undefined;
          });
    }, 1000);
    this.timer.unref();
  }

  async registerDevice(
    userId: string,
    sessionId: string,
    input: NotificationDevice,
  ) {
    const row = await this.db.$transaction(async (tx) => {
      // A native token belongs to one installation at a time. Remove stale
      // account/install associations before claiming it for the active user.
      await tx.pushDevice.deleteMany({
        where: {
          token: input.token,
          NOT: { userId, installationId: input.installationId },
        },
      });
      return tx.pushDevice.upsert({
        where: {
          userId_installationId: {
            userId,
            installationId: input.installationId,
          },
        },
        create: {
          userId,
          installationId: input.installationId,
          sessionId,
          token: input.token,
          platform: input.platform,
          enabled: true,
        },
        update: {
          sessionId,
          token: input.token,
          platform: input.platform,
          enabled: true,
        },
        select: { installationId: true, enabled: true, updatedAt: true },
      });
    });
    return row;
  }

  async removeDevice(
    userId: string,
    sessionId: string,
    installationId: string,
  ) {
    await this.db.pushDevice.deleteMany({
      where: { userId, sessionId, installationId },
    });
  }

  async preferences(userId: string) {
    return this.db.notificationPreference.upsert({
      where: { id: userId },
      create: { id: userId, enabled: false },
      update: {},
      select: { enabled: true },
    });
  }

  async updatePreferences(userId: string, input: NotificationPreference) {
    return this.db.notificationPreference.upsert({
      where: { id: userId },
      create: { id: userId, enabled: input.enabled },
      update: { enabled: input.enabled },
      select: { enabled: true },
    });
  }

  async conversationPreference(userId: string, conversationId: string) {
    await this.requireMembership(userId, conversationId);
    return (
      (await this.db.conversationNotificationPreference.findUnique({
        where: { userId_conversationId: { userId, conversationId } },
        select: { muted: true },
      })) ?? { muted: false }
    );
  }

  async updateConversationPreference(
    userId: string,
    conversationId: string,
    input: ConversationNotificationPreference,
  ) {
    await this.requireMembership(userId, conversationId);
    return this.db.conversationNotificationPreference.upsert({
      where: { userId_conversationId: { userId, conversationId } },
      create: { userId, conversationId, muted: input.muted },
      update: { muted: input.muted },
      select: { muted: true },
    });
  }

  private async requireMembership(userId: string, conversationId: string) {
    const membership = await this.db.membership.findFirst({
      where: { userId, conversationId, active: true },
      select: { id: true },
    });
    if (!membership) throw new ForbiddenException();
  }

  private async disableDevice(id: string, token: string) {
    await this.db.pushDevice.updateMany({
      where: { id, token },
      data: { enabled: false },
    });
  }

  private async dispatch() {
    const now = new Date();
    const jobs = await this.db.pushDispatch.findMany({
      where: { state: 'PENDING', availableAt: { lte: now } },
      orderBy: [{ availableAt: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      take: 20,
    });
    for (const job of jobs) {
      const lease = `${this.workerId}:${randomUUID()}`;
      const claim = await this.db.pushDispatch.updateMany({
        where: { id: job.id, state: 'PENDING', availableAt: { lte: now } },
        data: {
          lease,
          availableAt: new Date(now.getTime() + 60_000),
          attempts: { increment: 1 },
        },
      });
      if (claim.count)
        await this.deliver({ ...job, lease, attempts: job.attempts + 1 });
    }
    if (Date.now() >= this.nextReceiptSweep) {
      this.nextReceiptSweep = Date.now() + 60_000;
      await this.checkProviderReceipts();
    }
  }

  private async checkProviderReceipts() {
    const cutoff = new Date(Date.now() - 15 * 60_000);
    const pending = await this.db.pushDelivery.findMany({
      where: {
        state: 'ACCEPTED',
        providerTicket: { not: null },
        updatedAt: { lte: cutoff },
      },
      orderBy: { updatedAt: 'asc' },
      take: 100,
      select: {
        id: true,
        deviceId: true,
        providerTicket: true,
        tokenFingerprint: true,
      },
    });
    if (!pending.length) return;
    const ids = pending.flatMap(({ providerTicket }) =>
      providerTicket ? [providerTicket] : [],
    );
    const response = await fetch(expoReceiptsEndpoint, {
      method: 'POST',
      headers: this.providerHeaders(),
      body: JSON.stringify({ ids }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return;
    const body = (await response.json()) as {
      data?: Record<string, ExpoTicket>;
    };
    for (const item of pending) {
      if (!item.providerTicket) continue;
      const receipt = body.data?.[item.providerTicket];
      if (!receipt) {
        await this.db.pushDelivery.update({
          where: { id: item.id },
          data: { state: 'ACCEPTED' },
        });
        continue;
      }
      if (
        receipt.status === 'error' &&
        receipt.details?.error === 'DeviceNotRegistered'
      ) {
        const current = await this.db.pushDevice.findUnique({
          where: { id: item.deviceId },
          select: { token: true },
        });
        if (
          current &&
          tokenFingerprint(current.token) === item.tokenFingerprint
        ) {
          await this.disableDevice(item.deviceId, current.token);
        }
        await this.db.pushDelivery.update({
          where: { id: item.id },
          data: { state: 'INVALID' },
        });
      } else {
        await this.db.pushDelivery.update({
          where: { id: item.id },
          data: { state: receipt.status === 'ok' ? 'RECEIPTED' : 'FAILED' },
        });
      }
    }
  }

  private async deliver(job: {
    id: string;
    eventId: string;
    recipientId: string;
    conversationId: string;
    messageId: string | null;
    lease: string;
    attempts: number;
  }) {
    try {
      const [membership, preference, muted, event, message] = await Promise.all(
        [
          this.db.membership.findFirst({
            where: {
              conversationId: job.conversationId,
              userId: job.recipientId,
              active: true,
            },
            select: { visibleFrom: true },
          }),
          this.db.notificationPreference.findUnique({
            where: { id: job.recipientId },
            select: { enabled: true },
          }),
          this.db.conversationNotificationPreference.findUnique({
            where: {
              userId_conversationId: {
                userId: job.recipientId,
                conversationId: job.conversationId,
              },
            },
            select: { muted: true },
          }),
          this.db.realtimeEvent.findUnique({
            where: { id: job.eventId },
            select: { type: true, senderId: true },
          }),
          job.messageId
            ? this.db.message.findUnique({
                where: { id: job.messageId },
                select: { id: true, sequence: true, deletedAt: true },
              })
            : null,
        ],
      );
      if (
        !isPushEligible({
          recipientId: job.recipientId,
          senderId: event?.senderId,
          eventType: event?.type,
          activeMember: Boolean(membership),
          notificationsEnabled: preference?.enabled === true,
          conversationMuted: muted?.muted === true,
          activeConversation: this.gateway.isViewing(
            job.recipientId,
            job.conversationId,
          ),
          messageExists: Boolean(message),
          messageDeleted: Boolean(message?.deletedAt),
          messageSequence: message?.sequence,
          visibleFrom: membership?.visibleFrom,
        })
      ) {
        await this.finish(job.id, job.lease);
        return;
      }
      const sessions = await this.db.session.findMany({
        where: {
          userId: job.recipientId,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: { id: true },
      });
      const devices = await this.db.pushDevice.findMany({
        where: {
          userId: job.recipientId,
          enabled: true,
          sessionId: { in: sessions.map(({ id }) => id) },
        },
        select: { id: true, token: true },
      });
      if (!devices.length) {
        await this.finish(job.id, job.lease);
        return;
      }
      const eventId = job.eventId;
      for (const device of devices) {
        const previous = await this.db.pushDelivery.findUnique({
          where: {
            dispatchId_deviceId: { dispatchId: job.id, deviceId: device.id },
          },
          select: { state: true },
        });
        if (
          previous &&
          ['ACCEPTED', 'INVALID', 'RECEIPTED', 'FAILED'].includes(
            previous.state,
          )
        )
          continue;
        const started = await this.db.pushDelivery.upsert({
          where: {
            dispatchId_deviceId: { dispatchId: job.id, deviceId: device.id },
          },
          create: {
            dispatchId: job.id,
            deviceId: device.id,
            state: 'SUBMITTING',
            tokenFingerprint: tokenFingerprint(device.token),
          },
          update: {
            state: 'SUBMITTING',
            tokenFingerprint: tokenFingerprint(device.token),
          },
          select: { id: true },
        });
        const payload = buildOpaquePush({
          eventId,
          conversationId: job.conversationId,
          ...(job.messageId && { messageId: job.messageId }),
          membershipGrant: event?.type === 'membership.granted',
        });
        const response = await fetch(expoEndpoint, {
          method: 'POST',
          headers: this.providerHeaders(),
          body: JSON.stringify({
            to: device.token,
            ...payload,
          }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) throw new Error('push provider unavailable');
        const body = (await response.json()) as {
          data?: ExpoTicket | ExpoTicket[];
        };
        const ticket = Array.isArray(body.data) ? body.data[0] : body.data;
        if (!ticket || ticket.status !== 'ok') {
          if (ticket?.details?.error === 'DeviceNotRegistered') {
            await this.disableDevice(device.id, device.token);
            await this.db.pushDelivery.update({
              where: { id: started.id },
              data: { state: 'INVALID' },
            });
            continue;
          }
          throw new Error('push provider rejected request');
        }
        await this.db.pushDelivery.update({
          where: { id: started.id },
          data: { state: 'ACCEPTED', providerTicket: ticket.id ?? null },
        });
      }
      await this.finish(job.id, job.lease);
    } catch {
      this.logger.warn(
        'Push dispatch deferred; event content and tokens redacted.',
      );
      const delay = Math.min(
        60 * 60_000,
        1000 * 2 ** Math.min(job.attempts, 12),
      );
      await this.db.pushDispatch
        .updateMany({
          where: { id: job.id, lease: job.lease, state: 'PENDING' },
          data:
            job.attempts >= 12
              ? { state: 'FAILED', lease: null }
              : { lease: null, availableAt: new Date(Date.now() + delay) },
        })
        .catch(() => undefined);
    }
  }

  private async finish(id: string, lease: string) {
    await this.db.pushDispatch.updateMany({
      where: { id, lease, state: 'PENDING' },
      data: { state: 'DONE', lease: null },
    });
  }

  private providerHeaders() {
    return {
      Accept: 'application/json',
      'Accept-Encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
      ...(this.environment.EXPO_ACCESS_TOKEN && {
        Authorization: `Bearer ${this.environment.EXPO_ACCESS_TOKEN}`,
      }),
    };
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.flight;
  }
}

function tokenFingerprint(token: string) {
  return createHash('sha256').update(token).digest('hex');
}
