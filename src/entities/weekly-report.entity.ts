import {
  Entity,
  Property,
  ManyToOne,
  Index,
  Unique,
  OneToMany,
  Collection,
  types,
} from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';
import { Insight } from './insight.entity';

@Entity({ tableName: 'weekly_reports' })
@Unique({ properties: ['user', 'weekStartDate'] })
@Index({ properties: ['user', 'viewedAt'] })
export class WeeklyReport extends BaseEntity {
  @ManyToOne(() => User)
  user!: User;

  @Property({ type: types.date })
  weekStartDate: Date;

  @Property({ type: types.date })
  weekEndDate: Date;

  @Property({ type: types.decimal, precision: 10, scale: 2 })
  totalIncome: number;

  @Property({ type: types.decimal, precision: 10, scale: 2 })
  totalSpent: number;

  @Property({ type: types.integer })
  transactionCount: number;

  @Property({ type: types.decimal, precision: 10, scale: 2 })
  averageTransactionValue: number;

  @Property({ type: types.decimal, precision: 10, scale: 2 })
  spendingBudget: number;

  @Property({ type: types.json })
  categoryBreakdown: Record<string, number>;

  @Property({ type: types.json })
  spendingTrend: Record<string, number>;

  @Property({ type: types.decimal, precision: 5, scale: 2 })
  percentageChange: number;

  @Property({ type: types.datetime })
  generatedAt: Date;

  @Property({ type: types.datetime, nullable: true })
  viewedAt?: Date;

  @OneToMany(() => Insight, (insight) => insight.weeklyReport)
  insights = new Collection<Insight>(this);

  constructor(
    user: User,
    weekStartDate: Date,
    weekEndDate: Date,
    totalIncome: number,
    totalSpent: number,
    transactionCount: number,
    averageTransactionValue: number,
    spendingBudget: number,
    categoryBreakdown: Record<string, number>,
    spendingTrend: Record<string, number>,
    percentageChange: number,
  ) {
    super();
    this.user = user;
    this.weekStartDate = weekStartDate;
    this.weekEndDate = weekEndDate;
    this.totalIncome = totalIncome;
    this.totalSpent = totalSpent;
    this.transactionCount = transactionCount;
    this.averageTransactionValue = averageTransactionValue;
    this.spendingBudget = spendingBudget;
    this.categoryBreakdown = categoryBreakdown;
    this.spendingTrend = spendingTrend;
    this.percentageChange = percentageChange;
    this.generatedAt = new Date();
  }
}
