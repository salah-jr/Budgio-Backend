import { IsString, IsOptional, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SendTestNotificationDto {
  @ApiProperty({ example: 'Test Notification' })
  @IsString()
  title: string;

  @ApiProperty({ example: 'This is a test notification from Budgio' })
  @IsString()
  body: string;

  @ApiPropertyOptional({ example: { type: 'test', screen: 'Home' } })
  @IsOptional()
  @IsObject()
  data?: Record<string, any>;
}
