import { IsArray, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SyncPushDto {
  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  transactions?: any[];

  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  categories?: any[];

  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  budgets?: any[];

  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  income?: any[];

  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  savingsGoals?: any[];

  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  savingsContributions?: any[];
}
