import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EntityManager } from '@mikro-orm/core';
import { NotificationsService } from './notifications.service';
import { NotificationPreferenceService } from './notification-preference.service';
import { User } from '../entities/user.entity';
import { DeviceToken } from '../entities/device-token.entity';

@Injectable()
export class NotificationScheduler {
  private readonly logger = new Logger(NotificationScheduler.name);

  constructor(
    private readonly em: EntityManager,
    private readonly notificationsService: NotificationsService,
    private readonly preferenceService: NotificationPreferenceService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async sendDailyReminders() {
    this.logger.log('Starting daily reminders job');

    try {
      const deviceTokens = await this.em.find(
        DeviceToken,
        {
          isActive: true,
        },
        {
          populate: ['user'],
        },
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
            userId: userId,
            title: 'Daily Reminder',
            body: "Don't forget to track your expenses today!",
            category: 'reminder' as any,
            data: {
              type: 'reminder',
              screen: 'AddTransaction',
            },
          });
        }
      }

      if (notifications.length > 0) {
        await this.notificationsService.sendBatchNotifications(notifications);
        this.logger.log(`Sent ${notifications.length} daily reminders`);
      }
    } catch (error) {
      this.logger.error('Error sending daily reminders:', error);
    }
  }

  @Cron(CronExpression.MONDAY_TO_FRIDAY_AT_10AM)
  async sendWeeklyReports() {
    const today = new Date().getDay();
    if (today !== 1) return;

    this.logger.log('Starting weekly reports job');

    try {
      const deviceTokens = await this.em.find(
        DeviceToken,
        {
          isActive: true,
        },
        {
          populate: ['user'],
        },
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
            userId: userId,
            title: 'Weekly Report Ready',
            body: 'Your weekly financial summary is now available',
            category: 'report' as any,
            data: {
              type: 'report',
              period: 'weekly',
              screen: 'Reports',
            },
            badge: 1,
          });
        }
      }

      if (notifications.length > 0) {
        await this.notificationsService.sendBatchNotifications(notifications);
        this.logger.log(`Sent ${notifications.length} weekly reports`);
      }
    } catch (error) {
      this.logger.error('Error sending weekly reports:', error);
    }
  }
}
