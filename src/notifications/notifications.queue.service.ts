import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
/**
 * Jobs:
 * - daily-reminder: every day at 9:00 AM
 * - weekly-report: every Monday at 10:00 AM
 */
@Injectable()
export class NotificationsQueueService implements OnModuleInit {
  private readonly logger = new Logger(NotificationsQueueService.name);
  constructor(@InjectQueue('notifications') private readonly queue: Queue) {}

  async onModuleInit(): Promise<void> {
    await this.ensureRepeatableJobs();
  }

  async enqueueDailyReminder(): Promise<void> {
    await this.queue.add('daily-reminder', {}, { removeOnComplete: true });
  }

  async enqueueWeeklyReport(): Promise<void> {
    await this.queue.add('weekly-report', {}, { removeOnComplete: true });
  }

  private async ensureRepeatableJobs(): Promise<void> {
    try {
      await this.queue.add(
        'daily-reminder',
        {},
        {
          repeat: { pattern: '0 9 * * *' },
          removeOnComplete: true,
        },
      );
      await this.queue.add(
        'weekly-report',
        {},
        {
          repeat: { pattern: '0 10 * * 1' },
          removeOnComplete: true,
        },
      );
      this.logger.log('Repeatable reminder jobs registered');
    } catch (err) {
      this.logger.error('Failed to register repeatable jobs', err);
    }
  }
}
