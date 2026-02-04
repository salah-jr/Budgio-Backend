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
import { subMonths, addDays, setDate } from 'date-fns';

export class DatabaseSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    const hashedPassword = await bcrypt.hash('password123', 10);
    const user = new User(
      'test@budgio.com',
      'Demo User',
      AuthProvider.EMAIL,
      undefined,
      hashedPassword,
    );
    user.isEmailVerified = true;
    user.onboardingCompleted = true;
    user.defaultCurrency = 'EGP';
    em.persist(user);

    // Admin user for testing admin features
    const adminUser = new User(
      'admin@budgio.com',
      'Admin User',
      AuthProvider.EMAIL,
      undefined,
      hashedPassword,
    );
    adminUser.isEmailVerified = true;
    adminUser.onboardingCompleted = true;
    adminUser.defaultCurrency = 'EGP';
    adminUser.isAdmin = true;
    em.persist(adminUser);

    const notificationPrefs = new NotificationPreference(user);
    notificationPrefs.transactionAlerts = true;
    notificationPrefs.budgetAlerts = true;
    notificationPrefs.weeklyReports = true;
    notificationPrefs.dailyReminders = true;
    em.persist(notificationPrefs);

    const deviceToken = new DeviceToken(
      user,
      'ExponentPushToken[budgio_demo_token_2026]',
      DevicePlatform.IOS,
      'iPhone 15 Pro',
      'mobile',
    );
    em.persist(deviceToken);

    const categories = {
      housing: new Category(user, 'Housing & Rent', '🏠', '#4F46E5', 1),
      food: new Category(user, 'Food & Groceries', '🛒', '#10B981', 2),
      dining: new Category(user, 'Dining & Drinks', '🍕', '#F59E0B', 3),
      transport: new Category(user, 'Transportation', '🚗', '#3B82F6', 4),
      utilities: new Category(user, 'Bills & Utilities', '⚡', '#6366F1', 5),
      entertainment: new Category(user, 'Entertainment', '🍿', '#EC4899', 6),
      shopping: new Category(user, 'Shopping', '🛍️', '#8B5CF6', 7),
      health: new Category(user, 'Health & Fitness', '💪', '#EF4444', 8),
      subscriptions: new Category(user, 'Subscriptions', '📺', '#06B6D4', 9),
      savings: new Category(user, 'Savings & Investments', '📈', '#F97316', 10),
      other: new Category(user, 'Other', '📦', '#94A3B8', 11),
      salary: new Category(user, 'Salary', '💰', '#059669', 12),
      freelance: new Category(user, 'Freelance', '💼', '#0891B2', 13),
    };

    Object.values(categories).forEach((cat) => em.persist(cat));

    const thisMonth = new Date(Date.UTC(2026, 0, 1));
    const lastMonth = new Date(Date.UTC(2025, 11, 1));
    const twoMonthsAgo = new Date(Date.UTC(2025, 10, 1));

    const incomes = [
      new Income(user, 'Nov Salary', 25000, 'EGP', twoMonthsAgo),
      new Income(user, 'Dec Salary', 25000, 'EGP', lastMonth),
      new Income(user, 'Jan Salary', 28000, 'EGP', thisMonth),
    ];

    incomes.forEach((inc) => em.persist(inc));

    const decBudgets = [
      new MonthlyBudget(user, categories.food, lastMonth, 4000),
      new MonthlyBudget(user, categories.dining, lastMonth, 2500),
      new MonthlyBudget(user, categories.transport, lastMonth, 2000),
      new MonthlyBudget(user, categories.shopping, lastMonth, 5000),
    ];

    decBudgets[0].currentSpending = 3850;
    decBudgets[1].currentSpending = 2900;
    decBudgets[2].currentSpending = 1800;
    decBudgets[3].currentSpending = 4950;
    decBudgets.forEach((b) => em.persist(b));

    const janBudgets = [
      new MonthlyBudget(user, categories.housing, thisMonth, 12000),
      new MonthlyBudget(user, categories.food, thisMonth, 4500),
      new MonthlyBudget(user, categories.dining, thisMonth, 3000),
      new MonthlyBudget(user, categories.transport, thisMonth, 2500),
      new MonthlyBudget(user, categories.utilities, thisMonth, 2000),
      new MonthlyBudget(user, categories.entertainment, thisMonth, 1500),
      new MonthlyBudget(user, categories.health, thisMonth, 1000),
    ];

    janBudgets[0].currentSpending = 12000;
    janBudgets[1].currentSpending = 450;
    janBudgets[2].currentSpending = 200;
    janBudgets.forEach((b) => em.persist(b));

    const decTransactions = [
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Monthly Rent',
        12000,
        'EGP',
        lastMonth,
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Carrefour Groceries',
        1200,
        'EGP',
        addDays(lastMonth, 5),
        TransactionSource.RECEIPT,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Apple Subscription',
        150,
        'EGP',
        addDays(lastMonth, 10),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Golds Gym Membership',
        800,
        'EGP',
        addDays(lastMonth, 1),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'New Years Party',
        1500,
        'EGP',
        setDate(lastMonth, 31),
        TransactionSource.VOICE,
      ),
    ];
    decTransactions[0].category = categories.housing;
    decTransactions[1].category = categories.food;
    decTransactions[2].category = categories.subscriptions;
    decTransactions[3].category = categories.health;
    decTransactions[4].category = categories.dining;
    decTransactions.forEach((t) => em.persist(t));

    const janTransactions = [
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'January Rent',
        12000,
        'EGP',
        thisMonth,
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Starbucks Coffee',
        120,
        'EGP',
        thisMonth,
        TransactionSource.VOICE,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Uber to Work',
        85,
        'EGP',
        addDays(thisMonth, 1),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Gourmet Market',
        450,
        'EGP',
        addDays(thisMonth, 1),
        TransactionSource.RECEIPT,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Netflix Subscription',
        250,
        'EGP',
        addDays(thisMonth, 1),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.INCOME,
        'Year End Bonus',
        10000,
        'EGP',
        addDays(thisMonth, 1),
        TransactionSource.MANUAL,
      ),
    ];
    janTransactions[0].category = categories.housing;
    janTransactions[1].category = categories.dining;
    janTransactions[2].category = categories.transport;
    janTransactions[3].category = categories.food;
    janTransactions[4].category = categories.subscriptions;
    janTransactions[5].category = categories.salary;
    janTransactions.forEach((t) => em.persist(t));

    const macbookGoal = new SavingsGoal(user, 'MacBook Pro M4', 120000);
    macbookGoal.deadline = new Date(2026, 5, 30);
    macbookGoal.currentAmount = 10000;
    em.persist(macbookGoal);

    const emergencyFund = new SavingsGoal(user, 'Emergency Fund', 100000);
    emergencyFund.currentAmount = 25000;
    em.persist(emergencyFund);

    const contributions = [
      new SavingsContribution(
        user,
        emergencyFund,
        20000,
        ContributionType.CONTRIBUTION,
        subMonths(thisMonth, 2),
      ),
      new SavingsContribution(
        user,
        emergencyFund,
        5000,
        ContributionType.CONTRIBUTION,
        subMonths(thisMonth, 1),
      ),
      new SavingsContribution(
        user,
        macbookGoal,
        10000,
        ContributionType.CONTRIBUTION,
        subMonths(thisMonth, 1),
      ),
    ];
    contributions.forEach((c) => em.persist(c));

    const history = [
      new NotificationHistory(
        user,
        'Welcome to Budgio!',
        'Start tracking your expenses today.',
        NotificationCategory.SYSTEM,
        { screen: 'index' },
      ),
      new NotificationHistory(
        user,
        'Budget Exceeded',
        'You spent more than 2,500 EGP in Dining last month.',
        NotificationCategory.BUDGET,
        { screen: 'BudgetOverview', categoryId: categories.dining.id },
      ),
      new NotificationHistory(
        user,
        'New Feature: Voice Tracking',
        'Try adding a transaction using your voice!',
        NotificationCategory.SYSTEM,
        { screen: 'Voice' },
      ),
    ];

    history.forEach((h) => {
      h.status = NotificationStatus.SENT;
      em.persist(h);
    });

    await em.flush();

    console.log('🚀 COMPREHENSIVE SEEDING COMPLETE');
    console.log('👤 User: test@budgio.com / password123');
    console.log('🔐 Admin: admin@budgio.com / password123');
    console.log('📅 Active Month: January 2026');
    console.log('💰 Income: 28,000 House + Carry Forward');
    console.log('📦 Categories: 13 customized with emojis');
  }
}
