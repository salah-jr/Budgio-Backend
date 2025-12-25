import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EntityManager } from '@mikro-orm/core';
import { NotificationsQueueService } from './notifications.queue.service';
import { NotificationPreferenceService } from './notification-preference.service';

@Injectable()
export class NotificationScheduler {
  private readonly logger = new Logger(NotificationScheduler.name);

  constructor(
    private readonly notificationsQueue: NotificationsQueueService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async sendDailyReminders() {
    this.logger.log('Starting daily reminders job');

    try {
      await this.notificationsQueue.enqueueDailyReminder();
      this.logger.log('Enqueued daily reminder job');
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
      await this.notificationsQueue.enqueueWeeklyReport();
      this.logger.log('Enqueued weekly report job');
    } catch (error) {
      this.logger.error('Error sending weekly reports:', error);
    }
  }
}
