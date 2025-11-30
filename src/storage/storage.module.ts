import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { MinioService } from './minio.service';
import { FileService } from './file.service';
import { FileController } from './file.controller';
import { FileMetadata } from '../entities/file-metadata.entity';

@Module({
  imports: [ConfigModule, MikroOrmModule.forFeature([FileMetadata])],
  controllers: [FileController],
  providers: [MinioService, FileService],
  exports: [MinioService, FileService],
})
export class StorageModule {}
