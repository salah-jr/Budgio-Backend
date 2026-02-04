import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { MonthlyBudget } from '../entities/monthly-budget.entity';
import { CreateMonthlyBudgetDto } from './dto/create-monthly-budget.dto';
import { UpdateMonthlyBudgetDto } from './dto/update-monthly-budget.dto';
import { User } from '../entities/user.entity';
import { Category } from '../entities/category.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationPreferenceService } from '../notifications/notification-preference.service';
import { NotificationCategory } from '../entities/notification-history.entity';

@Injectable()
export class BudgetsService {
  constructor(
    private readonly em: EntityManager,
    @InjectRepository(MonthlyBudget)
    private readonly budgetRepository: EntityRepository<MonthlyBudget>,
    private readonly notificationsService: NotificationsService,
    private readonly preferenceService: NotificationPreferenceService,
  ) {}

  async create(
    createMonthlyBudgetDto: CreateMonthlyBudgetDto,
    userId: string,
  ): Promise<MonthlyBudget> {
    const user = await this.em.findOne(User, { id: userId });
    if (!user) throw new NotFoundException('User not found');

    const { categoryId, month, allocatedAmount } = createMonthlyBudgetDto;
    const category = await this.em.findOne(Category, { id: categoryId });
    if (!category) throw new NotFoundException('Category not found');

    const budgetDate = new Date(month);
    const existingBudget = await this.budgetRepository.findOne({
      user: { id: userId },
      category: { id: categoryId },
      month: budgetDate,
    });

    if (existingBudget) {
      throw new ConflictException(
        'Budget for this category and month already exists',
      );
    }

    const budget = new MonthlyBudget(
      user,
      category,
      budgetDate,
      allocatedAmount,
    );

    await this.em.persistAndFlush(budget);
    return budget;
  }

  async findAll(userId: string, month?: string): Promise<MonthlyBudget[]> {
    const where: { user: { id: string }; month?: Date } = {
      user: { id: userId },
    };
    if (month) {
      where.month = new Date(month);
    }
    return this.budgetRepository.find(where, { populate: ['category'] });
  }

  async findOne(id: string, userId: string): Promise<MonthlyBudget> {
    const budget = await this.budgetRepository.findOne(
      { id, user: { id: userId } },
      { populate: ['category'] },
    );
    if (!budget) throw new NotFoundException('Budget not found');
    return budget;
  }

  async update(
    id: string,
    updateMonthlyBudgetDto: UpdateMonthlyBudgetDto,
    userId: string,
  ): Promise<MonthlyBudget> {
    const budget = await this.findOne(id, userId);
    this.budgetRepository.assign(budget, updateMonthlyBudgetDto);
    await this.em.flush();

    await this.checkBudgetAlert(budget, userId);

    return budget;
  }

  async remove(id: string, userId: string): Promise<void> {
    const budget = await this.findOne(id, userId);
    await this.em.removeAndFlush(budget);
  }

  private async checkBudgetAlert(
    budget: MonthlyBudget,
    userId: string,
  ): Promise<void> {
    await this.em.populate(budget, ['category', 'user']);

    const percentage = (budget.currentSpending / budget.allocatedAmount) * 100;
    const language = (budget.user?.language || 'en') as 'en' | 'ar';

    // Import dynamically to avoid circular deps at module load
    const { getBudgetNotification } = await import(
      '../notifications/notification-content.js'
    );

    // Define thresholds to check (in order)
    const thresholds: (50 | 90 | 100)[] = [50, 90, 100];

    for (const threshold of thresholds) {
      // Check if we've crossed this threshold and haven't notified yet
      if (
        percentage >= threshold &&
        budget.lastNotifiedThreshold < threshold
      ) {
        const canSend = await this.preferenceService.canSendNotification(
          userId,
          'budgetAlerts',
        );

        if (canSend) {
          const content = getBudgetNotification(threshold, language);
          const sound = threshold === 100 ? 'urgent' : 'default';

          await this.notificationsService.sendNotification(
            userId,
            content.title,
            content.body,
            NotificationCategory.BUDGET,
            {
              type: 'budget',
              budgetId: budget.id,
              categoryId: budget.category.id,
              categoryName: budget.category.name,
              percentage: threshold.toString(),
              screen: 'BudgetOverview',
            },
            1,
            sound,
          );

          // Update the last notified threshold
          budget.lastNotifiedThreshold = threshold;
          await this.em.flush();
        }

        // Only send one notification at a time (highest crossed threshold)
        break;
      }
    }
  }
}
