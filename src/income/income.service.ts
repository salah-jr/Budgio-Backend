import { Injectable, NotFoundException } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { Income } from '../entities/income.entity';
import { CreateIncomeDto } from './dto/create-income.dto';
import { UpdateIncomeDto } from './dto/update-income.dto';
import { User } from '../entities/user.entity';

@Injectable()
export class IncomeService {
  constructor(
    private readonly em: EntityManager,
    @InjectRepository(Income)
    private readonly incomeRepository: EntityRepository<Income>,
  ) {}

  async create(
    createIncomeDto: CreateIncomeDto,
    userId: string,
  ): Promise<Income> {
    const user = await this.em.findOne(User, { id: userId });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const { name, amount, currency, month, notes } = createIncomeDto;

    const income = new Income(user, name, amount, currency, new Date(month));

    if (notes) {
      income.notes = notes;
    }

    await this.em.persistAndFlush(income);
    return income;
  }

  async findAll(userId: string): Promise<Income[]> {
    return this.incomeRepository.find({ user: { id: userId } });
  }

  async findOne(id: string, userId: string): Promise<Income> {
    const income = await this.incomeRepository.findOne({
      id,
      user: { id: userId },
    });
    if (!income) {
      throw new NotFoundException('Income not found');
    }
    return income;
  }

  async update(
    id: string,
    updateIncomeDto: UpdateIncomeDto,
    userId: string,
  ): Promise<Income> {
    const income = await this.findOne(id, userId);
    this.incomeRepository.assign(income, updateIncomeDto);
    await this.em.flush();
    return income;
  }

  async remove(id: string, userId: string): Promise<void> {
    const income = await this.findOne(id, userId);
    await this.em.removeAndFlush(income);
  }
}
