import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';
import { Transaction } from '../entities/transaction.entity';
import { Category } from '../entities/category.entity';
import { MonthlyBudget } from '../entities/monthly-budget.entity';
import { Income } from '../entities/income.entity';
import { SavingsGoal } from '../entities/savings-goal.entity';
import { SavingsContribution } from '../entities/savings-contribution.entity';
import { MonthlyReport } from '../entities/monthly-report.entity';
import { ChatSession } from '../entities/chat-session.entity';
import { ChatMessage } from '../entities/chat-message.entity';
import { User } from '../entities/user.entity';
import { UsersModule } from '../users/users.module';
import { SessionModule } from '../auth/session.module';

@Module({
  imports: [
    MikroOrmModule.forFeature([
      Transaction,
      Category,
      MonthlyBudget,
      Income,
      SavingsGoal,
      SavingsContribution,
      MonthlyReport,
      ChatSession,
      ChatMessage,
      User,
    ]),
    UsersModule,
    SessionModule,
  ],
  controllers: [SyncController],
  providers: [SyncService],
  exports: [SyncService],
})
export class SyncModule {}
