import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityManager, EntityRepository } from '@mikro-orm/postgresql';
import { User } from '../entities/user.entity';
import {
  Transaction,
  TransactionType,
  TransactionSource,
} from '../entities/transaction.entity';
import { Category } from '../entities/category.entity';
import { MonthlyBudget } from '../entities/monthly-budget.entity';
import { Income } from '../entities/income.entity';
import { SavingsGoal, SavingsGoalStatus } from '../entities/savings-goal.entity';
import {
  SavingsContribution,
  ContributionType,
} from '../entities/savings-contribution.entity';
import { MonthlyReport } from '../entities/monthly-report.entity';
import { ChatSession } from '../entities/chat-session.entity';
import { ChatMessage } from '../entities/chat-message.entity';
import { SyncPushDto } from './dto/sync-push.dto';

export type SyncResultStatus =
  | 'created'
  | 'updated'
  | 'conflict_server_wins'
  | 'deleted'
  | 'error';

export interface SyncResult {
  entityType: string;
  clientId?: string;
  serverId?: string;
  status: SyncResultStatus;
  serverRecord?: any;
  error?: string;
}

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
  ) { }

  async pullChanges(user: User, lastPulledAt: Date | null) {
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
      this.transactionRepo.find(
        {
          user: user.id,
          updatedAt: { $gte: sinceDate },
          date: { $gte: twoYearsAgo },
        },
        { populate: ['category'] },
      ),
      this.categoryRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
      }),
      this.budgetRepo.find(
        {
          user: user.id,
          updatedAt: { $gte: sinceDate },
          month: { $gte: twoYearsAgo },
        },
        { populate: ['category'] },
      ),
      this.incomeRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
        month: { $gte: twoYearsAgo },
      }),
      this.savingsGoalRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
      }),
      this.savingsContributionRepo.find(
        {
          savingsGoal: { user: user.id },
          updatedAt: { $gte: sinceDate },
          date: { $gte: twoYearsAgo },
        },
        { populate: ['savingsGoal'] },
      ),
      this.monthlyReportRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
        month: { $gte: twoYearsAgo },
      }),
      this.chatSessionRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
      }),
      this.chatMessageRepo.find(
        {
          session: { user: user.id },
          updatedAt: { $gte: sinceDate },
        },
        { populate: ['session'] },
      ),
    ]);

    return {
      transactions: this.serializeEntities(transactions),
      categories: this.serializeEntities(categories),
      budgets: this.serializeEntities(budgets),
      income: this.serializeEntities(income),
      savingsGoals: this.serializeEntities(savingsGoals),
      savingsContributions: this.serializeEntities(savingsContributions),
      monthlyReports: this.serializeEntities(monthlyReports),
      chatSessions: this.serializeEntities(chatSessions),
      chatMessages: this.serializeEntities(chatMessages),
      pulledAt: new Date(),
    };
  }

  private getTwoYearsAgo(): Date {
    const date = new Date();
    date.setFullYear(date.getFullYear() - 2);
    return date;
  }

  private serializeEntities(entities: any[]): any[] {
    return entities.map((entity) => {
      const serialized = entity.toJSON();
      return {
        ...serialized,
        serverId: entity.id,
      };
    });
  }

  async pushChanges(
    user: User,
    changes: SyncPushDto,
  ): Promise<{ results: SyncResult[] }> {
    return await this.em.transactional(async (em) => {
      const results: SyncResult[] = [];

      const categoryIdMap = new Map<string, string>();
      const savingsGoalIdMap = new Map<string, string>();

      if (changes.categories?.length) {
        const categoryResults = await this.pushCategories(
          user,
          changes.categories,
          em,
        );
        results.push(...categoryResults);

        for (const result of categoryResults) {
          if (result.clientId && result.serverId) {
            categoryIdMap.set(result.clientId, result.serverId);
          }
        }
      }

      if (changes.transactions?.length) {
        const transactionResults = await this.pushTransactions(
          user,
          changes.transactions,
          em,
          categoryIdMap,
        );
        results.push(...transactionResults);
      }

      if (changes.budgets?.length) {
        const budgetResults = await this.pushBudgets(
          user,
          changes.budgets,
          em,
          categoryIdMap,
        );
        results.push(...budgetResults);
      }

      if (changes.income?.length) {
        const incomeResults = await this.pushIncome(user, changes.income, em);
        results.push(...incomeResults);
      }

      if (changes.savingsGoals?.length) {
        const savingsGoalResults = await this.pushSavingsGoals(
          user,
          changes.savingsGoals,
          em,
        );
        results.push(...savingsGoalResults);

        for (const result of savingsGoalResults) {
          if (result.clientId && result.serverId) {
            savingsGoalIdMap.set(result.clientId, result.serverId);
          }
        }
      }

      if (changes.savingsContributions?.length) {
        const contributionResults = await this.pushSavingsContributions(
          user,
          changes.savingsContributions,
          em,
          savingsGoalIdMap,
        );
        results.push(...contributionResults);
      }

      await em.flush();

      return { results };
    });
  }

  private async pushCategories(
    user: User,
    records: any[],
    em: EntityManager,
  ): Promise<SyncResult[]> {
    const results: SyncResult[] = [];

    for (const record of records) {
      try {
        const result = await this.processCategoryRecord(user, record, em);
        results.push(result);
      } catch (error) {
        results.push({
          entityType: 'category',
          clientId: record.id,
          serverId: record.serverId,
          status: 'error',
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return results;
  }

  private async processCategoryRecord(
    user: User,
    record: any,
    em: EntityManager,
  ): Promise<SyncResult> {
    const clientUpdatedAt = new Date(record.updatedAt);
    if (isNaN(clientUpdatedAt.getTime())) {
      throw new Error('Invalid updatedAt timestamp');
    }

    if (!record.serverId) {
      const category = new Category(
        user,
        record.name,
        record.icon,
        record.color,
        record.displayOrder ?? 0,
      );
      if (record.isDefault !== undefined) category.isDefault = record.isDefault;
      em.persist(category);

      return {
        entityType: 'category',
        clientId: record.id,
        serverId: category.id,
        status: 'created',
        serverRecord: this.serializeEntity(category),
      };
    }

    const existing = await em.findOne(Category, {
      id: record.serverId,
      user: user.id,
    });

    if (!existing) {
      const category = new Category(
        user,
        record.name,
        record.icon,
        record.color,
        record.displayOrder ?? 0,
      );
      category.id = record.serverId;
      if (record.isDefault !== undefined) category.isDefault = record.isDefault;
      em.persist(category);

      return {
        entityType: 'category',
        clientId: record.id,
        serverId: category.id,
        status: 'created',
        serverRecord: this.serializeEntity(category),
      };
    }

    if (record.isDeleted) {
      existing.deletedAt = new Date();
      return {
        entityType: 'category',
        clientId: record.id,
        serverId: existing.id,
        status: 'deleted',
      };
    }

    if (clientUpdatedAt > existing.updatedAt) {
      em.assign(existing, {
        name: record.name,
        icon: record.icon,
        color: record.color,
        displayOrder: record.displayOrder ?? existing.displayOrder,
        isDefault: record.isDefault ?? existing.isDefault,
        updatedAt: clientUpdatedAt,
      });

      return {
        entityType: 'category',
        clientId: record.id,
        serverId: existing.id,
        status: 'updated',
        serverRecord: this.serializeEntity(existing),
      };
    }

    return {
      entityType: 'category',
      clientId: record.id,
      serverId: existing.id,
      status: 'conflict_server_wins',
      serverRecord: this.serializeEntity(existing),
    };
  }

  private async pushTransactions(
    user: User,
    records: any[],
    em: EntityManager,
    categoryIdMap: Map<string, string>,
  ): Promise<SyncResult[]> {
    const results: SyncResult[] = [];

    for (const record of records) {
      try {
        const result = await this.processTransactionRecord(user, record, em, categoryIdMap);
        results.push(result);
      } catch (error) {
        results.push({
          entityType: 'transaction',
          clientId: record.id,
          serverId: record.serverId,
          status: 'error',
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return results;
  }

  private async processTransactionRecord(
    user: User,
    record: any,
    em: EntityManager,
    categoryIdMap: Map<string, string>,
  ): Promise<SyncResult> {
    const clientUpdatedAt = new Date(record.updatedAt);
    if (isNaN(clientUpdatedAt.getTime())) {
      throw new Error('Invalid updatedAt timestamp');
    }

    if (!record.serverId) {
      const transaction = new Transaction(
        user,
        (record.type || TransactionType.EXPENSE).toLowerCase() as TransactionType,
        record.title,
        record.amount,
        record.currency || user.defaultCurrency,
        new Date(record.date),
        (record.source || TransactionSource.MANUAL).toLowerCase() as TransactionSource,
      );
      if (record.description) transaction.description = record.description;
      if (record.metadata) transaction.metadata = record.metadata;
      if (record.categoryId) {
        const resolvedCategoryId = record.categoryId.startsWith('temp_')
          ? (categoryIdMap.get(record.categoryId) || record.categoryId)
          : record.categoryId;
        const category = await em.findOne(Category, {
          id: resolvedCategoryId,
          user: user.id,
        });
        if (category) transaction.category = category;
      }
      em.persist(transaction);

      return {
        entityType: 'transaction',
        clientId: record.id,
        serverId: transaction.id,
        status: 'created',
        serverRecord: this.serializeEntity(transaction),
      };
    }

    const existing = await em.findOne(Transaction, {
      id: record.serverId,
      user: user.id,
    });

    if (!existing) {
      const transaction = new Transaction(
        user,
        (record.type || TransactionType.EXPENSE).toLowerCase() as TransactionType,
        record.title,
        record.amount,
        record.currency || user.defaultCurrency,
        new Date(record.date),
        (record.source || TransactionSource.MANUAL).toLowerCase() as TransactionSource,
      );
      transaction.id = record.serverId;
      if (record.description) transaction.description = record.description;
      if (record.metadata) transaction.metadata = record.metadata;
      if (record.categoryId) {
        const resolvedCategoryId = record.categoryId.startsWith('temp_')
          ? (categoryIdMap.get(record.categoryId) || record.categoryId)
          : record.categoryId;
        const category = await em.findOne(Category, {
          id: resolvedCategoryId,
          user: user.id,
        });
        if (category) transaction.category = category;
      }
      em.persist(transaction);

      return {
        entityType: 'transaction',
        clientId: record.id,
        serverId: transaction.id,
        status: 'created',
        serverRecord: this.serializeEntity(transaction),
      };
    }

    if (record.isDeleted) {
      em.remove(existing);
      return {
        entityType: 'transaction',
        clientId: record.id,
        serverId: existing.id,
        status: 'deleted',
      };
    }

    if (clientUpdatedAt > existing.updatedAt) {
      const updateData: any = {
        type: record.type ? record.type.toLowerCase() : existing.type,
        title: record.title ?? existing.title,
        amount: record.amount ?? existing.amount,
        currency: record.currency ?? existing.currency,
        date: record.date ? new Date(record.date) : existing.date,
        source: record.source ? record.source.toLowerCase() : existing.source,
        description: record.description ?? existing.description,
        metadata: record.metadata ?? existing.metadata,
        updatedAt: clientUpdatedAt,
      };

      em.assign(existing, updateData);

      if (record.categoryId !== undefined) {
        if (record.categoryId) {
          const resolvedCategoryId = record.categoryId.startsWith('temp_')
            ? (categoryIdMap.get(record.categoryId) || record.categoryId)
            : record.categoryId;
          const category = await em.findOne(Category, {
            id: resolvedCategoryId,
            user: user.id,
          });
          if (category) existing.category = category;
        } else {
          existing.category = undefined;
        }
      }

      return {
        entityType: 'transaction',
        clientId: record.id,
        serverId: existing.id,
        status: 'updated',
        serverRecord: this.serializeEntity(existing),
      };
    }

    return {
      entityType: 'transaction',
      clientId: record.id,
      serverId: existing.id,
      status: 'conflict_server_wins',
      serverRecord: this.serializeEntity(existing),
    };
  }

  private async pushBudgets(
    user: User,
    records: any[],
    em: EntityManager,
    categoryIdMap: Map<string, string>,
  ): Promise<SyncResult[]> {
    const results: SyncResult[] = [];

    for (const record of records) {
      try {
        const result = await this.processBudgetRecord(user, record, em, categoryIdMap);
        results.push(result);
      } catch (error) {
        results.push({
          entityType: 'budget',
          clientId: record.id,
          serverId: record.serverId,
          status: 'error',
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return results;
  }

  private async processBudgetRecord(
    user: User,
    record: any,
    em: EntityManager,
    categoryIdMap: Map<string, string>,
  ): Promise<SyncResult> {
    const clientUpdatedAt = new Date(record.updatedAt);
    if (isNaN(clientUpdatedAt.getTime())) {
      throw new Error('Invalid updatedAt timestamp');
    }

    let category: Category | null = null;
    if (record.categoryId) {
      const resolvedCategoryId = record.categoryId.startsWith('temp_')
        ? (categoryIdMap.get(record.categoryId) || record.categoryId)
        : record.categoryId;
      category = await em.findOne(Category, {
        id: resolvedCategoryId,
        user: user.id,
      });
    }

    if (!record.serverId) {
      if (!category) {
        throw new Error('Category not found for budget');
      }

      const budget = new MonthlyBudget(
        user,
        category,
        new Date(record.month),
        record.allocatedAmount,
      );
      if (record.currentSpending !== undefined) {
        budget.currentSpending = record.currentSpending;
      }
      em.persist(budget);

      return {
        entityType: 'budget',
        clientId: record.id,
        serverId: budget.id,
        status: 'created',
        serverRecord: this.serializeEntity(budget),
      };
    }

    const existing = await em.findOne(MonthlyBudget, {
      id: record.serverId,
      user: user.id,
    });

    if (!existing) {
      if (!category) {
        throw new Error('Category not found for budget');
      }

      const budget = new MonthlyBudget(
        user,
        category,
        new Date(record.month),
        record.allocatedAmount,
      );
      budget.id = record.serverId;
      if (record.currentSpending !== undefined) {
        budget.currentSpending = record.currentSpending;
      }
      em.persist(budget);

      return {
        entityType: 'budget',
        clientId: record.id,
        serverId: budget.id,
        status: 'created',
        serverRecord: this.serializeEntity(budget),
      };
    }

    if (record.isDeleted) {
      em.remove(existing);
      return {
        entityType: 'budget',
        clientId: record.id,
        serverId: existing.id,
        status: 'deleted',
      };
    }

    if (clientUpdatedAt > existing.updatedAt) {
      em.assign(existing, {
        allocatedAmount: record.allocatedAmount ?? existing.allocatedAmount,
        currentSpending: record.currentSpending ?? existing.currentSpending,
        month: record.month ? new Date(record.month) : existing.month,
        updatedAt: clientUpdatedAt,
      });

      if (category) {
        existing.category = category;
      }

      return {
        entityType: 'budget',
        clientId: record.id,
        serverId: existing.id,
        status: 'updated',
        serverRecord: this.serializeEntity(existing),
      };
    }

    return {
      entityType: 'budget',
      clientId: record.id,
      serverId: existing.id,
      status: 'conflict_server_wins',
      serverRecord: this.serializeEntity(existing),
    };
  }

  private async pushIncome(
    user: User,
    records: any[],
    em: EntityManager,
  ): Promise<SyncResult[]> {
    const results: SyncResult[] = [];

    for (const record of records) {
      try {
        const result = await this.processIncomeRecord(user, record, em);
        results.push(result);
      } catch (error) {
        results.push({
          entityType: 'income',
          clientId: record.id,
          serverId: record.serverId,
          status: 'error',
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return results;
  }

  private async processIncomeRecord(
    user: User,
    record: any,
    em: EntityManager,
  ): Promise<SyncResult> {
    const clientUpdatedAt = new Date(record.updatedAt);
    if (isNaN(clientUpdatedAt.getTime())) {
      throw new Error('Invalid updatedAt timestamp');
    }

    if (!record.serverId) {
      const income = new Income(
        user,
        record.name,
        record.amount,
        record.currency || user.defaultCurrency,
        new Date(record.month),
      );
      if (record.notes) income.notes = record.notes;
      em.persist(income);

      return {
        entityType: 'income',
        clientId: record.id,
        serverId: income.id,
        status: 'created',
        serverRecord: this.serializeEntity(income),
      };
    }

    const existing = await em.findOne(Income, {
      id: record.serverId,
      user: user.id,
    });

    if (!existing) {
      const income = new Income(
        user,
        record.name,
        record.amount,
        record.currency || user.defaultCurrency,
        new Date(record.month),
      );
      income.id = record.serverId;
      if (record.notes) income.notes = record.notes;
      em.persist(income);

      return {
        entityType: 'income',
        clientId: record.id,
        serverId: income.id,
        status: 'created',
        serverRecord: this.serializeEntity(income),
      };
    }

    if (record.isDeleted) {
      em.remove(existing);
      return {
        entityType: 'income',
        clientId: record.id,
        serverId: existing.id,
        status: 'deleted',
      };
    }

    if (clientUpdatedAt > existing.updatedAt) {
      em.assign(existing, {
        name: record.name ?? existing.name,
        amount: record.amount ?? existing.amount,
        currency: record.currency ?? existing.currency,
        month: record.month ? new Date(record.month) : existing.month,
        notes: record.notes ?? existing.notes,
        updatedAt: clientUpdatedAt,
      });

      return {
        entityType: 'income',
        clientId: record.id,
        serverId: existing.id,
        status: 'updated',
        serverRecord: this.serializeEntity(existing),
      };
    }

    return {
      entityType: 'income',
      clientId: record.id,
      serverId: existing.id,
      status: 'conflict_server_wins',
      serverRecord: this.serializeEntity(existing),
    };
  }

  private async pushSavingsGoals(
    user: User,
    records: any[],
    em: EntityManager,
  ): Promise<SyncResult[]> {
    const results: SyncResult[] = [];

    for (const record of records) {
      try {
        const result = await this.processSavingsGoalRecord(user, record, em);
        results.push(result);
      } catch (error) {
        results.push({
          entityType: 'savingsGoal',
          clientId: record.id,
          serverId: record.serverId,
          status: 'error',
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return results;
  }

  private async processSavingsGoalRecord(
    user: User,
    record: any,
    em: EntityManager,
  ): Promise<SyncResult> {
    const clientUpdatedAt = new Date(record.updatedAt);
    if (isNaN(clientUpdatedAt.getTime())) {
      throw new Error('Invalid updatedAt timestamp');
    }

    if (!record.serverId) {
      const savingsGoal = new SavingsGoal(
        user,
        record.name,
        record.targetAmount,
      );
      if (record.currentAmount !== undefined)
        savingsGoal.currentAmount = record.currentAmount;
      if (record.deadline) savingsGoal.deadline = new Date(record.deadline);
      if (record.isGeneralBox !== undefined)
        savingsGoal.isGeneralBox = record.isGeneralBox;
      if (record.status) {
        savingsGoal.status = record.status.toLowerCase() as SavingsGoalStatus;
      }
      em.persist(savingsGoal);

      return {
        entityType: 'savingsGoal',
        clientId: record.id,
        serverId: savingsGoal.id,
        status: 'created',
        serverRecord: this.serializeEntity(savingsGoal),
      };
    }

    const existing = await em.findOne(SavingsGoal, {
      id: record.serverId,
      user: user.id,
    });

    if (!existing) {
      const savingsGoal = new SavingsGoal(
        user,
        record.name,
        record.targetAmount,
      );
      savingsGoal.id = record.serverId;
      if (record.currentAmount !== undefined)
        savingsGoal.currentAmount = record.currentAmount;
      if (record.deadline) savingsGoal.deadline = new Date(record.deadline);
      if (record.isGeneralBox !== undefined)
        savingsGoal.isGeneralBox = record.isGeneralBox;
      if (record.status) {
        savingsGoal.status = record.status.toLowerCase() as SavingsGoalStatus;
      }
      em.persist(savingsGoal);

      return {
        entityType: 'savingsGoal',
        clientId: record.id,
        serverId: savingsGoal.id,
        status: 'created',
        serverRecord: this.serializeEntity(savingsGoal),
      };
    }

    if (record.isDeleted) {
      existing.deletedAt = new Date();
      return {
        entityType: 'savingsGoal',
        clientId: record.id,
        serverId: existing.id,
        status: 'deleted',
      };
    }

    if (clientUpdatedAt > existing.updatedAt) {
      em.assign(existing, {
        name: record.name ?? existing.name,
        targetAmount: record.targetAmount ?? existing.targetAmount,
        currentAmount: record.currentAmount ?? existing.currentAmount,
        deadline: record.deadline
          ? new Date(record.deadline)
          : existing.deadline,
        isGeneralBox: record.isGeneralBox ?? existing.isGeneralBox,
        status: record.status ? record.status.toLowerCase() : existing.status,
        updatedAt: clientUpdatedAt,
      });

      return {
        entityType: 'savingsGoal',
        clientId: record.id,
        serverId: existing.id,
        status: 'updated',
        serverRecord: this.serializeEntity(existing),
      };
    }

    return {
      entityType: 'savingsGoal',
      clientId: record.id,
      serverId: existing.id,
      status: 'conflict_server_wins',
      serverRecord: this.serializeEntity(existing),
    };
  }

  private async pushSavingsContributions(
    user: User,
    records: any[],
    em: EntityManager,
    savingsGoalIdMap: Map<string, string>,
  ): Promise<SyncResult[]> {
    const results: SyncResult[] = [];

    for (const record of records) {
      try {
        const result = await this.processSavingsContributionRecord(
          user,
          record,
          em,
          savingsGoalIdMap,
        );
        results.push(result);
      } catch (error) {
        results.push({
          entityType: 'savingsContribution',
          clientId: record.id,
          serverId: record.serverId,
          status: 'error',
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return results;
  }

  private async processSavingsContributionRecord(
    user: User,
    record: any,
    em: EntityManager,
    savingsGoalIdMap: Map<string, string>,
  ): Promise<SyncResult> {
    const clientUpdatedAt = new Date(record.updatedAt);
    if (isNaN(clientUpdatedAt.getTime())) {
      throw new Error('Invalid updatedAt timestamp');
    }

    let savingsGoal: SavingsGoal | null = null;
    if (record.savingsGoalId) {
      const resolvedGoalId = record.savingsGoalId.startsWith('temp_')
        ? (savingsGoalIdMap.get(record.savingsGoalId) || record.savingsGoalId)
        : record.savingsGoalId;
      savingsGoal = await em.findOne(SavingsGoal, {
        id: resolvedGoalId,
        user: user.id,
      });
    }

    if (!record.serverId) {
      if (!savingsGoal) {
        throw new Error('Savings goal not found for contribution');
      }

      const contribution = new SavingsContribution(
        user,
        savingsGoal,
        record.amount,
        (record.type || ContributionType.CONTRIBUTION).toLowerCase() as ContributionType,
        new Date(record.date),
      );
      if (record.notes) contribution.notes = record.notes;
      em.persist(contribution);

      return {
        entityType: 'savingsContribution',
        clientId: record.id,
        serverId: contribution.id,
        status: 'created',
        serverRecord: this.serializeEntity(contribution),
      };
    }

    const existing = await em.findOne(SavingsContribution, {
      id: record.serverId,
      savingsGoal: { user: user.id },
    });

    if (!existing) {
      if (!savingsGoal) {
        throw new Error('Savings goal not found for contribution');
      }

      const contribution = new SavingsContribution(
        user,
        savingsGoal,
        record.amount,
        (record.type || ContributionType.CONTRIBUTION).toLowerCase() as ContributionType,
        new Date(record.date),
      );
      contribution.id = record.serverId;
      if (record.notes) contribution.notes = record.notes;
      em.persist(contribution);

      return {
        entityType: 'savingsContribution',
        clientId: record.id,
        serverId: contribution.id,
        status: 'created',
        serverRecord: this.serializeEntity(contribution),
      };
    }

    if (record.isDeleted) {
      em.remove(existing);
      return {
        entityType: 'savingsContribution',
        clientId: record.id,
        serverId: existing.id,
        status: 'deleted',
      };
    }

    if (clientUpdatedAt > existing.updatedAt) {
      em.assign(existing, {
        amount: record.amount ?? existing.amount,
        type: record.type ? record.type.toLowerCase() : existing.type,
        date: record.date ? new Date(record.date) : existing.date,
        notes: record.notes ?? existing.notes,
        updatedAt: clientUpdatedAt,
      });

      if (savingsGoal) {
        existing.savingsGoal = savingsGoal;
      }

      return {
        entityType: 'savingsContribution',
        clientId: record.id,
        serverId: existing.id,
        status: 'updated',
        serverRecord: this.serializeEntity(existing),
      };
    }

    return {
      entityType: 'savingsContribution',
      clientId: record.id,
      serverId: existing.id,
      status: 'conflict_server_wins',
      serverRecord: this.serializeEntity(existing),
    };
  }

  private serializeEntity(entity: any): any {
    const serialized = entity.toJSON();
    return {
      ...serialized,
      serverId: entity.id,
    };
  }
}
