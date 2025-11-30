import { Module, forwardRef } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { ReportsService } from './reports.service';
import { ReportsController } from './reports.controller';
import { ReportsScheduler } from './reports.scheduler';
import { MonthlyReport } from '../entities/monthly-report.entity';
import { Insight } from '../entities/insight.entity';
import { Income } from '../entities/income.entity';
import { Transaction } from '../entities/transaction.entity';
import { SavingsContribution } from '../entities/savings-contribution.entity';
import { MonthlyBudget } from '../entities/monthly-budget.entity';
import { AiAdvisorModule } from '../ai-advisor/ai-advisor.module';
import { WeeklyReport } from '../entities/weekly-report.entity';

@Module({
  imports: [
    MikroOrmModule.forFeature([
      MonthlyReport,
      Insight,
      Income,
      Transaction,
      SavingsContribution,
      MonthlyBudget,
      WeeklyReport,
    ]),
    forwardRef(() => AiAdvisorModule),
  ],
  controllers: [ReportsController],
  providers: [ReportsService, ReportsScheduler],
  exports: [ReportsService],
})
export class ReportsModule {}
