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
import { SavingsGoal } from '../entities/savings-goal.entity';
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
  ) {}

  async pullChanges(user: User, lastPulledAt: Date | null) {
    const twoYearsAgo = this.getTwoYearsAgo();
    const sinceDate = lastPulledAt || twoYearsAgo;

    // Pull all entities updated since lastPulledAt, filtered by user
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
        date: { $gte: twoYearsAgo }, // Only last 2 years
      }),
      this.categoryRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
      }),
      this.budgetRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
        month: { $gte: twoYearsAgo }, // Only last 2 years
      }),
      this.incomeRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
        month: { $gte: twoYearsAgo }, // Only last 2 years
      }),
      this.savingsGoalRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
      }),
      this.savingsContributionRepo.find({
        savingsGoal: { user: user.id },
        updatedAt: { $gte: sinceDate },
        date: { $gte: twoYearsAgo }, // Only last 2 years
      }),
      this.monthlyReportRepo.find({
        user: user.id,
        updatedAt: { $gte: sinceDate },
        month: { $gte: twoYearsAgo }, // Only last 2 years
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
    return entities.map((entity) => ({
      ...entity,
      serverId: entity.id, // Map backend UUID to serverId for mobile
    }));
  }

  async pushChanges(
    user: User,
    changes: SyncPushDto,
  ): Promise<{ results: SyncResult[] }> {
    return await this.em.transactional(async (em) => {
      const results: SyncResult[] = [];

      // Process each entity type
      if (changes.categories?.length) {
        const categoryResults = await this.pushCategories(
          user,
          changes.categories,
          em,
        );
        results.push(...categoryResults);
      }

      if (changes.transactions?.length) {
        const transactionResults = await this.pushTransactions(
          user,
          changes.transactions,
          em,
        );
        results.push(...transactionResults);
      }

      if (changes.budgets?.length) {
        const budgetResults = await this.pushBudgets(user, changes.budgets, em);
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
      }

      if (changes.savingsContributions?.length) {
        const contributionResults = await this.pushSavingsContributions(
          user,
          changes.savingsContributions,
          em,
        );
        results.push(...contributionResults);
      }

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

    // No serverId = new record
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

    // Find existing record
    const existing = await em.findOne(Category, {
      id: record.serverId,
      user: user.id,
    });

    if (!existing) {
      // Server record doesn't exist - create new one
      const category = new Category(
        user,
        record.name,
        record.icon,
        record.color,
        record.displayOrder ?? 0,
      );
      category.id = record.serverId; // Use the serverId as the new id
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

    // Handle deletion
    if (record.isDeleted) {
      existing.deletedAt = new Date();
      return {
        entityType: 'category',
        clientId: record.id,
        serverId: existing.id,
        status: 'deleted',
      };
    }

    // Compare timestamps - last-write-wins
    if (clientUpdatedAt > existing.updatedAt) {
      // Client wins - update server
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

    // Server wins - return server version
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
  ): Promise<SyncResult[]> {
    const results: SyncResult[] = [];

    for (const record of records) {
      try {
        const result = await this.processTransactionRecord(user, record, em);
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
  ): Promise<SyncResult> {
    const clientUpdatedAt = new Date(record.updatedAt);
    if (isNaN(clientUpdatedAt.getTime())) {
      throw new Error('Invalid updatedAt timestamp');
    }

    // No serverId = new record
    if (!record.serverId) {
      const transaction = new Transaction(
        user,
        record.type || TransactionType.EXPENSE,
        record.title,
        record.amount,
        record.currency || user.defaultCurrency,
        new Date(record.date),
        record.source || TransactionSource.MANUAL,
      );
      if (record.description) transaction.description = record.description;
      if (record.metadata) transaction.metadata = record.metadata;
      if (record.categoryId) {
        const category = await em.findOne(Category, {
          id: record.categoryId,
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

    // Find existing record
    const existing = await em.findOne(Transaction, {
      id: record.serverId,
      user: user.id,
    });

    if (!existing) {
      // Server record doesn't exist - create new one
      const transaction = new Transaction(
        user,
        record.type || TransactionType.EXPENSE,
        record.title,
        record.amount,
        record.currency || user.defaultCurrency,
        new Date(record.date),
        record.source || TransactionSource.MANUAL,
      );
      transaction.id = record.serverId;
      if (record.description) transaction.description = record.description;
      if (record.metadata) transaction.metadata = record.metadata;
      if (record.categoryId) {
        const category = await em.findOne(Category, {
          id: record.categoryId,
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

    // Handle deletion - hard delete for transactions
    if (record.isDeleted) {
      em.remove(existing);
      return {
        entityType: 'transaction',
        clientId: record.id,
        serverId: existing.id,
        status: 'deleted',
      };
    }

    // Compare timestamps - last-write-wins
    if (clientUpdatedAt > existing.updatedAt) {
      // Client wins - update server
      const updateData: any = {
        type: record.type ?? existing.type,
        title: record.title ?? existing.title,
        amount: record.amount ?? existing.amount,
        currency: record.currency ?? existing.currency,
        date: record.date ? new Date(record.date) : existing.date,
        source: record.source ?? existing.source,
        description: record.description ?? existing.description,
        metadata: record.metadata ?? existing.metadata,
        updatedAt: clientUpdatedAt,
      };

      em.assign(existing, updateData);

      if (record.categoryId !== undefined) {
        if (record.categoryId) {
          const category = await em.findOne(Category, {
            id: record.categoryId,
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

    // Server wins - return server version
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
  ): Promise<SyncResult[]> {
    const results: SyncResult[] = [];

    for (const record of records) {
      try {
        const result = await this.processBudgetRecord(user, record, em);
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
  ): Promise<SyncResult> {
    const clientUpdatedAt = new Date(record.updatedAt);
    if (isNaN(clientUpdatedAt.getTime())) {
      throw new Error('Invalid updatedAt timestamp');
    }

    // Find or create category reference
    let category: Category | null = null;
    if (record.categoryId) {
      category = await em.findOne(Category, {
        id: record.categoryId,
        user: user.id,
      });
    }

    // No serverId = new record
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

    // Find existing record
    const existing = await em.findOne(MonthlyBudget, {
      id: record.serverId,
      user: user.id,
    });

    if (!existing) {
      // Server record doesn't exist - create new one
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

    // Handle deletion - hard delete for budgets
    if (record.isDeleted) {
      em.remove(existing);
      return {
        entityType: 'budget',
        clientId: record.id,
        serverId: existing.id,
        status: 'deleted',
      };
    }

    // Compare timestamps - last-write-wins
    if (clientUpdatedAt > existing.updatedAt) {
      // Client wins - update server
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

    // Server wins - return server version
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

    // No serverId = new record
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

    // Find existing record
    const existing = await em.findOne(Income, {
      id: record.serverId,
      user: user.id,
    });

    if (!existing) {
      // Server record doesn't exist - create new one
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

    // Handle deletion - hard delete for income
    if (record.isDeleted) {
      em.remove(existing);
      return {
        entityType: 'income',
        clientId: record.id,
        serverId: existing.id,
        status: 'deleted',
      };
    }

    // Compare timestamps - last-write-wins
    if (clientUpdatedAt > existing.updatedAt) {
      // Client wins - update server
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

    // Server wins - return server version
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

    // No serverId = new record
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
      if (record.status) savingsGoal.status = record.status;
      em.persist(savingsGoal);

      return {
        entityType: 'savingsGoal',
        clientId: record.id,
        serverId: savingsGoal.id,
        status: 'created',
        serverRecord: this.serializeEntity(savingsGoal),
      };
    }

    // Find existing record
    const existing = await em.findOne(SavingsGoal, {
      id: record.serverId,
      user: user.id,
    });

    if (!existing) {
      // Server record doesn't exist - create new one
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
      if (record.status) savingsGoal.status = record.status;
      em.persist(savingsGoal);

      return {
        entityType: 'savingsGoal',
        clientId: record.id,
        serverId: savingsGoal.id,
        status: 'created',
        serverRecord: this.serializeEntity(savingsGoal),
      };
    }

    // Handle deletion - soft delete for savings goals
    if (record.isDeleted) {
      existing.deletedAt = new Date();
      return {
        entityType: 'savingsGoal',
        clientId: record.id,
        serverId: existing.id,
        status: 'deleted',
      };
    }

    // Compare timestamps - last-write-wins
    if (clientUpdatedAt > existing.updatedAt) {
      // Client wins - update server
      em.assign(existing, {
        name: record.name ?? existing.name,
        targetAmount: record.targetAmount ?? existing.targetAmount,
        currentAmount: record.currentAmount ?? existing.currentAmount,
        deadline: record.deadline
          ? new Date(record.deadline)
          : existing.deadline,
        isGeneralBox: record.isGeneralBox ?? existing.isGeneralBox,
        status: record.status ?? existing.status,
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

    // Server wins - return server version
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
  ): Promise<SyncResult[]> {
    const results: SyncResult[] = [];

    for (const record of records) {
      try {
        const result = await this.processSavingsContributionRecord(
          user,
          record,
          em,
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
  ): Promise<SyncResult> {
    const clientUpdatedAt = new Date(record.updatedAt);
    if (isNaN(clientUpdatedAt.getTime())) {
      throw new Error('Invalid updatedAt timestamp');
    }

    // Find savings goal reference
    let savingsGoal: SavingsGoal | null = null;
    if (record.savingsGoalId) {
      savingsGoal = await em.findOne(SavingsGoal, {
        id: record.savingsGoalId,
        user: user.id,
      });
    }

    // No serverId = new record
    if (!record.serverId) {
      if (!savingsGoal) {
        throw new Error('Savings goal not found for contribution');
      }

      const contribution = new SavingsContribution(
        user,
        savingsGoal,
        record.amount,
        record.type || ContributionType.CONTRIBUTION,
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

    // Find existing record
    const existing = await em.findOne(SavingsContribution, {
      id: record.serverId,
      savingsGoal: { user: user.id },
    });

    if (!existing) {
      // Server record doesn't exist - create new one
      if (!savingsGoal) {
        throw new Error('Savings goal not found for contribution');
      }

      const contribution = new SavingsContribution(
        user,
        savingsGoal,
        record.amount,
        record.type || ContributionType.CONTRIBUTION,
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

    // Handle deletion - hard delete for contributions
    if (record.isDeleted) {
      em.remove(existing);
      return {
        entityType: 'savingsContribution',
        clientId: record.id,
        serverId: existing.id,
        status: 'deleted',
      };
    }

    // Compare timestamps - last-write-wins
    if (clientUpdatedAt > existing.updatedAt) {
      // Client wins - update server
      em.assign(existing, {
        amount: record.amount ?? existing.amount,
        type: record.type ?? existing.type,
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

    // Server wins - return server version
    return {
      entityType: 'savingsContribution',
      clientId: record.id,
      serverId: existing.id,
      status: 'conflict_server_wins',
      serverRecord: this.serializeEntity(existing),
    };
  }

  private serializeEntity(entity: any): any {
    return {
      ...entity,
      serverId: entity.id,
    };
  }
}
