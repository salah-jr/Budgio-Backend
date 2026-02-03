import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { EntityManager, FilterQuery, QueryOrder } from '@mikro-orm/core';
import { FileMetadata, FileCategory } from '../entities/file-metadata.entity';
import { User } from '../entities/user.entity';
import { MinioService } from './minio.service';
import { v4 as uuidv4 } from 'uuid';
import sharp from 'sharp';

@Injectable()
export class FileService {
  private readonly logger = new Logger(FileService.name);
  private readonly MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
  private readonly ALLOWED_MIME_TYPES = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'application/pdf',
  ];

  constructor(
    private readonly em: EntityManager,
    private readonly minioService: MinioService,
  ) {}

  async uploadUserFile(
    user: User,
    file: Express.Multer.File,
    category: FileCategory,
  ): Promise<FileMetadata> {
    if (file.size > this.MAX_FILE_SIZE) {
      throw new BadRequestException(
        `File size exceeds maximum limit of ${this.MAX_FILE_SIZE / 1024 / 1024}MB`,
      );
    }

    let processedBuffer = file.buffer;
    let processedMimeType = file.mimetype;

    const { fileTypeFromBuffer } = await import('file-type');
    const fileType = await fileTypeFromBuffer(file.buffer);
    if (!fileType || !this.ALLOWED_MIME_TYPES.includes(fileType.mime)) {
      throw new BadRequestException(
        'Invalid file type. Only images and PDFs are allowed.',
      );
    }

    if (
      fileType.mime.startsWith('image/') &&
      fileType.mime !== 'application/pdf'
    ) {
      const optimized = await this.optimizeImage(file.buffer, category);
      processedBuffer = optimized.buffer;
      processedMimeType = 'image/webp';
    }

    const fileExtension =
      processedMimeType === 'image/webp' ? 'webp' : fileType.ext;
    const uniqueFilename = `${uuidv4()}.${fileExtension}`;
    const key = `${category}/${user.id}/${uniqueFilename}`;

    const bucketName = this.minioService.getBucketName();
    await this.minioService.uploadFile(bucketName, key, processedBuffer, {
      'Content-Type': processedMimeType,
      'Original-Name': file.originalname,
    });

    const fileMetadata = new FileMetadata(
      user,
      uniqueFilename,
      file.originalname,
      processedMimeType,
      processedBuffer.length,
      key,
      category,
    );

    await this.em.persistAndFlush(fileMetadata);
    this.logger.log(`File uploaded for user ${user.id}: ${key}`);

    return fileMetadata;
  }

  private async optimizeImage(
    buffer: Buffer,
    category: FileCategory,
  ): Promise<{ buffer: Buffer }> {
    const maxDimension = category === FileCategory.PROFILE ? 512 : 1920;
    const quality = category === FileCategory.PROFILE ? 80 : 85;

    try {
      const optimizedBuffer = await sharp(buffer)
        .resize(maxDimension, maxDimension, {
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality })
        .toBuffer();

      return { buffer: optimizedBuffer };
    } catch (error) {
      this.logger.error('Image optimization failed, using original', error);
      return { buffer };
    }
  }

  async getUserFile(user: User, fileId: string): Promise<FileMetadata> {
    const file = await this.em.findOne(FileMetadata, {
      id: fileId,
      user: user.id,
    });

    if (!file) {
      throw new NotFoundException('File not found');
    }

    return file;
  }

  async getUserFiles(
    user: User,
    category?: FileCategory,
  ): Promise<FileMetadata[]> {
    const where: FilterQuery<FileMetadata> = { user: user.id };
    if (category) {
      where.category = category;
    }

    return this.em.find(FileMetadata, where, {
      orderBy: { createdAt: QueryOrder.DESC },
    });
  }

  async deleteUserFile(user: User, fileId: string): Promise<void> {
    const file = await this.getUserFile(user, fileId);

    await this.minioService.deleteFile(file.bucket, file.key);

    await this.em.removeAndFlush(file);
    this.logger.log(`File deleted for user ${user.id}: ${file.key}`);
  }

  async getFileUrl(
    user: User,
    fileId: string,
    expirySeconds: number = 3600,
  ): Promise<string> {
    const file = await this.getUserFile(user, fileId);
    return this.minioService.getPresignedUrl(
      file.bucket,
      file.key,
      expirySeconds,
    );
  }

  async downloadFile(
    user: User,
    fileId: string,
  ): Promise<{ buffer: Buffer; metadata: FileMetadata }> {
    const file = await this.getUserFile(user, fileId);
    const buffer = await this.minioService.downloadFile(file.bucket, file.key);

    return { buffer, metadata: file };
  }
}
