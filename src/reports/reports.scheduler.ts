import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ReportsService } from './reports.service';
import { EntityManager } from '@mikro-orm/core';
import { User } from '../entities/user.entity';

@Injectable()
export class ReportsScheduler {
  private readonly logger = new Logger(ReportsScheduler.name);

  constructor(
    private readonly reportsService: ReportsService,
    private readonly em: EntityManager,
  ) {}

  @Cron(CronExpression.EVERY_WEEK)
  async generateWeeklyReports() {
    this.logger.log('Generating weekly reports for all users...');

    const users = await this.em.find(User, {});
    const today = new Date();
    const lastWeekDate = new Date(today);
    lastWeekDate.setDate(lastWeekDate.getDate() - 7);

    for (const user of users) {
      try {
        this.logger.log(`Generating weekly report for user ${user.id}`);
        const report = await this.reportsService.generateWeeklyReport(
          user.id,
          lastWeekDate,
        );
        await this.reportsService.generateWeeklyInsights(
          user.id,
          report.weekStartDate.toISOString(),
        );
      } catch (error) {
        this.logger.error(
          `Failed to generate weekly report for user ${user.id}`,
          error,
        );
      }
    }

    this.logger.log('Weekly reports generation complete.');
  }
}
