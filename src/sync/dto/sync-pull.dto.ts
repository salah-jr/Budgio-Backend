import { IsDateString, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SyncPullDto {
  @ApiProperty({
    description: 'Last sync timestamp - returns all changes after this date',
    example: '2024-01-15T10:30:00.000Z',
    required: false,
  })
  @IsOptional()
  @IsDateString()
  lastPulledAt?: string;
}
