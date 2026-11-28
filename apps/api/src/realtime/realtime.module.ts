import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { MessagingModule } from '../messaging/messaging.module';
import { RealtimeGateway } from './gateway';
import { EventRelay } from './relay';
import { SyncController, SyncThrottle } from './sync.controller';
import { SyncService } from './sync.service';
import {
  ConversationNotificationController,
  NotificationController,
} from '../notifications/notifications.controller';
import { Notifications } from '../notifications/notifications.service';

@Module({
  imports: [AuthModule, DatabaseModule, MessagingModule],
  controllers: [
    SyncController,
    NotificationController,
    ConversationNotificationController,
  ],
  providers: [
    SyncService,
    SyncThrottle,
    RealtimeGateway,
    EventRelay,
    Notifications,
  ],
})
export class RealtimeModule {}
