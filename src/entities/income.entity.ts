import { Entity, Property, ManyToOne, Index, types } from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';

@Entity({ tableName: 'incomes' })
@Index({ properties: ['user', 'month'] })
@Index({ properties: ['user', 'createdAt'] })
export class Income extends BaseEntity {
  @ManyToOne(() => User)
  user!: User;

  @Property()
  name: string;

  @Property({ type: types.decimal, precision: 10, scale: 2 })
  amount: number;

  @Property()
  currency: string;

  @Property({ type: types.date })
  month: Date;

  @Property({ type: types.text, nullable: true })
  notes?: string;

  @Property({ type: types.datetime, nullable: true })
  deletedAt?: Date;

  constructor(
    user: User,
    name: string,
    amount: number,
    currency: string,
    month: Date,
  ) {
    super();
    this.user = user;
    this.name = name;
    this.amount = amount;
    this.currency = currency;
    this.month = month;
  }
}
