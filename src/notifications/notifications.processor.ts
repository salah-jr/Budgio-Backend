import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { NotificationsService } from './notifications.service';
import { DeviceToken } from '../entities/device-token.entity';
import { NotificationPreferenceService } from './notification-preference.service';
import { NotificationCategory } from '../entities/notification-history.entity';

@Processor('notifications')
@Injectable()
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);
  constructor(
    private readonly em: EntityManager,
    private readonly notificationsService: NotificationsService,
    private readonly preferenceService: NotificationPreferenceService,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    switch (job.name) {
      case 'daily-reminder':
        return this.handleDailyReminder(job);
      case 'weekly-report':
        return this.handleWeeklyReport(job);
      default:
        this.logger.warn(`Unknown job type: ${job.name}`);
    }
  }

  async handleDailyReminder(_job: Job): Promise<void> {
    this.logger.log('Processing daily reminder job');
    const deviceTokens = await this.em.find(
      DeviceToken,
      { isActive: true },
      { populate: ['user'] },
    );
    const userIds = [...new Set(deviceTokens.map((dt) => dt.user.id))];

    const notifications = [];
    for (const userId of userIds) {
      const canSend = await this.preferenceService.canSendNotification(
        userId,
        'dailyReminders',
      );
      if (canSend) {
        notifications.push({
          userId,
          title: 'Daily Reminder',
          body: "Don't forget to track your expenses today!",
          category: NotificationCategory.REMINDER,
          data: { type: 'reminder', screen: 'AddTransaction' },
        });
      }
    }
    if (notifications.length > 0) {
      await this.notificationsService.sendBatchNotifications(notifications);
    }
  }

  async handleWeeklyReport(_job: Job): Promise<void> {
    this.logger.log('Processing weekly report job');
    const deviceTokens = await this.em.find(
      DeviceToken,
      { isActive: true },
      { populate: ['user'] },
    );
    const userIds = [...new Set(deviceTokens.map((dt) => dt.user.id))];

    const notifications = [];
    for (const userId of userIds) {
      const canSend = await this.preferenceService.canSendNotification(
        userId,
        'weeklyReports',
      );
      if (canSend) {
        notifications.push({
          userId,
          title: 'Weekly Report Ready',
          body: 'Your weekly financial summary is now available',
          category: NotificationCategory.REPORT,
          data: { type: 'report', period: 'weekly', screen: 'Reports' },
          badge: 1,
        });
      }
    }
    if (notifications.length > 0) {
      await this.notificationsService.sendBatchNotifications(notifications);
    }
  }
}
