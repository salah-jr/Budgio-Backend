import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { ScheduleModule } from '@nestjs/schedule';
import { NotificationsService } from './notifications.service';
import { NotificationPreferenceService } from './notification-preference.service';
import { NotificationsController } from './notifications.controller';
import { NotificationScheduler } from './notification.scheduler';
import { DeviceToken } from '../entities/device-token.entity';
import { NotificationPreference } from '../entities/notification-preference.entity';
import { NotificationHistory } from '../entities/notification-history.entity';
import { BullModule } from '@nestjs/bullmq';
import { NotificationsProcessor } from './notifications.processor';
import { NotificationsQueueService } from './notifications.queue.service';

@Module({
  imports: [
    MikroOrmModule.forFeature([
      DeviceToken,
      NotificationPreference,
      NotificationHistory,
    ]),
    ScheduleModule.forRoot(),
    BullModule.registerQueue({
      name: 'notifications',
    }),
  ],
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    NotificationPreferenceService,
    NotificationScheduler,
    NotificationsProcessor,
    NotificationsQueueService,
  ],
  exports: [NotificationsService, NotificationPreferenceService],
})
export class NotificationsModule {}
