import { EntityManager } from '@mikro-orm/core';
import { Seeder } from '@mikro-orm/seeder';
import { User, AuthProvider } from '../entities/user.entity';
import { Category } from '../entities/category.entity';
import { Income } from '../entities/income.entity';
import { MonthlyBudget } from '../entities/monthly-budget.entity';
import {
  Transaction,
  TransactionType,
  TransactionSource,
} from '../entities/transaction.entity';
import { SavingsGoal } from '../entities/savings-goal.entity';
import {
  SavingsContribution,
  ContributionType,
} from '../entities/savings-contribution.entity';
import { DeviceToken, DevicePlatform } from '../entities/device-token.entity';
import { NotificationPreference } from '../entities/notification-preference.entity';
import {
  NotificationHistory,
  NotificationCategory,
  NotificationStatus,
} from '../entities/notification-history.entity';
import { Plan } from '../entities/plan.entity';
import { Subscription } from '../entities/subscription.entity';
import * as bcrypt from 'bcrypt';
import { addDays, addYears } from 'date-fns';

export class DatabaseSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    const hashedPassword = await bcrypt.hash('password', 10);

    // Create infinite admin plan
    let adminPlan = await em.findOne(Plan, { name: 'Admin Infinite' });

    if (!adminPlan) {
      adminPlan = new Plan('Admin Infinite', 0, 999999, 999999, 36500); // 100 years
      em.persist(adminPlan);
      await em.flush();
      console.log('✅ Admin Infinite Plan created');
    }

    // Create 5 admin users
    const adminUsers = [
      { email: 'hisham@maal.com', name: 'Hisham' },
      { email: 'khaled@maal.com', name: 'Khaled' },
      { email: 'salah@maal.com', name: 'Salah' },
      { email: 'ahmed@maal.com', name: 'Ahmed' },
      { email: 'mayada@maal.com', name: 'Mayada' },
    ];

    const users: User[] = [];

    for (const userData of adminUsers) {
      const user = new User(
        userData.email,
        userData.name,
        AuthProvider.EMAIL,
        undefined,
        hashedPassword,
      );
      user.isEmailVerified = true;
      user.onboardingCompleted = true;
      user.defaultCurrency = 'EGP';
      user.isAdmin = true;
      em.persist(user);
      users.push(user);

      // Create infinite subscription for admin
      const startDate = new Date();
      const endDate = addYears(startDate, 100);
      const subscription = new Subscription(user, adminPlan, startDate, endDate);
      em.persist(subscription);

      // Create notification preferences
      const notificationPrefs = new NotificationPreference(user);
      notificationPrefs.transactionAlerts = true;
      notificationPrefs.budgetAlerts = true;
      em.persist(notificationPrefs);
    }

    await em.flush();

    // Create minimal data for ALL users
    for (const user of users) {
      // Basic categories
      const categories = {
        food: new Category(user, 'Food & Groceries', '🛒', '#10B981', 1),
        transport: new Category(user, 'Transportation', '🚗', '#3B82F6', 2),
        utilities: new Category(user, 'Bills & Utilities', '⚡', '#6366F1', 3),
        other: new Category(user, 'Other', '📦', '#94A3B8', 4),
        salary: new Category(user, 'Salary', '💰', '#059669', 5),
      };

      Object.values(categories).forEach((cat) => em.persist(cat));

      const thisMonth = new Date(Date.UTC(2026, 0, 1));

      // Single income
      const income = new Income(user, 'Jan Salary', 25000, 'EGP', thisMonth);
      em.persist(income);

      // Minimal budget
      const budget = new MonthlyBudget(user, categories.food, thisMonth, 3000);
      budget.currentSpending = 500;
      em.persist(budget);

      // Minimal transactions
      const transactions = [
        new Transaction(user, TransactionType.EXPENSE, 'Groceries', 500, 'EGP', thisMonth, TransactionSource.MANUAL),
        new Transaction(user, TransactionType.INCOME, 'Salary', 25000, 'EGP', thisMonth, TransactionSource.MANUAL),
      ];
      transactions[0].category = categories.food;
      transactions[1].category = categories.salary;
      transactions.forEach((t) => em.persist(t));
    }

    await em.flush();

    console.log('🚀 SEEDING COMPLETE');
    console.log('👥 Admin Users Created (All with Admin Infinite Plan):');
    console.log('   • hisham@maal.com / password');
    console.log('   • khaled@maal.com / password');
    console.log('   • salah@maal.com / password');
    console.log('   • ahmed@maal.com / password');
    console.log('   • mayada@maal.com / password');
    console.log('📦 Minimal data created for all users');
  }
}
