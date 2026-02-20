import { Injectable, NotFoundException } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { SavingsGoal } from '../entities/savings-goal.entity';
import {
  Transaction,
  TransactionSource,
  TransactionType,
} from '../entities/transaction.entity';
import { CreateSavingsGoalDto } from './dto/create-savings-goal.dto';
import { UpdateSavingsGoalDto } from './dto/update-savings-goal.dto';
import { CreateSavingsContributionDto } from './dto/create-savings-contribution.dto';
import { User } from '../entities/user.entity';

@Injectable()
export class SavingsService {
  constructor(
    private readonly em: EntityManager,
    @InjectRepository(SavingsGoal)
    private readonly savingsGoalRepository: EntityRepository<SavingsGoal>,
    @InjectRepository(Transaction)
    private readonly transactionRepository: EntityRepository<Transaction>,
  ) {}

  async createGoal(
    createSavingsGoalDto: CreateSavingsGoalDto,
    userId: string,
  ): Promise<SavingsGoal> {
    const user = await this.em.findOne(User, { id: userId });
    if (!user) throw new NotFoundException('User not found');

    const { name, targetAmount, deadline, isGeneralBox } = createSavingsGoalDto;
    const goal = new SavingsGoal(user, name, targetAmount);
    if (deadline) goal.deadline = new Date(deadline);
    if (isGeneralBox !== undefined) goal.isGeneralBox = isGeneralBox;

    await this.em.persistAndFlush(goal);
    return goal;
  }

  async findAllGoals(userId: string): Promise<SavingsGoal[]> {
    return this.savingsGoalRepository.find({
      user: { id: userId },
      deletedAt: null,
    });
  }

  async findOneGoal(id: string, userId: string): Promise<SavingsGoal> {
    const goal = await this.savingsGoalRepository.findOne({
      id,
      user: { id: userId },
      deletedAt: null,
    });
    if (!goal) throw new NotFoundException('Savings goal not found');
    return goal;
  }

  async updateGoal(
    id: string,
    updateSavingsGoalDto: UpdateSavingsGoalDto,
    userId: string,
  ): Promise<SavingsGoal> {
    const goal = await this.findOneGoal(id, userId);
    this.savingsGoalRepository.assign(goal, updateSavingsGoalDto);
    await this.em.flush();
    return goal;
  }

  async removeGoal(id: string, userId: string): Promise<void> {
    const goal = await this.findOneGoal(id, userId);
    const now = new Date();

    // Soft-delete all savings-linked transactions for this goal
    await this.em.nativeUpdate(
      Transaction,
      { savingsGoal: { id: goal.id }, user: { id: userId } },
      { deletedAt: now, updatedAt: now },
    );

    goal.deletedAt = now;
    await this.em.flush();
  }

  async addContribution(
    goalId: string,
    createSavingsContributionDto: CreateSavingsContributionDto,
    userId: string,
  ): Promise<Transaction> {
    const goal = await this.findOneGoal(goalId, userId);
    const user = await this.em.findOne(User, { id: userId });
    if (!user) throw new NotFoundException('User not found');

    const { amount, type, date } = createSavingsContributionDto;

    // contribution -> expense (money leaving wallet into savings)
    // withdrawal  -> income  (money coming back from savings to wallet)
    const txType =
      type === 'contribution' ? TransactionType.EXPENSE : TransactionType.INCOME;

    const title =
      type === 'contribution'
        ? `Savings: ${goal.name}`
        : `Withdrawal: ${goal.name}`;

    const transaction = new Transaction(
      user,
      txType,
      title,
      amount,
      user.defaultCurrency,
      new Date(date),
      TransactionSource.MANUAL,
    );
    transaction.savingsGoal = goal;

    if (type === 'contribution') {
      goal.currentAmount = Number(goal.currentAmount) + Number(amount);
    } else {
      goal.currentAmount = Math.max(
        0,
        Number(goal.currentAmount) - Number(amount),
      );
    }

    this.em.persist(transaction);
    await this.em.flush();
    return transaction;
  }

  async findAllContributions(
    goalId: string,
    userId: string,
  ): Promise<Transaction[]> {
    await this.findOneGoal(goalId, userId);
    return this.transactionRepository.find(
      {
        savingsGoal: { id: goalId },
        user: { id: userId },
        deletedAt: null,
      },
      { orderBy: { date: 'DESC' } },
    );
  }
}
