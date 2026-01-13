import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { NotificationsQueueService } from './notifications.queue.service.js';

@Injectable()
export class NotificationScheduler {
  private readonly logger = new Logger(NotificationScheduler.name);

  constructor(
    private readonly notificationsQueue: NotificationsQueueService,
  ) { }

  /**
   * Daily reminders at 7 PM (19:00) server time
   * Sends rotating creative messages to remind users to log expenses
   */
  @Cron('0 19 * * *')
  async sendDailyReminders() {
    this.logger.log('Starting daily reminders job at 7 PM');

    try {
      await this.notificationsQueue.enqueueDailyReminder();
      this.logger.log('Enqueued daily reminder job');
    } catch (error) {
      this.logger.error('Error sending daily reminders:', error);
    }
  }

  /**
   * No spending check at midnight (00:00) server time
   * Notifies users who haven't logged any expenses today
   */
  @Cron('0 0 * * *')
  async sendNoSpendingCheck() {
    this.logger.log('Starting no-spending check job at midnight');

    try {
      await this.notificationsQueue.enqueueNoSpendingCheck();
      this.logger.log('Enqueued no-spending check job');
    } catch (error) {
      this.logger.error('Error sending no-spending check:', error);
    }
  }

  /**
   * Monthly report notification on 1st of each month at 9 AM
   */
  @Cron('0 9 1 * *')
  async sendMonthlyReportNotification() {
    this.logger.log('Starting monthly report notification job');

    try {
      await this.notificationsQueue.enqueueMonthlyReport();
      this.logger.log('Enqueued monthly report notification job');
    } catch (error) {
      this.logger.error('Error sending monthly report notification:', error);
    }
  }

  /**
   * Weekly reports every Monday at 10 AM
   */
  @Cron('0 10 * * 1')
  async sendWeeklyReports() {
    this.logger.log('Starting weekly reports job');

    try {
      await this.notificationsQueue.enqueueWeeklyReport();
      this.logger.log('Enqueued weekly report job');
    } catch (error) {
      this.logger.error('Error sending weekly reports:', error);
    }
  }
}
