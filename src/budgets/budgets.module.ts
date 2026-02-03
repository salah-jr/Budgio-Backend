import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { BudgetsService } from './budgets.service';
import { BudgetsController } from './budgets.controller';
import { MonthlyBudget } from '../entities/monthly-budget.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationPreferenceService } from '../notifications/notification-preference.service';

const isTest =
  process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined;

@Module({
  imports: [
    MikroOrmModule.forFeature([MonthlyBudget]),
    ...(isTest ? [] : [NotificationsModule]),
  ],
  controllers: [BudgetsController],
  providers: [
    BudgetsService,
    ...(isTest
      ? [
          {
            provide: NotificationsService,
            useValue: {
              sendNotification: () => Promise.resolve(),
            },
          },
          {
            provide: NotificationPreferenceService,
            useValue: {
              canSendNotification: () => Promise.resolve(false),
            },
          },
        ]
      : []),
  ],
  exports: [BudgetsService],
})
export class BudgetsModule {}
