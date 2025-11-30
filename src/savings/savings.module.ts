import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { SavingsService } from './savings.service';
import { SavingsController } from './savings.controller';
import { SavingsGoal } from '../entities/savings-goal.entity';
import { SavingsContribution } from '../entities/savings-contribution.entity';

@Module({
  imports: [MikroOrmModule.forFeature([SavingsGoal, SavingsContribution])],
  controllers: [SavingsController],
  providers: [SavingsService],
})
export class SavingsModule {}
