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
import { DeviceToken, DevicePlatform } from '../entities/device-token.entity';
import { NotificationPreference } from '../entities/notification-preference.entity';
import {
  NotificationHistory,
  NotificationCategory,
  NotificationStatus,
} from '../entities/notification-history.entity';
import { Plan } from '../entities/plan.entity';
import {
  Subscription,
  SubscriptionStatus,
} from '../entities/subscription.entity';
import * as bcrypt from 'bcrypt';
import { addDays, setDate, subMonths } from 'date-fns';

type SeedUserConfig = {
  username: string;
  fullName: string;
  isAdmin: boolean;
  provider: AuthProvider;
  providerId?: string;
  defaultCurrency: string;
  language: string;
  baseIncome: number;
  rentAmount: number;
  groceryAmount: number;
  transportAmount: number;
  subscriptionAmount: number;
  savingsTarget: number;
  goalName: string;
  diningTitle: string;
  enableDailyReminder: boolean;
};

type UserCategories = {
  housing: Category;
  food: Category;
  dining: Category;
  transport: Category;
  utilities: Category;
  entertainment: Category;
  shopping: Category;
  health: Category;
  subscriptions: Category;
  savings: Category;
  other: Category;
  salary: Category;
  freelance: Category;
};

const CATEGORY_COLOR_PALETTE = [
  '#4F46E5',
  '#10B981',
  '#F59E0B',
  '#3B82F6',
  '#6366F1',
  '#EC4899',
  '#8B5CF6',
  '#EF4444',
  '#06B6D4',
  '#F97316',
  '#94A3B8',
  '#059669',
  '#0891B2',
];

const USER_SEED_CONFIGS: SeedUserConfig[] = [
  {
    username: 'hisham',
    fullName: 'Hisham',
    isAdmin: true,
    provider: AuthProvider.EMAIL,
    defaultCurrency: 'EGP',
    language: 'en',
    baseIncome: 42000,
    rentAmount: 14500,
    groceryAmount: 3100,
    transportAmount: 900,
    subscriptionAmount: 300,
    savingsTarget: 180000,
    goalName: 'New Car Down Payment',
    diningTitle: 'Friday Family Dinner',
    enableDailyReminder: true,
  },
  {
    username: 'mayada',
    fullName: 'Mayada',
    isAdmin: true,
    provider: AuthProvider.EMAIL,
    defaultCurrency: 'SAR',
    language: 'en',
    baseIncome: 19000,
    rentAmount: 6200,
    groceryAmount: 1700,
    transportAmount: 420,
    subscriptionAmount: 180,
    savingsTarget: 85000,
    goalName: 'Home Office Setup',
    diningTitle: 'Weekend Brunch',
    enableDailyReminder: false,
  },
  {
    username: 'salah',
    fullName: 'Salah',
    isAdmin: true,
    provider: AuthProvider.EMAIL,
    defaultCurrency: 'AED',
    language: 'en',
    baseIncome: 24000,
    rentAmount: 8200,
    groceryAmount: 2200,
    transportAmount: 650,
    subscriptionAmount: 210,
    savingsTarget: 110000,
    goalName: 'Family Trip',
    diningTitle: 'Team Dinner',
    enableDailyReminder: true,
  },
  {
    username: 'khalid',
    fullName: 'Khalid',
    isAdmin: true,
    provider: AuthProvider.EMAIL,
    defaultCurrency: 'USD',
    language: 'en',
    baseIncome: 9800,
    rentAmount: 2900,
    groceryAmount: 780,
    transportAmount: 260,
    subscriptionAmount: 75,
    savingsTarget: 42000,
    goalName: 'Motorbike Upgrade',
    diningTitle: 'Friends Night Out',
    enableDailyReminder: true,
  },
  {
    username: 'yousef',
    fullName: 'Yousef',
    isAdmin: true,
    provider: AuthProvider.EMAIL,
    defaultCurrency: 'EUR',
    language: 'en',
    baseIncome: 7600,
    rentAmount: 2200,
    groceryAmount: 650,
    transportAmount: 220,
    subscriptionAmount: 60,
    savingsTarget: 36000,
    goalName: 'Studio Gear',
    diningTitle: 'Coffee Meetup',
    enableDailyReminder: false,
  },
  {
    username: 'google',
    fullName: 'Google',
    isAdmin: true,
    provider: AuthProvider.GOOGLE,
    providerId: 'seed-google-admin',
    defaultCurrency: 'USD',
    language: 'en',
    baseIncome: 15000,
    rentAmount: 4100,
    groceryAmount: 1100,
    transportAmount: 340,
    subscriptionAmount: 120,
    savingsTarget: 65000,
    goalName: 'Cloud Lab Buildout',
    diningTitle: 'Product Team Lunch',
    enableDailyReminder: false,
  },
  {
    username: 'test',
    fullName: 'Test User',
    isAdmin: false,
    provider: AuthProvider.EMAIL,
    defaultCurrency: 'EGP',
    language: 'en',
    baseIncome: 26000,
    rentAmount: 9800,
    groceryAmount: 2100,
    transportAmount: 600,
    subscriptionAmount: 160,
    savingsTarget: 75000,
    goalName: 'Emergency Buffer',
    diningTitle: 'Casual Lunch',
    enableDailyReminder: true,
  },
];

export class DatabaseSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    const hashedPassword = await bcrypt.hash('password', 10);

    const thisMonth = new Date(Date.UTC(2026, 0, 1));
    const lastMonth = new Date(Date.UTC(2025, 11, 1));
    const twoMonthsAgo = new Date(Date.UTC(2025, 10, 1));

    // Seed plans
    const premiumPlan = new Plan('Premium Monthly', 149.99, 1000, 1000, 30);
    const freePlan = new Plan('Free', 0, 5, 5, 30);
    const proMonthly = new Plan('Pro Monthly', 49.99, 100, 100, 30);
    const proYearly = new Plan('Pro Yearly', 499.99, 1200, 1200, 365);
    const premiumYearly = new Plan('Premium Yearly', 1499.99, 12000, 12000, 365);
    const familyPlan = new Plan('Family Plan', 199.99, 5000, 5000, 30);
    [premiumPlan, freePlan, proMonthly, proYearly, premiumYearly, familyPlan].forEach(
      (p) => em.persist(p),
    );

    const users: User[] = [];

    for (const [index, config] of USER_SEED_CONFIGS.entries()) {
      const user = new User(
        `${config.username}@maalapp.net`,
        config.fullName,
        config.provider,
        config.providerId,
        hashedPassword,
      );

      user.isEmailVerified = true;
      user.onboardingCompleted = true;
      user.defaultCurrency = config.defaultCurrency;
      user.language = config.language;
      user.enableDailyReminder = config.enableDailyReminder;
      user.isAdmin = config.isAdmin;
      em.persist(user);
      users.push(user);

      this.seedUserData(
        em,
        user,
        config,
        index,
        twoMonthsAgo,
        lastMonth,
        thisMonth,
      );
    }

    // Create active subscriptions for all users (Premium Monthly)
    const now = new Date();
    for (const user of users) {
      const subscription = new Subscription(
        user,
        premiumPlan,
        now,
        addDays(now, 30),
      );
      subscription.status = SubscriptionStatus.ACTIVE;
      subscription.autoRenew = true;
      em.persist(subscription);
    }

    await em.flush();

    console.log('SEEDING COMPLETE');
    console.log('Password for all seeded users: password');
    for (const config of USER_SEED_CONFIGS) {
      const role = config.isAdmin ? 'admin' : 'user';
      console.log(`${config.username}@maalapp.net (${role})`);
    }
  }

  private seedUserData(
    em: EntityManager,
    user: User,
    config: SeedUserConfig,
    index: number,
    twoMonthsAgo: Date,
    lastMonth: Date,
    thisMonth: Date,
  ): void {
    const notificationPrefs = new NotificationPreference(user);
    notificationPrefs.transactionAlerts = true;
    notificationPrefs.budgetAlerts = index % 2 === 0;
    notificationPrefs.weeklyReports = true;
    notificationPrefs.dailyReminders = config.enableDailyReminder;
    notificationPrefs.marketingNotifications = index % 3 === 0;
    em.persist(notificationPrefs);

    const deviceToken = new DeviceToken(
      user,
      `ExponentPushToken[maal_seed_${config.username}_2026]`,
      index % 2 === 0 ? DevicePlatform.IOS : DevicePlatform.ANDROID,
      index % 2 === 0 ? `iPhone ${15 + index}` : `Pixel ${8 + index}`,
      'mobile',
    );
    em.persist(deviceToken);

    const categories = this.createCategories(user, index);
    Object.values(categories).forEach((cat) => em.persist(cat));

    const incomes = [
      new Income(
        user,
        `${config.fullName} Salary Nov`,
        Math.round(config.baseIncome * 0.92),
        config.defaultCurrency,
        twoMonthsAgo,
      ),
      new Income(
        user,
        `${config.fullName} Salary Dec`,
        Math.round(config.baseIncome * 0.95),
        config.defaultCurrency,
        lastMonth,
      ),
      new Income(
        user,
        `${config.fullName} Salary Jan`,
        config.baseIncome,
        config.defaultCurrency,
        thisMonth,
      ),
    ];
    incomes.forEach((inc) => em.persist(inc));

    const decBudgets = [
      new MonthlyBudget(
        user,
        categories.food,
        lastMonth,
        Math.round(config.groceryAmount * 2.8),
      ),
      new MonthlyBudget(
        user,
        categories.dining,
        lastMonth,
        Math.round(config.groceryAmount * 1.6),
      ),
      new MonthlyBudget(
        user,
        categories.transport,
        lastMonth,
        Math.round(config.transportAmount * 2.6),
      ),
    ];
    decBudgets[0].currentSpending = Math.round(config.groceryAmount * 2.4);
    decBudgets[1].currentSpending = Math.round(config.groceryAmount * 1.4);
    decBudgets[2].currentSpending = Math.round(config.transportAmount * 2.1);
    decBudgets.forEach((b) => em.persist(b));

    const janBudgets = [
      new MonthlyBudget(user, categories.housing, thisMonth, config.rentAmount),
      new MonthlyBudget(
        user,
        categories.food,
        thisMonth,
        Math.round(config.groceryAmount * 3.2),
      ),
      new MonthlyBudget(
        user,
        categories.dining,
        thisMonth,
        Math.round(config.groceryAmount * 1.8),
      ),
      new MonthlyBudget(
        user,
        categories.transport,
        thisMonth,
        Math.round(config.transportAmount * 2.8),
      ),
      new MonthlyBudget(
        user,
        categories.subscriptions,
        thisMonth,
        Math.round(config.subscriptionAmount * 1.6),
      ),
    ];
    janBudgets[0].currentSpending = config.rentAmount;
    janBudgets[1].currentSpending = Math.round(config.groceryAmount * 1.2);
    janBudgets[2].currentSpending = Math.round(config.groceryAmount * 0.6);
    janBudgets[3].currentSpending = Math.round(config.transportAmount * 1.1);
    janBudgets[4].currentSpending = config.subscriptionAmount;
    janBudgets.forEach((b) => em.persist(b));

    const decTransactions = [
      new Transaction(
        user,
        TransactionType.EXPENSE,
        `${config.fullName} Rent`,
        config.rentAmount,
        config.defaultCurrency,
        lastMonth,
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Groceries',
        config.groceryAmount,
        config.defaultCurrency,
        addDays(lastMonth, 5),
        TransactionSource.RECEIPT,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Streaming Subscription',
        config.subscriptionAmount,
        config.defaultCurrency,
        addDays(lastMonth, 10),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        config.diningTitle,
        Math.round(config.groceryAmount * 0.55),
        config.defaultCurrency,
        setDate(lastMonth, 27),
        TransactionSource.VOICE,
      ),
    ];
    decTransactions[0].category = categories.housing;
    decTransactions[1].category = categories.food;
    decTransactions[2].category = categories.subscriptions;
    decTransactions[3].category = categories.dining;
    decTransactions.forEach((t) => em.persist(t));

    const janTransactions = [
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'January Rent',
        config.rentAmount,
        config.defaultCurrency,
        thisMonth,
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Transport Pass',
        config.transportAmount,
        config.defaultCurrency,
        addDays(thisMonth, 1),
        TransactionSource.MANUAL,
      ),
      new Transaction(
        user,
        TransactionType.EXPENSE,
        'Weekly Groceries',
        Math.round(config.groceryAmount * 0.9),
        config.defaultCurrency,
        addDays(thisMonth, 3),
        TransactionSource.RECEIPT,
      ),
      new Transaction(
        user,
        TransactionType.INCOME,
        'Performance Bonus',
        Math.round(config.baseIncome * 0.22),
        config.defaultCurrency,
        addDays(thisMonth, 5),
        TransactionSource.MANUAL,
      ),
    ];
    janTransactions[0].category = categories.housing;
    janTransactions[1].category = categories.transport;
    janTransactions[2].category = categories.food;
    janTransactions[3].category = categories.salary;
    janTransactions.forEach((t) => em.persist(t));

    const primaryGoal = new SavingsGoal(user, config.goalName, config.savingsTarget);
    primaryGoal.deadline = new Date(Date.UTC(2026, (index % 6) + 5, 15));
    primaryGoal.currentAmount = Math.round(config.savingsTarget * 0.24);
    em.persist(primaryGoal);

    const emergencyGoal = new SavingsGoal(
      user,
      `${config.fullName} Emergency Fund`,
      Math.round(config.savingsTarget * 0.75),
    );
    emergencyGoal.currentAmount = Math.round(config.savingsTarget * 0.28);
    em.persist(emergencyGoal);

    // Savings contributions are now regular transactions linked to a savings goal
    // expense + savingsGoal = contribution; income + savingsGoal = withdrawal
    const savingsTx1 = new Transaction(
      user,
      TransactionType.EXPENSE,
      `Savings: ${emergencyGoal.name}`,
      Math.round(config.savingsTarget * 0.14),
      config.defaultCurrency,
      subMonths(thisMonth, 2),
      TransactionSource.MANUAL,
    );
    savingsTx1.savingsGoal = emergencyGoal;
    em.persist(savingsTx1);

    const savingsTx2 = new Transaction(
      user,
      TransactionType.EXPENSE,
      `Savings: ${primaryGoal.name}`,
      Math.round(config.savingsTarget * 0.1),
      config.defaultCurrency,
      subMonths(thisMonth, 1),
      TransactionSource.MANUAL,
    );
    savingsTx2.savingsGoal = primaryGoal;
    em.persist(savingsTx2);

    const history = [
      new NotificationHistory(
        user,
        `Welcome ${config.fullName}`,
        'Your account is ready with seeded data.',
        NotificationCategory.SYSTEM,
        { screen: 'index' },
      ),
      new NotificationHistory(
        user,
        'Budget Alert',
        `Watch ${categories.dining.name} spending this month.`,
        NotificationCategory.BUDGET,
        { screen: 'BudgetOverview', categoryId: categories.dining.id },
      ),
    ];
    history.forEach((h) => {
      h.status = NotificationStatus.SENT;
      em.persist(h);
    });
  }

  private createCategories(user: User, colorOffset: number): UserCategories {
    const colorAt = (index: number): string =>
      CATEGORY_COLOR_PALETTE[(index + colorOffset) % CATEGORY_COLOR_PALETTE.length];

    return {
      housing: new Category(user, 'Housing & Rent', 'home', colorAt(0), 1),
      food: new Category(user, 'Food & Groceries', 'shopping-cart', colorAt(1), 2),
      dining: new Category(user, 'Dining & Drinks', 'utensils', colorAt(2), 3),
      transport: new Category(user, 'Transportation', 'car', colorAt(3), 4),
      utilities: new Category(user, 'Bills & Utilities', 'zap', colorAt(4), 5),
      entertainment: new Category(user, 'Entertainment', 'film', colorAt(5), 6),
      shopping: new Category(user, 'Shopping', 'shopping-bag', colorAt(6), 7),
      health: new Category(user, 'Health & Fitness', 'heart-pulse', colorAt(7), 8),
      subscriptions: new Category(user, 'Subscriptions', 'tv', colorAt(8), 9),
      savings: new Category(user, 'Savings & Investments', 'piggy-bank', colorAt(9), 10),
      other: new Category(user, 'Other', 'folder', colorAt(10), 11),
      salary: new Category(user, 'Salary', 'banknote', colorAt(11), 12),
      freelance: new Category(user, 'Freelance', 'briefcase', colorAt(12), 13),
    };
  }
}
