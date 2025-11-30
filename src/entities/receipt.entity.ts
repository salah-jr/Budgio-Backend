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

export enum ReceiptStatus {
  PENDING = 'pending',
  PROCESSED = 'processed',
  FAILED = 'failed',
}

@Entity({ tableName: 'receipts' })
@Index({ properties: ['user', 'createdAt'] })
@Index({ properties: ['status'] })
export class Receipt extends BaseEntity {
  @ManyToOne(() => User)
  user!: User;

  @Property()
  imageUrl: string;

  @Property({ type: types.text, nullable: true })
  ocrRawText?: string;

  @Property({ type: types.json, nullable: true })
  parsedData?: Record<string, unknown>;

  @Property({ type: types.float, nullable: true })
  confidenceScore?: number;

  @Enum(() => ReceiptStatus)
  status: ReceiptStatus = ReceiptStatus.PENDING;

  @Property({ type: types.datetime, nullable: true })
  processedAt?: Date;

  constructor(user: User, imageUrl: string) {
    super();
    this.user = user;
    this.imageUrl = imageUrl;
  }
}
