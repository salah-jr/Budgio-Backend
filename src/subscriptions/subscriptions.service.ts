import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository, EntityManager } from '@mikro-orm/postgresql';
import { Plan } from '../entities/plan.entity';
import {
  Subscription,
  SubscriptionStatus,
} from '../entities/subscription.entity';
import { User } from '../entities/user.entity';

const RC_PRO_ENTITLEMENT_ID = 'Maal Pro';
const DEFAULT_RC_OCR_LIMIT = 100;
const DEFAULT_RC_VOICE_LIMIT = 100;
const DEFAULT_RC_PRICE = 0;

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
    private readonly configService: ConfigService,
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
    rcProductId?: string,
  ): Promise<Plan> {
    const plan = new Plan(name, price, ocrLimit, voiceLimit, durationDays);
    plan.rcProductId = rcProductId;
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
    return this.planRepository.findOne({ rcProductId });
  }

  private inferDurationDaysFromProductId(productId: string): number {
    const id = productId.toLowerCase();

    if (id.includes('year')) return 365;
    if (id.includes('week')) return 7;
    if (id.includes('day')) return 1;

    return 30;
  }

  async ensurePlanForRevenueCatProduct(rcProductId: string): Promise<Plan> {
    const normalizedProductId = rcProductId.trim();
    if (!normalizedProductId) {
      throw new Error('RevenueCat product ID is required');
    }

    const existingByRcProduct = await this.findPlanByRcProductId(
      normalizedProductId,
    );
    if (existingByRcProduct) {
      return existingByRcProduct;
    }

    const existingByName = await this.planRepository.findOne({
      name: normalizedProductId,
    });
    if (existingByName) {
      existingByName.rcProductId = normalizedProductId;
      await this.em.flush();
      return existingByName;
    }

    const plan = new Plan(
      normalizedProductId,
      DEFAULT_RC_PRICE,
      DEFAULT_RC_OCR_LIMIT,
      DEFAULT_RC_VOICE_LIMIT,
      this.inferDurationDaysFromProductId(normalizedProductId),
    );
    plan.rcProductId = normalizedProductId;
    await this.em.persistAndFlush(plan);

    this.logger.log({
      msg: 'Created local plan from RevenueCat product',
      rcProductId: normalizedProductId,
      planId: plan.id,
    });

    return plan;
  }

  async syncConfiguredRevenueCatPlans(
    productIds: string[],
  ): Promise<{ total: number; linked: number; created: number }> {
    const normalized = [...new Set(productIds.map((id) => id.trim()))].filter(
      Boolean,
    );

    let linked = 0;
    let created = 0;

    for (const productId of normalized) {
      const existing = await this.findPlanByRcProductId(productId);
      if (existing) {
        linked++;
        continue;
      }

      const byName = await this.planRepository.findOne({ name: productId });
      if (byName) {
        byName.rcProductId = productId;
        await this.em.flush();
        linked++;
        continue;
      }

      await this.ensurePlanForRevenueCatProduct(productId);
      created++;
    }

    return {
      total: normalized.length,
      linked,
      created,
    };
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

    const entitlementId =
      this.configService.get<string>('REVENUECAT_ENTITLEMENT_ID') ||
      RC_PRO_ENTITLEMENT_ID;

    const data = (await res.json()) as RcSubscriberResponse;
    const entitlement = data.subscriber?.entitlements?.[entitlementId];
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

    const plan = await this.ensurePlanForRevenueCatProduct(
      entitlement.product_identifier,
    );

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
