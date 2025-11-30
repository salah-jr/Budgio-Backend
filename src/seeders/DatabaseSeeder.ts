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
import * as bcrypt from 'bcrypt';

export class DatabaseSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    const hashedPassword = await bcrypt.hash('password123', 10);
    const user = new User(
      'test@budgio.com',
      'Test User',
      AuthProvider.EMAIL,
      undefined,
      hashedPassword,
    );
    user.isEmailVerified = true;
    user.onboardingCompleted = true;
    em.persist(user);

    const notificationPrefs = new NotificationPreference(user);
    notificationPrefs.transactionAlerts = true;
    notificationPrefs.budgetAlerts = true;
    notificationPrefs.weeklyReports = true;
    notificationPrefs.dailyReminders = true;
    notificationPrefs.marketingNotifications = false;
    em.persist(notificationPrefs);

    const deviceToken = new DeviceToken(
      user,
      'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]',
      DevicePlatform.IOS,
      'iPhone 14 Pro',
      'mobile',
    );
    em.persist(deviceToken);

    const categories = [
      new Category(user, 'Food & Dining', '🍔', '#FFC300', 1),
      new Category(user, 'Transportation', '🚗', '#FF5733', 2),
      new Category(user, 'Shopping', '🛍️', '#C70039', 3),
      new Category(user, 'Entertainment', '🎬', '#900C3F', 4),
      new Category(user, 'Bills & Utilities', '💡', '#581845', 5),
      new Category(user, 'Healthcare', '🏥', '#2ECC71', 6),
      new Category(user, 'Education', '📚', '#3498DB', 7),
      new Category(user, 'Other', '📦', '#95A5A6', 8),
    ];

    const incomeCategories = [
      new Category(user, 'Salary', '💰', '#27AE60', 9),
      new Category(user, 'Freelance', '💼', '#16A085', 10),
      new Category(user, 'Investments', '📈', '#2980B9', 11),
    ];

    categories.forEach((cat) => em.persist(cat));
    incomeCategories.forEach((cat) => em.persist(cat));

    const income = new Income(
      user,
      'Monthly Salary',
      15000,
      'EGP',
      new Date('2025-11-01'),
    );
    em.persist(income);

    const currentMonth = new Date(2025, 10, 1); // November 2025
    const budgets = [
      { category: categories[0], allocated: 3000, spent: 2400 }, // Food 80%
      { category: categories[1], allocated: 1500, spent: 1200 }, // Transportation 80%
      { category: categories[2], allocated: 2000, spent: 1500 }, // Shopping 75%
      { category: categories[3], allocated: 1000, spent: 800 }, // Entertainment 80%
      { category: categories[4], allocated: 2500, spent: 2500 }, // Bills 100%
    ];

    budgets.forEach(({ category, allocated, spent }) => {
      const budget = new MonthlyBudget(user, category, currentMonth, allocated);
      budget.currentSpending = spent;
      em.persist(budget);
    });

    const transactions = [
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Grocery Shopping',
        500,
        'EGP',
        new Date('2025-11-05'),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Restaurant Dinner',
        300,
        'EGP',
        new Date('2025-11-10'),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Coffee Shop',
        150,
        'EGP',
        new Date('2025-11-12'),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Uber Rides',
        400,
        'EGP',
        new Date('2025-11-08'),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Gas Station',
        500,
        'EGP',
        new Date('2025-11-15'),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Clothing Store',
        800,
        'EGP',
        new Date('2025-11-07'),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Electronics',
        700,
        'EGP',
        new Date('2025-11-14'),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Movie Tickets',
        200,
        'EGP',
        new Date('2025-11-09'),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Concert',
        600,
        'EGP',
        new Date('2025-11-16'),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Electricity Bill',
        800,
        'EGP',
        new Date('2025-11-01'),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Internet Bill',
        500,
        'EGP',
        new Date('2025-11-01'),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Water Bill',
        300,
        'EGP',
        new Date('2025-11-01'),
        TransactionSource.MANUAL,
      ),
    ];

    transactions[0].category = categories[0];
    transactions[1].category = categories[0];
    transactions[2].category = categories[0];
    transactions[3].category = categories[1];
    transactions[4].category = categories[1];
    transactions[5].category = categories[2];
    transactions[6].category = categories[2];
    transactions[7].category = categories[3];
    transactions[8].category = categories[3];
    transactions[9].category = categories[4];
    transactions[10].category = categories[4];
    transactions[11].category = categories[4];

    transactions.forEach((txn) => em.persist(txn));

    const notifications = [
      new NotificationHistory(
        user,
        'Budget Alert',
        "You've used 80% of your Food & Dining budget",
        NotificationCategory.BUDGET,
        {
          type: 'budget',
          budgetId: 'sample-id',
          categoryId: categories[0].id,
          percentage: '80',
          screen: 'BudgetOverview',
        },
      ),
      new NotificationHistory(
        user,
        'Budget Exceeded',
        "You've exceeded your Bills & Utilities budget",
        NotificationCategory.BUDGET,
        {
          type: 'budget',
          budgetId: 'sample-id',
          categoryId: categories[4].id,
          percentage: '100',
          screen: 'BudgetOverview',
        },
      ),
      new NotificationHistory(
        user,
        'Weekly Report Ready',
        'Your weekly financial summary is now available',
        NotificationCategory.REPORT,
        {
          type: 'report',
          period: 'weekly',
          screen: 'Reports',
        },
      ),
    ];

    notifications.forEach((notif) => {
      notif.status = NotificationStatus.SENT;
      notif.badge = 1;
      notif.sound = 'default';
      em.persist(notif);
    });

    const savingsGoal = new SavingsGoal(user, 'Emergency Fund', 50000);
    savingsGoal.deadline = new Date('2026-12-31');
    em.persist(savingsGoal);

    const contribution1 = new SavingsContribution(
      user,
      savingsGoal,
      5000,
      ContributionType.CONTRIBUTION,
      new Date('2025-11-01'),
    );
    contribution1.notes = 'Initial contribution';
    em.persist(contribution1);

    const contribution2 = new SavingsContribution(
      user,
      savingsGoal,
      3000,
      ContributionType.CONTRIBUTION,
      new Date('2025-11-15'),
    );
    contribution2.notes = 'Mid-month savings';
    em.persist(contribution2);

    await em.flush();

    console.log('✅ Database seeded successfully!');
    console.log('📧 Test user: test@budgio.com');
    console.log('🔑 Password: password123');
    console.log('📊 Created:');
    console.log('  - 1 user with email verification');
    console.log('  - 11 categories (8 expense + 3 income)');
    console.log('  - 1 income source');
    console.log('  - 5 monthly budgets with spending data');
    console.log('  - 12 transactions');
    console.log('  - 1 savings goal with 2 contributions');
    console.log('  - 1 device token');
    console.log('  - Notification preferences');
    console.log('  - 3 notification history records');
  }
}
