import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository, EntityManager } from '@mikro-orm/postgresql';
import {
  Subscription,
  SubscriptionStatus,
} from '../entities/subscription.entity';
import { SubscriptionsService } from './subscriptions.service';

@Injectable()
export class SubscriptionsScheduler {
  private readonly logger = new Logger(SubscriptionsScheduler.name);

  constructor(
    @InjectRepository(Subscription)
    private readonly subscriptionRepository: EntityRepository<Subscription>,
    private readonly subscriptionsService: SubscriptionsService,
    private readonly em: EntityManager,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleDailySubscriptionTasks() {
    this.logger.log('Running daily subscription tasks...');

    const now = new Date();
    const threeDaysFromNow = new Date();
    threeDaysFromNow.setDate(now.getDate() + 3);

    const expiringSoon = await this.subscriptionRepository.find(
      {
        status: SubscriptionStatus.ACTIVE,
        endDate: {
          $gte: threeDaysFromNow,
          $lt: new Date(threeDaysFromNow.getTime() + 24 * 60 * 60 * 1000),
        },
      },
      { populate: ['user', 'plan'] },
    );

    for (const sub of expiringSoon) {
      this.logger.log(
        `Reminder: Subscription for user ${sub.user.email} (Plan: ${sub.plan.name}) expires on ${sub.endDate.toISOString()}. Auto-renew: ${sub.autoRenew}`,
      );
      // TODO: Send notification (email, push)
    }

    const expiringToday = await this.subscriptionRepository.find(
      {
        status: SubscriptionStatus.ACTIVE,
        endDate: {
          $lte: now,
        },
      },
      { populate: ['user', 'plan'] },
    );

    for (const sub of expiringToday) {
      if (sub.autoRenew) {
        this.logger.log(
          `Renewing subscription for user ${sub.user.email} (Plan: ${sub.plan.name})`,
        );
        try {
          await this.subscriptionsService.renewSubscription(sub);
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : 'Unknown error';
          this.logger.error(
            `Failed to renew subscription for user ${sub.user.email}: ${errorMessage}`,
          );
        }
      } else {
        this.logger.log(
          `Expiring subscription for user ${sub.user.email} (Plan: ${sub.plan.name})`,
        );
        sub.status = SubscriptionStatus.EXPIRED;
        await this.em.flush();
      }
    }

    this.logger.log('Daily subscription tasks completed.');
  }
}
