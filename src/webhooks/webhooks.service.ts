import * as crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EntityManager } from '@mikro-orm/postgresql';
import { LockMode, QueryResult } from '@mikro-orm/core';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { UsersService } from '../users/users.service';
import { User } from '../entities/user.entity';
import { SubscriptionStatus } from '../entities/subscription.entity';

interface RcEvent {
  id: string;
  type: string;
  app_user_id: string;
  product_id?: string;
  transaction_id?: string;
  expiration_at_ms?: number;
  purchased_at_ms?: number;
  event_timestamp_ms?: number;
}

interface RcWebhookBody {
  event?: RcEvent;
  api_version?: string;
}

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    private readonly em: EntityManager,
    private readonly configService: ConfigService,
    private readonly subscriptionsService: SubscriptionsService,
    private readonly usersService: UsersService,
  ) {}

  verifySecret(header: string | undefined): void {
    const secret = this.configService.get<string>('REVENUECAT_WEBHOOK_SECRET');
    if (!secret) return; // skip in dev/test when not configured

    const incoming = (header ?? '').trim();
    const expected = secret.trim();

    if (!incoming) throw new UnauthorizedException();

    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(incoming, 'utf8');
    const maxLen = Math.max(a.length, b.length);
    const aPadded = Buffer.concat([a, Buffer.alloc(maxLen - a.length)]);
    const bPadded = Buffer.concat([b, Buffer.alloc(maxLen - b.length)]);
    const match =
      crypto.timingSafeEqual(aPadded, bPadded) && a.length === b.length;

    if (!match) throw new UnauthorizedException();
  }

  async processRevenueCatEvent(
    body: Record<string, unknown>,
    authHeader: string | undefined,
  ): Promise<void> {
    this.verifySecret(authHeader);

    const rcBody = body as RcWebhookBody;
    const event = rcBody.event;

    if (!event) {
      this.logger.warn({ msg: 'RC webhook received with no event field', body });
      return;
    }

    const rcEventId = event.id;
    const eventType = event.type;
    const appUserId = event.app_user_id;
    const productId = event.product_id;

    // --- Idempotency: atomic INSERT ... ON CONFLICT DO NOTHING ---
    const result = await this.em.getConnection().execute(
      `INSERT INTO webhook_events (id, rc_event_id, event_type, app_user_id, product_id, processed_at, raw_payload, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, NOW(), ?, NOW(), NOW())
       ON CONFLICT (rc_event_id) DO NOTHING`,
      [
        uuidv4(),
        rcEventId,
        eventType,
        appUserId,
        productId ?? null,
        JSON.stringify(body),
      ],
    ) as QueryResult;

    if (result.affectedRows === 0) {
      this.logger.log({
        msg: 'RC webhook duplicate — already processed',
        rcEventId,
        eventType,
      });
      return;
    }

    // --- User lookup ---
    const user = await this.usersService.findById(appUserId);
    if (!user) {
      this.logger.warn({
        msg: 'RC webhook: user not found',
        rcEventId,
        eventType,
        appUserId,
        productId,
      });
      return;
    }

    // --- Per-user pessimistic lock to serialize concurrent events ---
    await this.em.findOne(User, { id: appUserId }, { lockMode: LockMode.PESSIMISTIC_WRITE });

    await this.handleEvent(user, event);
  }

  private async handleEvent(user: User, event: RcEvent): Promise<void> {
    const { id: rcEventId, type: eventType, product_id: productId } = event;

    switch (eventType) {
      case 'INITIAL_PURCHASE':
      case 'RENEWAL':
        await this.handlePurchase(user, event);
        break;

      case 'CANCELLATION':
        await this.handleCancellation(user, event);
        break;

      case 'EXPIRATION':
        await this.handleExpiration(user, event);
        break;

      case 'BILLING_ISSUE':
        await this.handleBillingIssue(user, event);
        break;

      case 'REFUND':
        await this.handleRefund(user, event);
        break;

      case 'PRODUCT_CHANGE':
        await this.handleProductChange(user, event);
        break;

      default:
        this.logger.warn({
          msg: 'RC webhook: unhandled event type',
          rcEventId,
          eventType,
          appUserId: user.id,
          productId,
        });
    }
  }

  private async handlePurchase(user: User, event: RcEvent): Promise<void> {
    const {
      purchased_at_ms,
      expiration_at_ms,
      transaction_id,
      product_id,
    } = event;

    if (!purchased_at_ms || !expiration_at_ms) {
      this.logger.warn({
        msg: 'RC webhook PURCHASE missing timestamps',
        rcEventId: event.id,
        appUserId: user.id,
      });
      return;
    }

    const startDate = new Date(purchased_at_ms);
    const endDate = new Date(expiration_at_ms);

    // Staleness check: skip if out-of-order
    const currentSub = await this.subscriptionsService.getCurrentSubscription(user.id);
    if (currentSub && startDate <= currentSub.startDate) {
      this.logger.log({
        msg: 'RC webhook PURCHASE skipped — out-of-order',
        rcEventId: event.id,
        appUserId: user.id,
        purchasedAt: startDate,
        currentSubStartDate: currentSub.startDate,
      });
      return;
    }

    // Find the Pro plan matching this product
    const plan = product_id
      ? await this.subscriptionsService.findPlanByRcProductId(product_id)
      : null;

    if (!plan) {
      this.logger.warn({
        msg: 'RC webhook PURCHASE: no matching plan found',
        rcEventId: event.id,
        appUserId: user.id,
        productId: product_id,
      });
      return;
    }

    await this.subscriptionsService.subscribeWithDates(
      user,
      plan.id,
      startDate,
      endDate,
      false, // RC manages renewal
      {
        transactionId: transaction_id,
        productId: product_id,
        provider: 'revenuecat',
      },
    );
  }

  private async handleCancellation(user: User, event: RcEvent): Promise<void> {
    const eventTs = event.event_timestamp_ms;
    const currentSub = await this.subscriptionsService.getCurrentSubscription(user.id);

    if (!currentSub) return;

    if (this.isStaleLifecycleEvent(currentSub.lastRcEventAt, eventTs)) {
      this.logger.log({
        msg: 'RC webhook CANCELLATION skipped — stale',
        rcEventId: event.id,
        appUserId: user.id,
      });
      return;
    }

    currentSub.autoRenew = false;
    if (eventTs) currentSub.lastRcEventAt = new Date(eventTs);
    await this.em.flush();
  }

  private async handleExpiration(user: User, event: RcEvent): Promise<void> {
    const eventTs = event.event_timestamp_ms;
    const currentSub = await this.subscriptionsService.getCurrentSubscription(user.id);

    if (!currentSub) return;

    if (this.isStaleLifecycleEvent(currentSub.lastRcEventAt, eventTs)) {
      this.logger.log({
        msg: 'RC webhook EXPIRATION skipped — stale',
        rcEventId: event.id,
        appUserId: user.id,
      });
      return;
    }

    currentSub.status = SubscriptionStatus.EXPIRED;
    if (eventTs) currentSub.lastRcEventAt = new Date(eventTs);
    await this.em.flush();
  }

  private async handleBillingIssue(user: User, event: RcEvent): Promise<void> {
    const eventTs = event.event_timestamp_ms;
    const currentSub = await this.subscriptionsService.getCurrentSubscription(user.id);

    if (!currentSub) return;

    if (this.isStaleLifecycleEvent(currentSub.lastRcEventAt, eventTs)) {
      this.logger.log({
        msg: 'RC webhook BILLING_ISSUE skipped — stale',
        rcEventId: event.id,
        appUserId: user.id,
      });
      return;
    }

    // Grace period — only disable auto-renew, do NOT revoke access
    currentSub.autoRenew = false;
    if (eventTs) currentSub.lastRcEventAt = new Date(eventTs);
    await this.em.flush();
  }

  private async handleRefund(user: User, event: RcEvent): Promise<void> {
    const eventTs = event.event_timestamp_ms;
    const currentSub = await this.subscriptionsService.getCurrentSubscription(user.id);

    if (!currentSub) return;

    if (this.isStaleLifecycleEvent(currentSub.lastRcEventAt, eventTs)) {
      this.logger.log({
        msg: 'RC webhook REFUND skipped — stale',
        rcEventId: event.id,
        appUserId: user.id,
      });
      return;
    }

    currentSub.status = SubscriptionStatus.CANCELED;
    currentSub.autoRenew = false;
    if (eventTs) currentSub.lastRcEventAt = new Date(eventTs);
    await this.em.flush();
  }

  private async handleProductChange(user: User, event: RcEvent): Promise<void> {
    const { product_id, event_timestamp_ms: eventTs } = event;
    const currentSub = await this.subscriptionsService.getCurrentSubscription(user.id);

    if (!currentSub) return;

    if (this.isStaleLifecycleEvent(currentSub.lastRcEventAt, eventTs)) {
      this.logger.log({
        msg: 'RC webhook PRODUCT_CHANGE skipped — stale',
        rcEventId: event.id,
        appUserId: user.id,
      });
      return;
    }

    if (product_id) currentSub.rcProductId = product_id;
    if (eventTs) currentSub.lastRcEventAt = new Date(eventTs);
    await this.em.flush();
  }

  private isStaleLifecycleEvent(
    lastRcEventAt: Date | undefined,
    eventTimestampMs: number | undefined,
  ): boolean {
    if (!lastRcEventAt || !eventTimestampMs) return false;
    return new Date(eventTimestampMs) <= lastRcEventAt;
  }
}
