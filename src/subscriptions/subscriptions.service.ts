import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository, EntityManager } from '@mikro-orm/postgresql';
import { Plan } from '../entities/plan.entity';
import {
  Subscription,
  SubscriptionStatus,
} from '../entities/subscription.entity';
import { User } from '../entities/user.entity';

const RC_PRO_ENTITLEMENT_ID = 'Maal Pro';

interface RcEntitlement {
  expires_date: string | null;
  purchase_date: string | null;
  product_identifier: string;
}

interface RcSubscriberResponse {
  subscriber?: {
    entitlements?: Record<string, RcEntitlement>;
  };
}

@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    @InjectRepository(Plan)
    private readonly planRepository: EntityRepository<Plan>,
    @InjectRepository(Subscription)
    private readonly subscriptionRepository: EntityRepository<Subscription>,
    private readonly em: EntityManager,
  ) {}

  async createPlan(
    name: string,
    price: number,
    ocrLimit: number,
    voiceLimit: number,
    durationDays: number,
  ): Promise<Plan> {
    const plan = new Plan(name, price, ocrLimit, voiceLimit, durationDays);
    await this.em.persistAndFlush(plan);
    return plan;
  }

  async getPlans(): Promise<Plan[]> {
    return this.planRepository.findAll();
  }

  async getCurrentSubscription(userId: string): Promise<Subscription | null> {
    return this.subscriptionRepository.findOne(
      {
        user: { id: userId },
        status: SubscriptionStatus.ACTIVE,
      },
      { populate: ['plan'] },
    );
  }

  async subscribe(
    user: User,
    planId: string,
    autoRenew: boolean = true,
  ): Promise<Subscription> {
    const plan = await this.planRepository.findOne(planId);
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    const currentSubscription = await this.getCurrentSubscription(user.id);
    if (currentSubscription) {
      currentSubscription.status = SubscriptionStatus.CANCELED;
      currentSubscription.autoRenew = false;
    }

    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(startDate.getDate() + plan.durationDays);

    const subscription = new Subscription(user, plan, startDate, endDate);
    subscription.autoRenew = autoRenew;

    await this.em.persistAndFlush(subscription);
    return subscription;
  }

  async findPlanByRcProductId(rcProductId: string): Promise<Plan | null> {
    const plans = await this.planRepository.findAll();
    const lower = rcProductId.toLowerCase();
    return (
      plans.find((p) => p.name.toLowerCase().includes(lower)) ?? null
    );
  }

  async subscribeWithDates(
    user: User,
    planId: string,
    startDate: Date,
    endDate: Date,
    autoRenew: boolean,
    rcMeta?: {
      transactionId?: string;
      productId?: string;
      provider?: string;
    },
  ): Promise<Subscription> {
    const plan = await this.planRepository.findOne(planId);
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    const currentSubscription = await this.getCurrentSubscription(user.id);
    if (currentSubscription) {
      currentSubscription.status = SubscriptionStatus.CANCELED;
      currentSubscription.autoRenew = false;
    }

    const subscription = new Subscription(user, plan, startDate, endDate);
    subscription.autoRenew = autoRenew;
    subscription.lastRcEventAt = startDate;

    if (rcMeta) {
      subscription.rcTransactionId = rcMeta.transactionId;
      subscription.rcProductId = rcMeta.productId;
      subscription.rcProvider = rcMeta.provider;
    }

    await this.em.persistAndFlush(subscription);
    return subscription;
  }

  async cancelSubscription(userId: string): Promise<void> {
    const subscription = await this.getCurrentSubscription(userId);
    if (!subscription) {
      throw new NotFoundException('No active subscription found');
    }

    subscription.autoRenew = false;

    await this.em.flush();
  }

  async checkLimit(userId: string, type: 'ocr' | 'voice'): Promise<boolean> {
    const subscription = await this.getCurrentSubscription(userId);
    if (!subscription) {
      return false;
    }

    if (type === 'ocr') {
      return subscription.ocrUsage < subscription.plan.ocrLimit;
    } else {
      return subscription.voiceUsage < subscription.plan.voiceLimit;
    }
  }

  async incrementUsage(userId: string, type: 'ocr' | 'voice'): Promise<void> {
    const subscription = await this.getCurrentSubscription(userId);
    if (!subscription) {
      throw new NotFoundException('No active subscription found');
    }

    if (type === 'ocr') {
      subscription.ocrUsage++;
    } else {
      subscription.voiceUsage++;
    }

    await this.em.flush();
  }

  async syncWithRevenueCat(
    user: User,
    rcSecretKey: string,
  ): Promise<void> {
    if (!rcSecretKey) return; // not configured in dev

    const res = await fetch(
      `https://api.revenuecat.com/v1/subscribers/${user.id}`,
      { headers: { Authorization: `Bearer ${rcSecretKey}` } },
    );

    if (!res.ok) {
      this.logger.warn({
        msg: 'RC subscriber fetch failed',
        status: res.status,
        userId: user.id,
      });
      return;
    }

    const data = (await res.json()) as RcSubscriberResponse;
    const entitlement = data.subscriber?.entitlements?.[RC_PRO_ENTITLEMENT_ID];
    if (!entitlement) return;

    const expiresDate = entitlement.expires_date
      ? new Date(entitlement.expires_date)
      : null;
    const purchaseDate = entitlement.purchase_date
      ? new Date(entitlement.purchase_date)
      : null;

    // Only act if entitlement is currently active
    if (!expiresDate || !purchaseDate || expiresDate <= new Date()) return;

    // Staleness: skip if we already have a subscription from this purchase
    const currentSub = await this.getCurrentSubscription(user.id);
    if (currentSub && purchaseDate <= currentSub.startDate) return;

    const plan = await this.findPlanByRcProductId(
      entitlement.product_identifier,
    );
    if (!plan) {
      this.logger.warn({
        msg: 'RC sync: no matching plan',
        userId: user.id,
        productId: entitlement.product_identifier,
      });
      return;
    }

    await this.subscribeWithDates(user, plan.id, purchaseDate, expiresDate, false, {
      productId: entitlement.product_identifier,
      provider: 'revenuecat',
    });
  }

  async renewSubscription(subscription: Subscription): Promise<void> {
    if (!subscription.autoRenew) {
      return;
    }

    const plan = subscription.plan;
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(startDate.getDate() + plan.durationDays);

    subscription.status = SubscriptionStatus.EXPIRED;

    const newSubscription = new Subscription(
      subscription.user,
      plan,
      startDate,
      endDate,
    );
    newSubscription.autoRenew = true;

    this.em.persist(newSubscription);
    await this.em.flush();
  }
}
