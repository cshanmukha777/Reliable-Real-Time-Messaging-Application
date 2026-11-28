import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  API_VERSION,
  conversationNotificationPreferenceSchema,
  mongoIdSchema,
  notificationDeviceSchema,
  notificationPreferenceSchema,
  type Account,
} from '@chatapp/contracts';
import type { ZodType } from 'zod';
import {
  AccessTokenGuard,
  CurrentAccount,
  CurrentSessionId,
} from '../auth/auth.guard';
import { AuthThrottle } from '../auth/throttle.guard';
import { Notifications } from './notifications.service';

function parse<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new BadRequestException();
  return result.data as T;
}

@Controller({ path: 'notifications', version: API_VERSION.slice(1) })
@UseGuards(AccessTokenGuard, AuthThrottle)
export class NotificationController {
  constructor(private readonly notifications: Notifications) {}

  @Put('devices')
  register(
    @CurrentAccount() account: Account,
    @CurrentSessionId() sessionId: string,
    @Body() body: unknown,
  ) {
    return this.notifications.registerDevice(
      account.id,
      sessionId,
      parse(notificationDeviceSchema, body),
    );
  }

  @Delete('devices/:installationId')
  @HttpCode(204)
  async remove(
    @CurrentAccount() account: Account,
    @CurrentSessionId() sessionId: string,
    @Param('installationId') installationId: string,
  ) {
    parse(notificationDeviceSchema.shape.installationId, installationId);
    await this.notifications.removeDevice(
      account.id,
      sessionId,
      installationId,
    );
  }

  @Get('preferences')
  preferences(@CurrentAccount() account: Account) {
    return this.notifications.preferences(account.id);
  }

  @Put('preferences')
  updatePreferences(@CurrentAccount() account: Account, @Body() body: unknown) {
    return this.notifications.updatePreferences(
      account.id,
      parse(notificationPreferenceSchema, body),
    );
  }
}

@Controller({
  path: 'conversations/:conversation/notification-preference',
  version: API_VERSION.slice(1),
})
@UseGuards(AccessTokenGuard, AuthThrottle)
export class ConversationNotificationController {
  constructor(private readonly notifications: Notifications) {}

  @Get()
  read(
    @CurrentAccount() account: Account,
    @Param('conversation') conversation: string,
  ) {
    return this.notifications.conversationPreference(
      account.id,
      parse(mongoIdSchema, conversation),
    );
  }

  @Put()
  update(
    @CurrentAccount() account: Account,
    @Param('conversation') conversation: string,
    @Body() body: unknown,
  ) {
    const id = parse(mongoIdSchema, conversation);
    return this.notifications.updateConversationPreference(
      account.id,
      id,
      parse(conversationNotificationPreferenceSchema, body),
    );
  }
}
