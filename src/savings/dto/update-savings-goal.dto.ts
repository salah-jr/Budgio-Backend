import { PartialType } from '@nestjs/mapped-types';
import { CreateSavingsGoalDto } from './create-savings-goal.dto';
import { IsEnum, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { SavingsGoalStatus } from '../../entities/savings-goal.entity';

export class UpdateSavingsGoalDto extends PartialType(CreateSavingsGoalDto) {
  @ApiPropertyOptional({
    description: 'Goal status',
    enum: SavingsGoalStatus,
    example: SavingsGoalStatus.ACTIVE,
  })
  @IsEnum(SavingsGoalStatus)
  @IsOptional()
  status?: SavingsGoalStatus;
}
