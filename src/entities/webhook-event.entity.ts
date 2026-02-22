import { Entity, Index, Property, types, Unique } from '@mikro-orm/core';
import { BaseEntity } from './base.entity';

@Entity({ tableName: 'webhook_events' })
export class WebhookEvent extends BaseEntity {
  @Property()
  @Unique()
  rcEventId: string;

  @Property()
  eventType: string;

  @Property()
  appUserId: string;

  @Property({ nullable: true })
  productId?: string;

  @Property({ type: types.datetime })
  processedAt: Date;

  @Property({ type: types.json })
  rawPayload: Record<string, unknown>;

  constructor(
    rcEventId: string,
    eventType: string,
    appUserId: string,
    processedAt: Date,
    rawPayload: Record<string, unknown>,
    productId?: string,
  ) {
    super();
    this.rcEventId = rcEventId;
    this.eventType = eventType;
    this.appUserId = appUserId;
    this.processedAt = processedAt;
    this.rawPayload = rawPayload;
    this.productId = productId;
  }
}
