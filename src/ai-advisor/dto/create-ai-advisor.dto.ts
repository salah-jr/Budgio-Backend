import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GetAdviceDto {
  @ApiProperty({
    description: 'User message for financial advice',
    example: 'How can I save money on groceries?',
  })
  @IsString()
  @IsNotEmpty()
  text: string;
}

export class ChatMessageDto {
  @ApiProperty({
    description: 'Message content from user to AI advisor',
    example: 'What is my budget status for this month?',
  })
  @IsString()
  @IsNotEmpty()
  message: string;

  @ApiProperty({
    description: 'Chat session ID (optional for new conversations)',
    example: 'session-uuid-123',
    required: false,
  })
  @IsOptional()
  @IsString()
  sessionId?: string;
}

export class ProcessSmsDto {
  @ApiProperty({
    description: 'SMS content to process',
    example: 'Spent $50 at Grocery Store',
  })
  @IsString()
  @IsNotEmpty()
  text: string;
}

export class SuggestCategoryDto {
  @ApiProperty({
    description: 'Transaction title to match with categories',
    example: 'Starbucks Coffee',
  })
  @IsString()
  @IsNotEmpty()
  title: string;
}
