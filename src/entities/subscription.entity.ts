import { Entity, Index, Property, ManyToOne, Enum, types } from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';
import { Plan } from './plan.entity';

export enum SubscriptionStatus {
  ACTIVE = 'active',
  EXPIRED = 'expired',
  CANCELED = 'canceled',
}

@Entity({ tableName: 'subscriptions' })
export class Subscription extends BaseEntity {
  @ManyToOne(() => User)
  user!: User;

  @ManyToOne(() => Plan)
  plan!: Plan;

  @Enum(() => SubscriptionStatus)
  status: SubscriptionStatus = SubscriptionStatus.ACTIVE;

  @Property({ default: false })
  autoRenew: boolean = false;

  @Property({ type: types.datetime })
  startDate: Date;

  @Property({ type: types.datetime })
  endDate: Date;

  @Property({ default: 0 })
  ocrUsage: number = 0;

  @Property({ default: 0 })
  voiceUsage: number = 0;

  @Property({ nullable: true })
  @Index()
  rcTransactionId?: string;

  @Property({ nullable: true })
  rcProductId?: string;

  @Property({ nullable: true })
  rcProvider?: string;

  @Property({ type: types.datetime, nullable: true })
  lastRcEventAt?: Date;

  constructor(user: User, plan: Plan, startDate: Date, endDate: Date) {
    super();
    this.user = user;
    this.plan = plan;
    this.startDate = startDate;
    this.endDate = endDate;
  }
}
