import {
  Entity,
  Property,
  Enum,
  ManyToOne,
  OneToOne,
  Index,
  types,
  Filter,
} from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';
import { Category } from './category.entity';
import { Receipt } from './receipt.entity';
import { SmsSuggestion } from './sms-suggestion.entity';
import { SavingsGoal } from './savings-goal.entity';

export enum TransactionType {
  EXPENSE = 'expense',
  INCOME = 'income',
}

export enum TransactionSource {
  MANUAL = 'manual',
  VOICE = 'voice',
  RECEIPT = 'receipt',
  SMS = 'sms',
}

@Entity({ tableName: 'transactions' })
@Filter({
  name: 'user',
  cond: (args: { userId: string }) => ({ user: { id: args.userId } }),
})
@Index({ properties: ['user', 'date'] })
@Index({ properties: ['user', 'createdAt'] })
@Index({ properties: ['category', 'date'] })
@Index({ properties: ['user', 'type', 'date'] })
@Index({ properties: ['savingsGoal'] })
export class Transaction extends BaseEntity {
  @ManyToOne(() => User)
  user!: User;

  @ManyToOne(() => Category, { nullable: true })
  category?: Category;

  @Enum(() => TransactionType)
  type: TransactionType;

  @Property({ nullable: true })
  title?: string;

  @Property({ type: types.decimal, precision: 10, scale: 2 })
  amount: number;

  @Property()
  currency: string;

  @Property({ type: types.date })
  date: Date;

  @Property({ type: types.text, nullable: true })
  description?: string;

  @Enum(() => TransactionSource)
  source: TransactionSource;

  @OneToOne(() => Receipt, { nullable: true })
  receipt?: Receipt;

  @OneToOne(() => SmsSuggestion, { nullable: true })
  smsSuggestion?: SmsSuggestion;

  @ManyToOne(() => SavingsGoal, { nullable: true })
  savingsGoal?: SavingsGoal;

  @Property({ type: types.json, nullable: true })
  metadata: object | null = null;

  @Property({ type: types.datetime, nullable: true })
  deletedAt?: Date;

  constructor(
    user: User,
    type: TransactionType,
    title: string | undefined,
    amount: number,
    currency: string,
    date: Date,
    source: TransactionSource,
  ) {
    super();
    this.user = user;
    this.type = type;
    this.title = title;
    this.amount = amount;
    this.currency = currency;
    this.date = date;
    this.source = source;
  }
}
