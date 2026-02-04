import { Injectable, NotFoundException } from '@nestjs/common';
import { EntityManager, FilterQuery, QueryOrder } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { Transaction, TransactionType } from '../entities/transaction.entity';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { User } from '../entities/user.entity';
import { Category } from '../entities/category.entity';
import { Receipt } from '../entities/receipt.entity';
import { SmsSuggestion } from '../entities/sms-suggestion.entity';
import { BudgetsService } from '../budgets/budgets.service';
import { MonthlyBudget } from '../entities/monthly-budget.entity';

@Injectable()
export class TransactionsService {
  constructor(
    private readonly em: EntityManager,
    @InjectRepository(Transaction)
    private readonly transactionRepository: EntityRepository<Transaction>,
    private readonly budgetsService: BudgetsService,
  ) {}

  async create(
    createTransactionDto: CreateTransactionDto,
    userId: string,
  ): Promise<Transaction> {
    const user = await this.em.findOne(User, { id: userId });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const {
      category_id,
      receipt_id,
      sms_suggestion_id,
      type,
      title,
      amount,
      currency,
      date,
      source,
      description,
      metadata,
    } = createTransactionDto;

    const transactionCurrency = currency || user.defaultCurrency;

    const transaction = new Transaction(
      user,
      type,
      title || undefined,
      amount,
      transactionCurrency,
      new Date(date),
      source,
    );

    if (description) {
      transaction.description = description;
    }
    if (metadata) {
      transaction.metadata = metadata;
    }

    if (category_id) {
      const category = await this.em.findOne(Category, { id: category_id });
      if (category) transaction.category = category;
    }
    if (receipt_id) {
      const receipt = await this.em.findOne(Receipt, { id: receipt_id });
      if (receipt) transaction.receipt = receipt;
    }
    if (sms_suggestion_id) {
      const smsSuggestion = await this.em.findOne(SmsSuggestion, {
        id: sms_suggestion_id,
      });
      if (smsSuggestion) transaction.smsSuggestion = smsSuggestion;
    }

    await this.em.persistAndFlush(transaction);

    if (type === TransactionType.EXPENSE && category_id) {
      await this.updateBudgetSpending(
        userId,
        category_id,
        amount,
        new Date(date),
      );
    }

    return transaction;
  }

  async findAll(
    userId: string,
    options?: {
      limit?: number;
      startDate?: Date;
      endDate?: Date;
      type?: TransactionType;
      search?: string;
      categoryId?: string;
    },
  ): Promise<Transaction[]> {
    const where: FilterQuery<Transaction> = { user: { id: userId } };

    if (options?.startDate) {
      where.date = { ...(where.date as object), $gte: options.startDate };
    }

    if (options?.endDate) {
      where.date = { ...(where.date as object), $lte: options.endDate };
    }

    if (options?.type) {
      where.type = options.type;
    }

    if (options?.search) {
      const searchPattern = `%${options.search}%`;
      where.$or = [
        { title: { $ilike: searchPattern } },
        { description: { $ilike: searchPattern } },
      ] as FilterQuery<Transaction>[];
    }

    if (options?.categoryId) {
      where.category = options.categoryId;
    }

    return this.transactionRepository.find(where, {
      orderBy: { date: QueryOrder.DESC },
      limit: options?.limit,
      populate: ['category'],
    });
  }

  async findOne(id: string, userId: string): Promise<Transaction> {
    const transaction = await this.transactionRepository.findOne(
      {
        id,
        user: { id: userId },
      },
      {
        populate: ['category'],
      },
    );
    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }
    return transaction;
  }

  async update(
    id: string,
    updateTransactionDto: UpdateTransactionDto,
    userId: string,
  ): Promise<Transaction> {
    const transaction = await this.findOne(id, userId);

    const oldType = transaction.type;
    const oldCategoryId = transaction.category?.id;
    const oldAmount = transaction.amount;
    const oldDate = transaction.date;

    const { date, category_id, ...rest } = updateTransactionDto;
    this.transactionRepository.assign(transaction, rest);

    if (date) {
      transaction.date = new Date(date);
    }

    if (category_id !== undefined) {
      if (category_id) {
        const category = await this.em.findOne(Category, { id: category_id });
        if (category) transaction.category = category;
      } else {
        transaction.category = undefined;
      }
    }

    await this.em.flush();

    const newType = transaction.type;
    const newCategoryId = transaction.category?.id;
    const newAmount = transaction.amount;
    const newDate = transaction.date;

    if (oldType === TransactionType.EXPENSE && oldCategoryId) {
      await this.updateBudgetSpending(
        userId,
        oldCategoryId,
        -oldAmount,
        oldDate,
      );
    }

    if (newType === TransactionType.EXPENSE && newCategoryId) {
      await this.updateBudgetSpending(
        userId,
        newCategoryId,
        newAmount,
        newDate,
      );
    }

    return transaction;
  }

  async remove(id: string, userId: string): Promise<void> {
    const transaction = await this.findOne(id, userId);

    if (
      transaction.type === TransactionType.EXPENSE &&
      transaction.category?.id
    ) {
      await this.updateBudgetSpending(
        userId,
        transaction.category.id,
        -transaction.amount,
        transaction.date,
      );
    }

    await this.em.removeAndFlush(transaction);
  }

  private async updateBudgetSpending(
    userId: string,
    categoryId: string,
    amount: number,
    transactionDate: Date,
  ): Promise<void> {
    const month = new Date(
      Date.UTC(
        transactionDate.getUTCFullYear(),
        transactionDate.getUTCMonth(),
        1,
      ),
    );

    const budget = await this.em.findOne(MonthlyBudget, {
      user: userId,
      category: categoryId,
      month: month,
    });

    if (budget) {
      budget.currentSpending = Number(budget.currentSpending) + Number(amount);
      await this.em.flush();

      await this.budgetsService['checkBudgetAlert'](budget, userId);
    }
  }
}
