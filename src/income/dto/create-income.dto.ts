import {
  IsString,
  IsNotEmpty,
  IsNumber,
  IsDateString,
  IsOptional,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateIncomeDto {
  @ApiProperty({
    description: 'Name or source of the income',
    example: 'Salary',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    description: 'Income amount',
    example: 5000,
  })
  @IsNumber()
  @IsNotEmpty()
  amount: number;

  @ApiProperty({
    description: 'Currency code',
    example: 'EGP',
  })
  @IsString()
  @IsNotEmpty()
  currency: string;

  @ApiProperty({
    description: 'Month of the income in ISO date format',
    example: '2024-01-01',
  })
  @IsDateString()
  @IsNotEmpty()
  month: string;

  @ApiPropertyOptional({
    description: 'Additional notes about the income',
    example: 'Monthly salary from employer',
  })
  @IsString()
  @IsOptional()
  notes?: string;
}
