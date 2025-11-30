import { PartialType } from '@nestjs/mapped-types';
import { CreateMonthlyBudgetDto } from './create-monthly-budget.dto';

export class UpdateMonthlyBudgetDto extends PartialType(
  CreateMonthlyBudgetDto,
) {}
