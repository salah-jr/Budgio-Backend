import {
  Entity,
  Property,
  ManyToOne,
  Index,
  OneToMany,
  Collection,
  types,
} from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';
import { Insight } from './insight.entity';

@Entity({ tableName: 'monthly_reports' })
@Index({
  name: 'monthly_reports_user_month_active_unique',
  properties: ['user', 'month'],
  expression: 'CREATE UNIQUE INDEX "monthly_reports_user_month_active_unique" ON "monthly_reports" ("user_id", "month") WHERE "deleted_at" IS NULL',
})
@Index({ properties: ['user', 'viewedAt'] })
export class MonthlyReport extends BaseEntity {
  @ManyToOne(() => User)
  user!: User;

  @Property({ type: types.date })
  month: Date;

  @Property({ type: types.decimal, precision: 10, scale: 2 })
  totalIncome: number;

  @Property({ type: types.decimal, precision: 10, scale: 2 })
  totalSpent: number;

  @Property({ type: types.decimal, precision: 10, scale: 2 })
  totalSaved: number;

  @Property({ type: types.decimal, precision: 10, scale: 2 })
  spendingBudget: number;

  @Property({ type: types.decimal, precision: 10, scale: 2, default: 0 })
  exceededAmount: number = 0;

  @Property({ type: types.decimal, precision: 10, scale: 2, default: 0 })
  unallocatedCash: number = 0;

  @Property({ type: types.json })
  categoryBreakdown: Record<string, unknown>;

  @Property({ type: types.json })
  savingsBreakdown: Record<string, unknown>;

  @Property({ type: types.datetime })
  generatedAt: Date;

  @Property({ type: types.datetime, nullable: true })
  viewedAt?: Date;

  @Property({ type: types.datetime, nullable: true })
  deletedAt?: Date;

  @OneToMany(() => Insight, (insight) => insight.monthlyReport)
  insights = new Collection<Insight>(this);

  constructor(
    user: User,
    month: Date,
    totalIncome: number,
    totalSpent: number,
    totalSaved: number,
    spendingBudget: number,
    unallocatedCash: number,
    categoryBreakdown: Record<string, unknown>,
    savingsBreakdown: Record<string, unknown>,
  ) {
    super();
    this.user = user;
    this.month = month;
    this.totalIncome = totalIncome;
    this.totalSpent = totalSpent;
    this.totalSaved = totalSaved;
    this.spendingBudget = spendingBudget;
    this.unallocatedCash = unallocatedCash;
    this.categoryBreakdown = categoryBreakdown;
    this.savingsBreakdown = savingsBreakdown;
    this.generatedAt = new Date();
  }
}
