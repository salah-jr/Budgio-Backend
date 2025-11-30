import { Entity, Property, Unique } from '@mikro-orm/core';
import { BaseEntity } from './base.entity';

@Entity({ tableName: 'bank_senders' })
@Unique({ properties: ['senderId', 'country'] })
export class BankSender extends BaseEntity {
  @Property()
  senderId: string;

  @Property()
  bankName: string;

  @Property()
  country: string;

  @Property({ default: false })
  isVerified: boolean = false;

  @Property({ default: false })
  userReported: boolean = false;

  constructor(senderId: string, bankName: string, country: string) {
    super();
    this.senderId = senderId;
    this.bankName = bankName;
    this.country = country;
  }
}
