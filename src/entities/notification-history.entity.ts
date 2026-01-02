import { Entity, Property, ManyToOne, Enum } from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';

export enum NotificationStatus {
  SENT = 'sent',
  FAILED = 'failed',
  PENDING = 'pending',
}

export enum NotificationCategory {
  TRANSACTION = 'transaction',
  BUDGET = 'budget',
  REPORT = 'report',
  REMINDER = 'reminder',
  MARKETING = 'marketing',
  SYSTEM = 'system',
  NEWS = 'news',
}

@Entity({ tableName: 'notification_history' })
export class NotificationHistory extends BaseEntity {
  @ManyToOne(() => User)
  user: User;

  @Property()
  title: string;

  @Property()
  body: string;

  @Enum(() => NotificationCategory)
  category: NotificationCategory;

  @Enum(() => NotificationStatus)
  status: NotificationStatus = NotificationStatus.PENDING;

  @Property({ type: 'json', nullable: true })
  data?: Record<string, any>;

  @Property({ nullable: true })
  errorMessage?: string;

  @Property({ default: 0 })
  badge?: number;

  @Property({ default: 'default' })
  sound?: string;

  @Property({ default: false })
  read: boolean = false;

  @Property({ nullable: true })
  readAt?: Date;

  constructor(
    user: User,
    title: string,
    body: string,
    category: NotificationCategory,
    data?: Record<string, any>,
  ) {
    super();
    this.user = user;
    this.title = title;
    this.body = body;
    this.category = category;
    this.data = data;
  }
}
