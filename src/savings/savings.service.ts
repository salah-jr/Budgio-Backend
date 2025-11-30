import { Injectable, NotFoundException } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { SavingsGoal } from '../entities/savings-goal.entity';
import {
  SavingsContribution,
  ContributionType,
} from '../entities/savings-contribution.entity';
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
    @InjectRepository(SavingsContribution)
    private readonly savingsContributionRepository: EntityRepository<SavingsContribution>,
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
    goal.deletedAt = new Date();
    await this.em.flush();
  }

  async addContribution(
    goalId: string,
    createSavingsContributionDto: CreateSavingsContributionDto,
    userId: string,
  ): Promise<SavingsContribution> {
    const goal = await this.findOneGoal(goalId, userId);
    const user = await this.em.findOne(User, { id: userId });
    if (!user) throw new NotFoundException('User not found');

    const { amount, type, date, notes } = createSavingsContributionDto;

    const contribution = new SavingsContribution(
      user,
      goal,
      amount,
      type,
      new Date(date),
    );
    if (notes) contribution.notes = notes;

    if (type === ContributionType.CONTRIBUTION) {
      goal.currentAmount = Number(goal.currentAmount) + Number(amount);
    } else {
      goal.currentAmount = Number(goal.currentAmount) - Number(amount);
    }

    this.em.persist(contribution);
    await this.em.flush();
    return contribution;
  }

  async findAllContributions(
    goalId: string,
    userId: string,
  ): Promise<SavingsContribution[]> {
    await this.findOneGoal(goalId, userId);
    return this.savingsContributionRepository.find(
      { savingsGoal: { id: goalId }, user: { id: userId } },
      { orderBy: { date: 'DESC' } },
    );
  }
}
