import {
  IsNumber,
  IsNotEmpty,
  IsEnum,
  IsDateString,
  IsOptional,
  IsString,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ContributionType } from '../../entities/savings-contribution.entity';

export class CreateSavingsContributionDto {
  @ApiProperty({
    description: 'Contribution amount',
    example: 500,
  })
  @IsNumber()
  @IsNotEmpty()
  amount: number;

  @ApiProperty({
    description: 'Type of contribution',
    enum: ['contribution', 'withdrawal'],
    example: 'contribution',
  })
  @IsEnum(ContributionType)
  @IsNotEmpty()
  type: ContributionType;

  @ApiProperty({
    description: 'Date of the contribution in ISO date format',
    example: '2024-01-15',
  })
  @IsDateString()
  @IsNotEmpty()
  date: string;

  @ApiPropertyOptional({
    description: 'Optional notes about the contribution',
    example: 'Monthly savings deposit',
  })
  @IsString()
  @IsOptional()
  notes?: string;
}
