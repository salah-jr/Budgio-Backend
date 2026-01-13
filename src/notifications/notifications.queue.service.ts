import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';

/**
 * Notification Queue Service
 * 
 * Jobs:
 * - daily-reminder: every day at 7:00 PM (rotating messages to track expenses)
 * - no-spending-check: every day at midnight (notify users with no transactions)
 * - monthly-report: 1st of each month at 9:00 AM
 * - weekly-report: every Monday at 10:00 AM
 */
@Injectable()
export class NotificationsQueueService implements OnModuleInit {
  private readonly logger = new Logger(NotificationsQueueService.name);

  constructor(
    @InjectQueue('notifications') private readonly queue: Queue,
  ) { }

  async onModuleInit(): Promise<void> {
    await this.ensureRepeatableJobs();
  }

  async enqueueDailyReminder(): Promise<void> {
    await this.queue.add('daily-reminder', {}, { removeOnComplete: true });
  }

  async enqueueNoSpendingCheck(): Promise<void> {
    await this.queue.add('no-spending-check', {}, { removeOnComplete: true });
  }

  async enqueueMonthlyReport(): Promise<void> {
    await this.queue.add('monthly-report', {}, { removeOnComplete: true });
  }

  async enqueueWeeklyReport(): Promise<void> {
    await this.queue.add('weekly-report', {}, { removeOnComplete: true });
  }

  private async ensureRepeatableJobs(): Promise<void> {
    try {
      // Daily reminders at 7 PM
      await this.queue.add(
        'daily-reminder',
        {},
        {
          repeat: { pattern: '0 19 * * *' },
          removeOnComplete: true,
        },
      );

      // No spending check at midnight
      await this.queue.add(
        'no-spending-check',
        {},
        {
          repeat: { pattern: '0 0 * * *' },
          removeOnComplete: true,
        },
      );

      // Monthly report on 1st of month at 9 AM
      await this.queue.add(
        'monthly-report',
        {},
        {
          repeat: { pattern: '0 9 1 * *' },
          removeOnComplete: true,
        },
      );

      // Weekly report on Monday at 10 AM
      await this.queue.add(
        'weekly-report',
        {},
        {
          repeat: { pattern: '0 10 * * 1' },
          removeOnComplete: true,
        },
      );

      this.logger.log('Repeatable notification jobs registered');
    } catch (err) {
      this.logger.error('Failed to register repeatable jobs', err);
    }
  }
}
