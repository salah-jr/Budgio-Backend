import {
  Entity,
  Property,
  Enum,
  ManyToOne,
  OneToMany,
  Collection,
  Index,
  types,
} from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';
import { SavingsContribution } from './savings-contribution.entity';

export enum SavingsGoalStatus {
  ACTIVE = 'active',
  COMPLETED = 'completed',
  PAUSED = 'paused',
}

@Entity({ tableName: 'savings_goals' })
@Index({ properties: ['user', 'status', 'deletedAt'] })
@Index({ properties: ['user', 'deadline'] })
export class SavingsGoal extends BaseEntity {
  @ManyToOne(() => User)
  user!: User;

  @Property()
  name: string;

  @Property({ type: types.decimal, precision: 10, scale: 2 })
  targetAmount: number;

  @Property({ type: types.decimal, precision: 10, scale: 2, default: 0 })
  currentAmount: number = 0;

  @Property({ type: types.date, nullable: true })
  deadline?: Date;

  @Property({ default: false })
  isGeneralBox: boolean = false;

  @Enum(() => SavingsGoalStatus)
  status: SavingsGoalStatus = SavingsGoalStatus.ACTIVE;

  @Property({ type: types.datetime, nullable: true })
  deletedAt?: Date;

  @OneToMany(
    () => SavingsContribution,
    (contribution) => contribution.savingsGoal,
  )
  contributions = new Collection<SavingsContribution>(this);

  constructor(user: User, name: string, targetAmount: number) {
    super();
    this.user = user;
    this.name = name;
    this.targetAmount = targetAmount;
  }
}
