import { Entity, Property, OneToOne } from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';

@Entity({ tableName: 'notification_preferences' })
export class NotificationPreference extends BaseEntity {
  @OneToOne(() => User, { owner: true })
  user: User;

  @Property({ default: true })
  transactionAlerts: boolean = true;

  @Property({ default: true })
  budgetAlerts: boolean = true;

  @Property({ default: true })
  weeklyReports: boolean = true;

  @Property({ default: true })
  dailyReminders: boolean = true;

  @Property({ default: false })
  marketingNotifications: boolean = false;

  constructor(user: User) {
    super();
    this.user = user;
  }
}
