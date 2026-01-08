import {
  Property,
  Entity,
  Unique,
  Enum,
  OneToMany,
  Collection,
} from '@mikro-orm/core';
import { IsEmail } from 'class-validator';
import { BaseEntity } from './base.entity';
import { Income } from './income.entity';
import { Category } from './category.entity';
import { MonthlyBudget } from './monthly-budget.entity';
import { Transaction } from './transaction.entity';
import { SavingsGoal } from './savings-goal.entity';
import { SavingsContribution } from './savings-contribution.entity';
import { MonthlyReport } from './monthly-report.entity';
import { Receipt } from './receipt.entity';
import { SmsSuggestion } from './sms-suggestion.entity';

export enum AuthProvider {
  EMAIL = 'email',
  GOOGLE = 'google',
  APPLE = 'apple',
}

@Entity({ tableName: 'users' })
export class User extends BaseEntity {
  @Property()
  @Unique()
  @IsEmail()
  email: string;

  @Property({ hidden: true, nullable: true })
  password?: string;

  @Property()
  fullName: string;

  @Property({ default: 'EGP' })
  defaultCurrency: string = 'EGP';

  @Property({ default: 'en' })
  language: string = 'en';

  @Property({ default: false })
  onboardingCompleted: boolean = false;

  @Property({ default: true })
  isActive: boolean = true;

  @Property({ nullable: true })
  profileImageFileId?: string;

  @Enum(() => AuthProvider)
  provider: AuthProvider = AuthProvider.EMAIL;

  @Property({ nullable: true })
  providerId?: string;

  @Property({ default: false })
  isEmailVerified: boolean = false;

  @Property({ default: false })
  enableDailyReminder: boolean = false;

  @Property({ default: false })
  isAdmin: boolean = false;

  @OneToMany(() => Income, (income) => income.user)
  incomes = new Collection<Income>(this);

  @OneToMany(() => Category, (category) => category.user)
  categories = new Collection<Category>(this);

  @OneToMany(() => MonthlyBudget, (monthlyBudget) => monthlyBudget.user)
  monthlyBudgets = new Collection<MonthlyBudget>(this);

  @OneToMany(() => Transaction, (transaction) => transaction.user)
  transactions = new Collection<Transaction>(this);

  @OneToMany(() => SavingsGoal, (savingsGoal) => savingsGoal.user)
  savingsGoals = new Collection<SavingsGoal>(this);

  @OneToMany(
    () => SavingsContribution,
    (savingsContribution) => savingsContribution.user,
  )
  savingsContributions = new Collection<SavingsContribution>(this);

  @OneToMany(() => MonthlyReport, (monthlyReport) => monthlyReport.user)
  monthlyReports = new Collection<MonthlyReport>(this);

  @OneToMany(() => Receipt, (receipt) => receipt.user)
  receipts = new Collection<Receipt>(this);

  @OneToMany(() => SmsSuggestion, (smsSuggestion) => smsSuggestion.user)
  smsSuggestions = new Collection<SmsSuggestion>(this);

  constructor(
    email: string,
    fullName: string,
    provider: AuthProvider,
    providerId?: string,
    password?: string,
  ) {
    super();
    this.email = email;
    this.fullName = fullName;
    this.provider = provider;
    this.providerId = providerId;
    this.password = password;
  }
}
