import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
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
    private readonly configService: ConfigService,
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

  @Cron('0 */6 * * *')
  async reconcileRevenueCatSubscriptions() {
    const rcSecretKey =
      this.configService.get<string>('REVENUECAT_SECRET_KEY') ?? '';
    if (!rcSecretKey) {
      return;
    }

    this.logger.log('Running RevenueCat reconciliation job...');

    const revenueCatSubs = await this.subscriptionRepository.find(
      {
        rcProvider: 'revenuecat',
        status: SubscriptionStatus.ACTIVE,
      },
      { populate: ['user'] },
    );

    const users = new Map(revenueCatSubs.map((sub) => [sub.user.id, sub.user]));

    let synced = 0;
    for (const user of users.values()) {
      try {
        await this.subscriptionsService.syncWithRevenueCat(user, rcSecretKey);
        synced++;
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown error';
        this.logger.warn(
          `RevenueCat reconciliation failed for user ${user.id}: ${errorMessage}`,
        );
      }
    }

    this.logger.log(
      `RevenueCat reconciliation completed. Synced ${synced}/${users.size} users.`,
    );
  }
}
