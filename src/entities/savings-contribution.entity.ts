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
import { SavingsGoal } from './savings-goal.entity';

export enum ContributionType {
  CONTRIBUTION = 'contribution',
  WITHDRAWAL = 'withdrawal',
}

@Entity({ tableName: 'savings_contributions' })
@Index({ properties: ['savingsGoal', 'date'] })
@Index({ properties: ['user', 'date'] })
export class SavingsContribution extends BaseEntity {
  @ManyToOne(() => User)
  user!: User;

  @ManyToOne(() => SavingsGoal)
  savingsGoal!: SavingsGoal;

  @Property({ type: types.decimal, precision: 10, scale: 2 })
  amount: number;

  @Enum(() => ContributionType)
  type: ContributionType;

  @Property({ type: types.date })
  date: Date;

  @Property({ type: types.text, nullable: true })
  notes?: string;

  @Property({ type: types.datetime, nullable: true })
  deletedAt?: Date;

  constructor(
    user: User,
    savingsGoal: SavingsGoal,
    amount: number,
    type: ContributionType,
    date: Date,
  ) {
    super();
    this.user = user;
    this.savingsGoal = savingsGoal;
    this.amount = amount;
    this.type = type;
    this.date = date;
  }
}
