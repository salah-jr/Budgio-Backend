import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { NotificationsService } from './notifications.service.js';
import { DeviceToken } from '../entities/device-token.entity.js';
import { Transaction } from '../entities/transaction.entity.js';
import { User } from '../entities/user.entity.js';
import { NotificationPreferenceService } from './notification-preference.service.js';
import { NotificationCategory } from '../entities/notification-history.entity.js';
import {
  getDailyReminder,
  getNoSpendingNotification,
  getMonthlyReportNotification,
  type SupportedLanguage,
} from './notification-content.js';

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
      case 'no-spending-check':
        return this.handleNoSpendingCheck(job);
      case 'monthly-report':
        return this.handleMonthlyReport(job);
      case 'weekly-report':
        return this.handleWeeklyReport(job);
      default:
        this.logger.warn(`Unknown job type: ${job.name}`);
    }
  }

  /**
   * Handle daily reminders with rotating creative messages
   */
  async handleDailyReminder(_job: Job): Promise<void> {
    this.logger.log('Processing daily reminder job');

    const deviceTokens = await this.em.find(
      DeviceToken,
      { isActive: true },
      { populate: ['user'] },
    );

    const userMap = new Map<string, User>();
    for (const dt of deviceTokens) {
      if (!userMap.has(dt.user.id)) {
        userMap.set(dt.user.id, dt.user);
      }
    }

    const notifications = [];
    for (const [userId, user] of userMap) {
      const canSend = await this.preferenceService.canSendNotification(
        userId,
        'dailyReminders',
      );

      if (canSend) {
        const language = (user.language || 'en') as SupportedLanguage;
        const content = getDailyReminder(language);

        notifications.push({
          userId,
          title: content.title,
          body: content.body,
          category: NotificationCategory.REMINDER,
          data: { type: 'reminder', screen: 'AddTransaction' },
        });
      }
    }

    if (notifications.length > 0) {
      await this.notificationsService.sendBatchNotifications(notifications);
      this.logger.log(`Sent ${notifications.length} daily reminders`);
    }
  }

  /**
   * Handle no-spending check - notify users with no transactions today
   */
  async handleNoSpendingCheck(_job: Job): Promise<void> {
    this.logger.log('Processing no-spending check job');

    const deviceTokens = await this.em.find(
      DeviceToken,
      { isActive: true },
      { populate: ['user'] },
    );

    const userMap = new Map<string, User>();
    for (const dt of deviceTokens) {
      if (!userMap.has(dt.user.id)) {
        userMap.set(dt.user.id, dt.user);
      }
    }

    // Get today's date range (start and end of day in UTC)
    const now = new Date();
    const startOfDay = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000 - 1);

    const notifications = [];

    for (const [userId, user] of userMap) {
      const canSend = await this.preferenceService.canSendNotification(
        userId,
        'dailyReminders',
      );

      if (!canSend) continue;

      const transactionCount = await this.em.count(Transaction, {
        user: { id: userId },
        date: { $gte: startOfDay, $lte: endOfDay },
      });

      if (transactionCount === 0) {
        const language = (user.language || 'en') as SupportedLanguage;
        const content = getNoSpendingNotification(language);

        notifications.push({
          userId,
          title: content.title,
          body: content.body,
          category: NotificationCategory.REMINDER,
          data: { type: 'no-spending', screen: 'AddTransaction' },
        });
      }
    }

    if (notifications.length > 0) {
      await this.notificationsService.sendBatchNotifications(notifications);
      this.logger.log(`Sent ${notifications.length} no-spending notifications`);
    }
  }

  /**
   * Handle monthly report ready notification
   */
  async handleMonthlyReport(_job: Job): Promise<void> {
    this.logger.log('Processing monthly report notification job');

    const deviceTokens = await this.em.find(
      DeviceToken,
      { isActive: true },
      { populate: ['user'] },
    );

    const userMap = new Map<string, User>();
    for (const dt of deviceTokens) {
      if (!userMap.has(dt.user.id)) {
        userMap.set(dt.user.id, dt.user);
      }
    }

    const notifications = [];
    for (const [userId, user] of userMap) {
      const canSend = await this.preferenceService.canSendNotification(
        userId,
        'weeklyReports',
      );

      if (canSend) {
        const language = (user.language || 'en') as SupportedLanguage;
        const content = getMonthlyReportNotification(language);

        notifications.push({
          userId,
          title: content.title,
          body: content.body,
          category: NotificationCategory.REPORT,
          data: { type: 'report', period: 'monthly', screen: 'Reports' },
          badge: 1,
        });
      }
    }

    if (notifications.length > 0) {
      await this.notificationsService.sendBatchNotifications(notifications);
      this.logger.log(
        `Sent ${notifications.length} monthly report notifications`,
      );
    }
  }

  /**
   * Handle weekly report notification
   */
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
      this.logger.log(`Sent ${notifications.length} weekly report notifications`);
    }
  }
}
