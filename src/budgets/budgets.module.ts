import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { BudgetsService } from './budgets.service';
import { BudgetsController } from './budgets.controller';
import { MonthlyBudget } from '../entities/monthly-budget.entity';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [MikroOrmModule.forFeature([MonthlyBudget]), NotificationsModule],
  controllers: [BudgetsController],
  providers: [BudgetsService],
  exports: [BudgetsService],
})
export class BudgetsModule {}
