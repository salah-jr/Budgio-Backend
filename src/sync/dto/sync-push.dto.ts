import { IsArray, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import {
  CategorySyncRecord,
  IncomeSyncRecord,
  MonthlyBudgetSyncRecord,
  SavingsContributionSyncRecord,
  SavingsGoalSyncRecord,
  TransactionSyncRecord,
} from '../sync.types';

export class SyncPushDto {
  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  transactions?: TransactionSyncRecord[];

  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  categories?: CategorySyncRecord[];

  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  budgets?: MonthlyBudgetSyncRecord[];

  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  income?: IncomeSyncRecord[];

  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  savingsGoals?: SavingsGoalSyncRecord[];

  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  savingsContributions?: SavingsContributionSyncRecord[];
}
