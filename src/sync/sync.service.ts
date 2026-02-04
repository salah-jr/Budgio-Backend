import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityManager, EntityRepository } from '@mikro-orm/postgresql';
import { User } from '../entities/user.entity';
import { Transaction } from '../entities/transaction.entity';
import { Category } from '../entities/category.entity';
import { MonthlyBudget } from '../entities/monthly-budget.entity';
import { Income } from '../entities/income.entity';
import { SavingsGoal } from '../entities/savings-goal.entity';
import { SavingsContribution } from '../entities/savings-contribution.entity';
import { MonthlyReport } from '../entities/monthly-report.entity';
import { ChatSession } from '../entities/chat-session.entity';
import { ChatMessage } from '../entities/chat-message.entity';
import { SyncPushDto } from './dto/sync-push.dto';
import { SyncPullResponse, SyncPushResult } from './sync.types';
import { pushBudgets } from './handlers/budgets.handler';
import { pushCategories } from './handlers/categories.handler';
import { pushIncome } from './handlers/income.handler';
import { pushSavingsContributions } from './handlers/savings-contributions.handler';
import { pushSavingsGoals } from './handlers/savings-goals.handler';
import { pushTransactions } from './handlers/transactions.handler';
import {
  serializeBudget,
  serializeCategory,
  serializeChatMessage,
  serializeChatSession,
  serializeIncome,
  serializeMonthlyReport,
  serializeSavingsContribution,
  serializeSavingsGoal,
  serializeTransaction,
} from './sync.serializers';

@Injectable()
export class SyncService {
  constructor(
    private readonly em: EntityManager,
    @InjectRepository(Transaction)
    private readonly transactionRepo: EntityRepository<Transaction>,
    @InjectRepository(Category)
    private readonly categoryRepo: EntityRepository<Category>,
    @InjectRepository(MonthlyBudget)
    private readonly budgetRepo: EntityRepository<MonthlyBudget>,
    @InjectRepository(Income)
    private readonly incomeRepo: EntityRepository<Income>,
    @InjectRepository(SavingsGoal)
    private readonly savingsGoalRepo: EntityRepository<SavingsGoal>,
    @InjectRepository(SavingsContribution)
    private readonly savingsContributionRepo: EntityRepository<SavingsContribution>,
    @InjectRepository(MonthlyReport)
    private readonly monthlyReportRepo: EntityRepository<MonthlyReport>,
    @InjectRepository(ChatSession)
    private readonly chatSessionRepo: EntityRepository<ChatSession>,
    @InjectRepository(ChatMessage)
    private readonly chatMessageRepo: EntityRepository<ChatMessage>,
  ) {}

  async pullChanges(
    user: User,
    lastPulledAt: Date | null,
  ): Promise<SyncPullResponse> {
    const twoYearsAgo = this.getTwoYearsAgo();
    const sinceDate = lastPulledAt || twoYearsAgo;

    const [
      transactions,
      categories,
      budgets,
      income,
      savingsGoals,
      savingsContributions,
      monthlyReports,
      chatSessions,
      chatMessages,
    ] = await Promise.all([
      this.transactionRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
        date: { $gte: twoYearsAgo },
      }),
      this.categoryRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
      }),
      this.budgetRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
        month: { $gte: twoYearsAgo },
      }),
      this.incomeRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
        month: { $gte: twoYearsAgo },
      }),
      this.savingsGoalRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
      }),
      this.savingsContributionRepo.find({
        savingsGoal: { user: user.id },
        updatedAt: { $gte: sinceDate },
        date: { $gte: twoYearsAgo },
      }),
      this.monthlyReportRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
        month: { $gte: twoYearsAgo },
      }),
      this.chatSessionRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
      }),
      this.chatMessageRepo.find({
        session: { user: user.id },
        updatedAt: { $gte: sinceDate },
      }),
    ]);

    return {
      transactions: transactions.map(serializeTransaction),
      categories: categories.map(serializeCategory),
      budgets: budgets.map(serializeBudget),
      income: income.map(serializeIncome),
      savingsGoals: savingsGoals.map(serializeSavingsGoal),
      savingsContributions: savingsContributions.map(
        serializeSavingsContribution,
      ),
      monthlyReports: monthlyReports.map(serializeMonthlyReport),
      chatSessions: chatSessions.map(serializeChatSession),
      chatMessages: chatMessages.map(serializeChatMessage),
      pulledAt: new Date(),
    };
  }

  private getTwoYearsAgo(): Date {
    const date = new Date();
    date.setFullYear(date.getFullYear() - 2);
    return date;
  }

  async pushChanges(
    user: User,
    changes: SyncPushDto,
  ): Promise<{ results: SyncPushResult[] }> {
    const results: SyncPushResult[] = [];
    const tempIdMap = new Map<string, string>();

    if (changes.categories?.length) {
      const categoryResults = await this.em.transactional(async (em) => {
        return await pushCategories(user, changes.categories!, em, tempIdMap);
      });
      results.push(...(categoryResults as SyncPushResult[]));
    }

    if (changes.savingsGoals?.length) {
      const goalResults = await this.em.transactional(async (em) => {
        return await pushSavingsGoals(
          user,
          changes.savingsGoals!,
          em,
          tempIdMap,
        );
      });
      results.push(...(goalResults as SyncPushResult[]));
    }

    if (changes.transactions?.length) {
      const transactionResults = await this.em.transactional(async (em) => {
        return await pushTransactions(
          user,
          changes.transactions!,
          em,
          tempIdMap,
        );
      });
      results.push(...(transactionResults as SyncPushResult[]));
    }

    if (changes.budgets?.length) {
      const budgetResults = await this.em.transactional(async (em) => {
        return await pushBudgets(user, changes.budgets!, em, tempIdMap);
      });
      results.push(...(budgetResults as SyncPushResult[]));
    }

    if (changes.income?.length) {
      const incomeResults = await this.em.transactional(async (em) => {
        return await pushIncome(user, changes.income!, em);
      });
      results.push(...(incomeResults as SyncPushResult[]));
    }

    if (changes.savingsContributions?.length) {
      const contributionResults = await this.em.transactional(async (em) => {
        return await pushSavingsContributions(
          user,
          changes.savingsContributions!,
          em,
          tempIdMap,
        );
      });
      results.push(...(contributionResults as SyncPushResult[]));
    }

    return { results };
  }
}
