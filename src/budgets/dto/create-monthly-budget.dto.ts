import { IsNotEmpty, IsNumber, IsDateString, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateMonthlyBudgetDto {
  @ApiProperty({
    description: 'Category ID for the budget',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  @IsNotEmpty()
  categoryId: string;

  @ApiProperty({
    description: 'Month for the budget in ISO date format',
    example: '2024-01-01',
  })
  @IsDateString()
  @IsNotEmpty()
  month: string;

  @ApiProperty({
    description: 'Allocated budget amount for the month',
    example: 5000,
  })
  @IsNumber()
  @IsNotEmpty()
  allocatedAmount: number;
}
