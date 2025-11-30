import { IsEmail } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ForgotPasswordDto {
  @ApiProperty({
    example: 'test@budgio.com',
    description: 'Email address to send password reset link',
  })
  @IsEmail()
  email: string;
}
