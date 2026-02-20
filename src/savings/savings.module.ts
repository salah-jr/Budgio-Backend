import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { SavingsService } from './savings.service';
import { SavingsController } from './savings.controller';
import { SavingsGoal } from '../entities/savings-goal.entity';
import { Transaction } from '../entities/transaction.entity';

@Module({
  imports: [MikroOrmModule.forFeature([SavingsGoal, Transaction])],
  controllers: [SavingsController],
  providers: [SavingsService],
})
export class SavingsModule {}
