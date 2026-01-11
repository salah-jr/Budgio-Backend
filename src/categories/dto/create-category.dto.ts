import {
  IsHexColor,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsBoolean,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCategoryDto {
  @ApiProperty({ example: 'Food', description: 'The name of the category' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    example: 'utensils',
    description: 'The icon name for the category (e.g., utensils, car, shopping-bag)',
  })
  @IsString()
  @IsNotEmpty()
  icon: string;

  @ApiProperty({
    example: '#FF5733',
    description: 'The color of the category in HEX format',
  })
  @IsHexColor()
  @IsNotEmpty()
  color: string;

  @ApiPropertyOptional({
    example: 1,
    description: 'The display order of the category',
  })
  @IsNumber()
  @IsOptional()
  displayOrder?: number;

  @ApiPropertyOptional({
    example: false,
    description: 'Whether this is the default category',
  })
  @IsBoolean()
  @IsOptional()
  isDefault?: boolean;
}
