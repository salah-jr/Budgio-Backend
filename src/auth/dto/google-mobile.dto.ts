import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GoogleMobileDto {
  @ApiProperty({
    description: 'Google ID token from native sign-in',
  })
  @IsNotEmpty({ message: 'ID token is required' })
  @IsString()
  idToken: string;
}
