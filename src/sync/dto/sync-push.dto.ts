import { IsArray, IsOptional, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

class SyncRecord {
  serverId?: string;
  updatedAt: Date;
  isDeleted?: boolean;
  [key: string]: any;
}

export class SyncPushDto {
  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => SyncRecord)
  transactions?: SyncRecord[];

  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => SyncRecord)
  categories?: SyncRecord[];

  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => SyncRecord)
  budgets?: SyncRecord[];

  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => SyncRecord)
  income?: SyncRecord[];

  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => SyncRecord)
  savingsGoals?: SyncRecord[];

  @ApiProperty({ type: [Object], required: false })
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => SyncRecord)
  savingsContributions?: SyncRecord[];
}
