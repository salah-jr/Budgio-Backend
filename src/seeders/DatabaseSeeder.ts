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
import { NotificationPreference } from '../entities/notification-preference.entity';
import { Plan } from '../entities/plan.entity';
import { Subscription } from '../entities/subscription.entity';
import * as bcrypt from 'bcrypt';
import { addYears } from 'date-fns';

export class DatabaseSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    const hashedPassword = await bcrypt.hash('password', 10);

    let adminPlan = await em.findOne(Plan, { name: 'Admin Infinite' });

    if (!adminPlan) {
      adminPlan = new Plan('Admin Infinite', 0, 999999, 999999, 36500); // 100 years
      em.persist(adminPlan);
      await em.flush();
      console.log('✅ Admin Infinite Plan created');
    }

    const adminUsers = [
      { email: 'hisham@maal.com', name: 'Hisham' },
      { email: 'khaled@maal.com', name: 'Khaled' },
      { email: 'salah@maal.com', name: 'Salah' },
      { email: 'yousef@maal.com', name: 'Yousef' },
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

      const startDate = new Date();
      const endDate = addYears(startDate, 100);
      const subscription = new Subscription(user, adminPlan, startDate, endDate);
      em.persist(subscription);

      const notificationPrefs = new NotificationPreference(user);
      notificationPrefs.transactionAlerts = true;
      notificationPrefs.budgetAlerts = true;
      em.persist(notificationPrefs);
    }

    await em.flush();

    for (const user of users) {
      const categories = {
        food: new Category(user, 'Food & Groceries', 'shopping-cart', '#10B981', 1),
        transport: new Category(user, 'Transportation', 'car', '#3B82F6', 2),
        utilities: new Category(user, 'Bills & Utilities', 'zap', '#6366F1', 3),
        other: new Category(user, 'Other', 'folder', '#94A3B8', 4),
        salary: new Category(user, 'Salary', 'banknote', '#059669', 5),
      };

      Object.values(categories).forEach((cat) => em.persist(cat));

      const thisMonth = new Date(Date.UTC(2026, 0, 1));

      const income = new Income(user, 'Jan Salary', 25000, 'EGP', thisMonth);
      em.persist(income);

      const budget = new MonthlyBudget(user, categories.food, thisMonth, 3000);
      budget.currentSpending = 500;
      em.persist(budget);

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
