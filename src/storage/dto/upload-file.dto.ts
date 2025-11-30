import { IsEnum, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { FileCategory } from '../../entities/file-metadata.entity';

export class UploadFileDto {
  @ApiPropertyOptional({
    enum: FileCategory,
    default: FileCategory.DOCUMENT,
    description: 'File category for organization',
  })
  @IsOptional()
  @IsEnum(FileCategory)
  category?: FileCategory = FileCategory.DOCUMENT;
}
