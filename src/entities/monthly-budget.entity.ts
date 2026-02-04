import {
  Entity,
  Property,
  ManyToOne,
  Index,
  Unique,
  types,
} from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';
import { Category } from './category.entity';

@Entity({ tableName: 'monthly_budgets' })
@Index({ properties: ['user', 'month'] })
@Unique({ properties: ['category', 'month'] })
export class MonthlyBudget extends BaseEntity {
  @ManyToOne(() => User)
  user!: User;

  @ManyToOne(() => Category)
  category!: Category;

  @Property({ type: types.date })
  month: Date;

  @Property({ type: types.decimal, precision: 10, scale: 2 })
  allocatedAmount: number;

  @Property({ type: types.decimal, precision: 10, scale: 2, default: 0 })
  currentSpending: number = 0;

  @Property({ default: 0 })
  lastNotifiedThreshold: number = 0;

  @Property({ type: types.datetime, nullable: true })
  deletedAt?: Date;

  constructor(
    user: User,
    category: Category,
    month: Date,
    allocatedAmount: number,
  ) {
    super();
    this.user = user;
    this.category = category;
    this.month = month;
    this.allocatedAmount = allocatedAmount;
  }
}
