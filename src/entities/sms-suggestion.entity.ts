import {
  Entity,
  Property,
  Enum,
  ManyToOne,
  Index,
  types,
} from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';

export enum SmsSuggestionStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  DISMISSED = 'dismissed',
}

export enum ParsedTransactionType {
  EXPENSE = 'expense',
  INCOME = 'income',
  REFUND = 'refund',
}

@Entity({ tableName: 'sms_suggestions' })
@Index({ properties: ['user', 'status', 'createdAt'] })
@Index({ properties: ['user', 'sender', 'createdAt'] })
export class SmsSuggestion extends BaseEntity {
  @ManyToOne(() => User)
  user!: User;

  @Property({ unique: true })
  smsHash: string;

  @Property()
  sender: string;

  @Property({ type: types.text })
  rawText: string;

  @Enum(() => ParsedTransactionType)
  parsedType: ParsedTransactionType;

  @Property()
  parsedTitle: string;

  @Property({ type: types.decimal, precision: 10, scale: 2 })
  parsedAmount: number;

  @Property()
  parsedCurrency: string;

  @Property({ type: types.datetime })
  parsedDate: Date;

  @Property()
  parsedCategory: string;

  @Property({ nullable: true })
  cardLast4?: string;

  @Property({ type: types.float })
  confidenceScore: number;

  @Enum(() => SmsSuggestionStatus)
  status: SmsSuggestionStatus = SmsSuggestionStatus.PENDING;

  @Property({ type: types.datetime, nullable: true })
  processedAt?: Date;

  constructor(
    user: User,
    smsHash: string,
    sender: string,
    rawText: string,
    parsedType: ParsedTransactionType,
    parsedTitle: string,
    parsedAmount: number,
    parsedCurrency: string,
    parsedDate: Date,
    parsedCategory: string,
    confidenceScore: number,
  ) {
    super();
    this.user = user;
    this.smsHash = smsHash;
    this.sender = sender;
    this.rawText = rawText;
    this.parsedType = parsedType;
    this.parsedTitle = parsedTitle;
    this.parsedAmount = parsedAmount;
    this.parsedCurrency = parsedCurrency;
    this.parsedDate = parsedDate;
    this.parsedCategory = parsedCategory;
    this.confidenceScore = confidenceScore;
  }
}
