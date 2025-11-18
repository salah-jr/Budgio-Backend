import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GetAdviceDto {
  @ApiProperty({
    description: 'The text to send to the AI for advice',
    example: 'How can I save money on groceries?',
  })
  @IsString()
  @IsNotEmpty()
  text: string;
}
