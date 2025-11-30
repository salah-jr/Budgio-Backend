import { Module } from '@nestjs/common';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Transaction } from '../entities/transaction.entity';
import { BudgetsModule } from '../budgets/budgets.module';

@Module({
  imports: [MikroOrmModule.forFeature([Transaction]), BudgetsModule],
  controllers: [TransactionsController],
  providers: [TransactionsService],
  exports: [TransactionsService],
})
export class TransactionsModule {}
