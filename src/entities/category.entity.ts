import {
  Entity,
  Property,
  ManyToOne,
  OneToMany,
  Collection,
  Index,
  types,
} from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';
import { MonthlyBudget } from './monthly-budget.entity';
import { Transaction } from './transaction.entity';

@Entity({ tableName: 'categories' })
@Index({ properties: ['user', 'deletedAt'] })
@Index({ properties: ['user', 'displayOrder'] })
export class Category extends BaseEntity {
  @ManyToOne(() => User)
  user!: User;

  @Property()
  name: string;

  @Property()
  icon: string;

  @Property()
  color: string;

  @Property({ default: false })
  isDefault: boolean = false;

  @Property({ type: types.integer })
  displayOrder: number;

  @Property({ type: types.datetime, nullable: true })
  deletedAt?: Date;

  @OneToMany(() => MonthlyBudget, (monthlyBudget) => monthlyBudget.category)
  monthlyBudgets = new Collection<MonthlyBudget>(this);

  @OneToMany(() => Transaction, (transaction) => transaction.category)
  transactions = new Collection<Transaction>(this);

  constructor(
    user: User,
    name: string,
    icon: string,
    color: string,
    displayOrder: number,
  ) {
    super();
    this.user = user;
    this.name = name;
    this.icon = icon;
    this.color = color;
    this.displayOrder = displayOrder;
  }
}
