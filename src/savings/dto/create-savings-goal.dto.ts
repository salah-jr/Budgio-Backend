import {
  IsString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsBoolean,
  IsDateString,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSavingsGoalDto {
  @ApiProperty({
    description: 'Name of the savings goal',
    example: 'Vacation Fund',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    description: 'Target amount for the savings goal',
    example: 10000,
  })
  @IsNumber()
  @IsNotEmpty()
  targetAmount: number;

  @ApiPropertyOptional({
    description: 'Target deadline for the savings goal in ISO date format',
    example: '2025-12-31',
  })
  @IsDateString()
  @IsOptional()
  deadline?: string;

  @ApiPropertyOptional({
    description:
      'Whether this is a general savings box without specific target',
    example: false,
  })
  @IsBoolean()
  @IsOptional()
  isGeneralBox?: boolean;
}
