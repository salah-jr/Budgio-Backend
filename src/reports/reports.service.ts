import {
  Injectable,
  NotFoundException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { MonthlyReport } from '../entities/monthly-report.entity';
import { WeeklyReport } from '../entities/weekly-report.entity';
import { Income } from '../entities/income.entity';
import { Transaction, TransactionType } from '../entities/transaction.entity';
import { MonthlyBudget } from '../entities/monthly-budget.entity';
import { User } from '../entities/user.entity';
import { AiAdvisorService } from '../ai-advisor/ai-advisor.service';
import { Insight, InsightType } from '../entities/insight.entity';

interface InsightData {
  content: string;
  type: InsightType;
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly em: EntityManager,
    @InjectRepository(MonthlyReport)
    private readonly reportRepository: EntityRepository<MonthlyReport>,
    @InjectRepository(Income)
    private readonly incomeRepository: EntityRepository<Income>,
    @InjectRepository(Transaction)
    private readonly transactionRepository: EntityRepository<Transaction>,
    @InjectRepository(MonthlyBudget)
    private readonly budgetRepository: EntityRepository<MonthlyBudget>,
    @InjectRepository(WeeklyReport)
    private readonly weeklyReportRepository: EntityRepository<WeeklyReport>,
    @Inject(forwardRef(() => AiAdvisorService))
    private readonly aiAdvisorService: AiAdvisorService,
  ) {}

  async generateReport(userId: string, date: Date): Promise<MonthlyReport> {
    const user = await this.em.findOne(User, { id: userId });
    if (!user) throw new NotFoundException('User not found');

    const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
    const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0);

    const incomes = await this.incomeRepository.find({
      user: { id: userId },
      month: { $gte: startOfMonth, $lte: endOfMonth },
    });
    const totalIncome = incomes.reduce(
      (sum, inc) => sum + Number(inc.amount),
      0,
    );

    // Regular expense transactions (excluding savings-linked ones)
    const expenseTransactions = await this.transactionRepository.find(
      {
        user: { id: userId },
        date: { $gte: startOfMonth, $lte: endOfMonth },
        type: TransactionType.EXPENSE,
        savingsGoal: null,
      },
      { populate: ['category'] },
    );

    let totalSpent = 0;
    const categoryBreakdown: Record<string, number> = {};

    for (const tx of expenseTransactions) {
      const amount = Number(tx.amount);
      totalSpent += amount;
      const categoryName = tx.category?.name || 'Uncategorized';
      categoryBreakdown[categoryName] =
        (categoryBreakdown[categoryName] || 0) + amount;
    }

    // Savings-linked transactions for totalSaved computation
    const savingsTransactions = await this.transactionRepository.find(
      {
        user: { id: userId },
        date: { $gte: startOfMonth, $lte: endOfMonth },
        savingsGoal: { $ne: null },
        deletedAt: null,
      },
      { populate: ['savingsGoal'] },
    );

    let totalSaved = 0;
    const savingsBreakdown: Record<string, number> = {};

    for (const tx of savingsTransactions) {
      const amount = Number(tx.amount);
      const goalName = tx.savingsGoal?.name || 'Unknown Goal';

      // expense + savingsGoal = contribution (money going in)
      // income + savingsGoal = withdrawal (money coming out)
      if (tx.type === TransactionType.EXPENSE) {
        totalSaved += amount;
        savingsBreakdown[goalName] = (savingsBreakdown[goalName] || 0) + amount;
      } else {
        totalSaved -= amount;
        savingsBreakdown[goalName] = (savingsBreakdown[goalName] || 0) - amount;
      }
    }

    const budgets = await this.budgetRepository.find({
      user: { id: userId },
      month: { $gte: startOfMonth, $lte: endOfMonth },
    });
    const spendingBudget = budgets.reduce(
      (sum, b) => sum + Number(b.allocatedAmount),
      0,
    );

    const unallocatedCash = totalIncome - spendingBudget - totalSaved;
    let report = await this.reportRepository.findOne({
      user: { id: userId },
      month: startOfMonth,
    });

    if (report) {
      report.totalIncome = totalIncome;
      report.totalSpent = totalSpent;
      report.totalSaved = totalSaved;
      report.spendingBudget = spendingBudget;
      report.unallocatedCash = unallocatedCash;
      report.categoryBreakdown = categoryBreakdown;
      report.savingsBreakdown = savingsBreakdown;
      report.generatedAt = new Date();
    } else {
      report = new MonthlyReport(
        user,
        startOfMonth,
        totalIncome,
        totalSpent,
        totalSaved,
        spendingBudget,
        unallocatedCash,
        categoryBreakdown,
        savingsBreakdown,
      );
      this.em.persist(report);
    }

    report.exceededAmount = Math.max(0, totalSpent - spendingBudget);

    await this.em.flush();
    return report;
  }

  async getReport(userId: string, month?: string): Promise<MonthlyReport> {
    const date = month ? new Date(month) : new Date();
    const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);

    const report = await this.reportRepository.findOne(
      {
        user: { id: userId },
        month: startOfMonth,
      },
      { populate: ['insights'] },
    );

    if (!report) {
      return this.generateReport(userId, startOfMonth);
    }

    return report;
  }

  async generateInsights(userId: string): Promise<void> {
    const date = new Date();
    const report = await this.getReport(userId);

    const prompt = `
			Analyze the following financial data for the month of ${date.toLocaleString('default', { month: 'long' })}:
			- Total Income: ${report.totalIncome}
			- Total Spent: ${report.totalSpent}
			- Total Saved: ${report.totalSaved}
			- Spending Budget: ${report.spendingBudget}
			- Unallocated Cash: ${report.unallocatedCash}
			- Category Breakdown: ${JSON.stringify(report.categoryBreakdown)}
			- Savings Breakdown: ${JSON.stringify(report.savingsBreakdown)}

			Provide 3-5 short, actionable insights or observations. 
			Format the response as a JSON array of objects with "content" (string) and "type" (enum: spending, saving, income, general).
			Example: [{"content": "You spent 20% more on food this month.", "type": "spending"}]
		`;

    try {
      const response = await this.aiAdvisorService.getAdvice(prompt);
      const cleanResponse = response
        .replace(/```json/g, '')
        .replace(/```/g, '')
        .trim();
      const insightsData = JSON.parse(cleanResponse) as InsightData[];

      if (Array.isArray(insightsData)) {
        const oldInsights = await this.em.find(Insight, {
          monthlyReport: report,
        });
        this.em.remove(oldInsights);

        for (const item of insightsData) {
          const type = Object.values(InsightType).includes(item.type)
            ? item.type
            : InsightType.GENERAL;
          const insight = new Insight(item.content, type, report);
          this.em.persist(insight);
        }
        await this.em.flush();
      }
    } catch (error) {
      console.error('Error generating insights:', error);
    }
  }

  async generateWeeklyReport(
    userId: string,
    date: Date,
  ): Promise<WeeklyReport> {
    const user = await this.em.findOne(User, { id: userId });
    if (!user) throw new NotFoundException('User not found');

    const day = date.getDay();
    const diff = date.getDate() - day + (day === 0 ? -6 : 1);
    const weekStartDate = new Date(date.setDate(diff));
    weekStartDate.setHours(0, 0, 0, 0);
    const weekEndDate = new Date(weekStartDate);
    weekEndDate.setDate(weekStartDate.getDate() + 6);
    weekEndDate.setHours(23, 59, 59, 999);

    const incomes = await this.incomeRepository.find({
      user: { id: userId },
      month: { $gte: weekStartDate, $lte: weekEndDate },
    });
    const totalIncome = incomes.reduce(
      (sum, inc) => sum + Number(inc.amount),
      0,
    );

    const transactions = await this.transactionRepository.find(
      {
        user: { id: userId },
        date: { $gte: weekStartDate, $lte: weekEndDate },
        type: TransactionType.EXPENSE,
        savingsGoal: null,
      },
      { populate: ['category'] },
    );

    let totalSpent = 0;
    const categoryBreakdown: Record<string, number> = {};
    const spendingTrend: Record<string, number> = {};

    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStartDate);
      d.setDate(d.getDate() + i);
      spendingTrend[d.toISOString().split('T')[0]] = 0;
    }

    for (const tx of transactions) {
      const amount = Number(tx.amount);
      totalSpent += amount;

      const categoryName = tx.category?.name || 'Uncategorized';
      categoryBreakdown[categoryName] =
        (categoryBreakdown[categoryName] || 0) + amount;

      const txDate = new Date(tx.date).toISOString().split('T')[0];
      if (spendingTrend[txDate] !== undefined) {
        spendingTrend[txDate] += amount;
      }
    }

    const transactionCount = transactions.length;
    const averageTransactionValue =
      transactionCount > 0 ? totalSpent / transactionCount : 0;

    const monthDate = new Date(
      weekStartDate.getFullYear(),
      weekStartDate.getMonth(),
      1,
    );
    const monthlyBudgets = await this.budgetRepository.find({
      user: { id: userId },
      month: monthDate,
    });
    const totalMonthlyBudget = monthlyBudgets.reduce(
      (sum, b) => sum + Number(b.allocatedAmount),
      0,
    );
    const spendingBudget = totalMonthlyBudget / 4;

    const lastWeekStart = new Date(weekStartDate);
    lastWeekStart.setDate(lastWeekStart.getDate() - 7);
    const lastWeekReport = await this.weeklyReportRepository.findOne({
      user: { id: userId },
      weekStartDate: lastWeekStart,
    });

    let percentageChange = 0;
    if (lastWeekReport && lastWeekReport.totalSpent > 0) {
      percentageChange =
        ((totalSpent - lastWeekReport.totalSpent) / lastWeekReport.totalSpent) *
        100;
    } else if (totalSpent > 0) {
      percentageChange = 100;
    }
    let report = await this.weeklyReportRepository.findOne({
      user: { id: userId },
      weekStartDate: weekStartDate,
    });

    if (report) {
      report.totalIncome = totalIncome;
      report.totalSpent = totalSpent;
      report.transactionCount = transactionCount;
      report.averageTransactionValue = averageTransactionValue;
      report.spendingBudget = spendingBudget;
      report.categoryBreakdown = categoryBreakdown;
      report.spendingTrend = spendingTrend;
      report.percentageChange = percentageChange;
      report.generatedAt = new Date();
    } else {
      report = new WeeklyReport(
        user,
        weekStartDate,
        weekEndDate,
        totalIncome,
        totalSpent,
        transactionCount,
        averageTransactionValue,
        spendingBudget,
        categoryBreakdown,
        spendingTrend,
        percentageChange,
      );
      this.em.persist(report);
    }

    await this.em.flush();
    return report;
  }

  async getWeeklyReports(userId: string): Promise<WeeklyReport[]> {
    return this.weeklyReportRepository.find(
      { user: { id: userId } },
      {
        orderBy: { weekStartDate: 'DESC' },
        populate: ['insights'],
      },
    );
  }

  async getWeeklyReport(
    userId: string,
    startDate: string,
  ): Promise<WeeklyReport> {
    const weekStartDate = new Date(startDate);
    const report = await this.weeklyReportRepository.findOne(
      {
        user: { id: userId },
        weekStartDate: weekStartDate,
      },
      { populate: ['insights'] },
    );

    if (!report) {
      throw new NotFoundException('Weekly report not found');
    }

    return report;
  }

  async generateWeeklyInsights(
    userId: string,
    startDate: string,
  ): Promise<void> {
    const report = await this.getWeeklyReport(userId, startDate);

    const prompt = `
			Analyze the following financial data for the week of ${report.weekStartDate.toLocaleDateString()} to ${report.weekEndDate.toLocaleDateString()}:
			- Total Spent: ${report.totalSpent}
			- Spending Budget: ${report.spendingBudget}
			- % Change vs Last Week: ${report.percentageChange}%
			- Transaction Count: ${report.transactionCount}
			- Avg Transaction: ${report.averageTransactionValue}
			- Category Breakdown: ${JSON.stringify(report.categoryBreakdown)}
			- Spending Trend: ${JSON.stringify(report.spendingTrend)}

			Provide 3-5 short, actionable insights.
			Format as JSON array of objects with "content" (string) and "type" (enum: spending, saving, income, general).
		`;

    try {
      const response = await this.aiAdvisorService.getAdvice(prompt);
      const cleanResponse = response
        .replace(/```json/g, '')
        .replace(/```/g, '')
        .trim();
      const insightsData = JSON.parse(cleanResponse) as InsightData[];

      if (Array.isArray(insightsData)) {
        const oldInsights = await this.em.find(Insight, {
          weeklyReport: report,
        });
        this.em.remove(oldInsights);

        for (const item of insightsData) {
          const type = Object.values(InsightType).includes(item.type)
            ? item.type
            : InsightType.GENERAL;
          const insight = new Insight(item.content, type, report);
          this.em.persist(insight);
        }
        await this.em.flush();
      }
    } catch (error) {
      console.error('Error generating weekly insights:', error);
    }
  }
  async markWeeklyReportViewed(
    userId: string,
    reportId: string,
  ): Promise<WeeklyReport> {
    const report = await this.weeklyReportRepository.findOne({
      id: reportId,
      user: { id: userId },
    });

    if (!report) {
      throw new NotFoundException('Weekly report not found');
    }

    report.viewedAt = new Date();
    await this.em.flush();
    return report;
  }
}
