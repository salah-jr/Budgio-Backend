import {
  IsString,
  IsNotEmpty,
  IsUUID,
  IsEnum,
  IsNumber,
  IsDateString,
  IsOptional,
  IsObject,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

enum TransactionType {
  EXPENSE = 'expense',
  INCOME = 'income',
}

enum TransactionSource {
  MANUAL = 'manual',
  VOICE = 'voice',
  RECEIPT = 'receipt',
  SMS = 'sms',
}

export class CreateTransactionDto {
  @ApiPropertyOptional({
    description: 'Category ID for the transaction',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  @IsOptional()
  category_id?: string;

  @ApiProperty({
    description: 'Type of transaction',
    enum: ['expense', 'income'],
    example: 'expense',
  })
  @IsEnum(TransactionType)
  @IsNotEmpty()
  type: TransactionType;

  @ApiPropertyOptional({
    description: 'Transaction title or description',
    example: 'Grocery Shopping',
  })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiProperty({
    description: 'Transaction amount',
    example: 250.5,
  })
  @IsNumber()
  @IsNotEmpty()
  amount: number;

  @ApiPropertyOptional({
    description: 'Currency code (defaults to user default currency if not provided)',
    example: 'EGP',
  })
  @IsString()
  @IsOptional()
  currency?: string;

  @ApiProperty({
    description: 'Transaction date in ISO format',
    example: '2024-01-15',
  })
  @IsDateString()
  @IsNotEmpty()
  date: string;

  @ApiPropertyOptional({
    description: 'Additional description for the transaction',
    example: 'Weekly grocery store visit',
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Source of the transaction',
    enum: ['manual', 'voice', 'receipt', 'sms'],
    example: 'manual',
  })
  @IsEnum(TransactionSource)
  @IsNotEmpty()
  source: TransactionSource;

  @ApiPropertyOptional({
    description: 'Receipt ID if transaction was created from receipt scanning',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  @IsOptional()
  receipt_id?: string;

  @ApiPropertyOptional({
    description:
      'SMS suggestion ID if transaction was created from SMS suggestion',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  @IsOptional()
  sms_suggestion_id?: string;

  @ApiPropertyOptional({
    description: 'Additional metadata for the transaction',
    example: { merchant: 'Carrefour', paymentMethod: 'card' },
  })
  @IsObject()
  @IsOptional()
  metadata?: any;
}
