import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Minio from 'minio';

@Injectable()
export class MinioService implements OnModuleInit {
  private readonly logger = new Logger(MinioService.name);
  private minioClient: Minio.Client;
  private readonly bucketName: string;
  private readonly publicUrl: string | null;

  constructor(private configService: ConfigService) {
    this.bucketName =
      this.configService.get<string>('MINIO_BUCKET_NAME') || 'budgio-files';

    this.publicUrl = this.configService.get<string>('MINIO_PUBLIC_URL') || null;

    this.minioClient = new Minio.Client({
      endPoint: this.configService.get<string>('MINIO_ENDPOINT') || 'localhost',
      port: parseInt(this.configService.get<string>('MINIO_PORT') || '9000'),
      useSSL: this.configService.get<string>('MINIO_USE_SSL') === 'true',
      accessKey:
        this.configService.get<string>('MINIO_ROOT_USER') || 'minioadmin',
      secretKey:
        this.configService.get<string>('MINIO_ROOT_PASSWORD') || 'minioadmin',
    });
  }

  async onModuleInit() {
    await this.ensureBucket(this.bucketName);
  }

  async ensureBucket(bucketName: string): Promise<void> {
    try {
      const exists = await this.minioClient.bucketExists(bucketName);
      if (!exists) {
        await this.minioClient.makeBucket(bucketName, 'us-east-1');
        this.logger.log(`Bucket ${bucketName} created successfully`);

        const policy = {
          Version: '2012-10-17',
          Statement: [
            {
              Effect: 'Allow',
              Principal: { AWS: ['*'] },
              Action: ['s3:GetObject'],
              Resource: [`arn:aws:s3:::${bucketName}/*`],
            },
          ],
        };
        await this.minioClient.setBucketPolicy(
          bucketName,
          JSON.stringify(policy),
        );
      } else {
        this.logger.log(`Bucket ${bucketName} already exists`);
      }
    } catch (error) {
      this.logger.error(`Error ensuring bucket ${bucketName}:`, error);
      throw error;
    }
  }

  async uploadFile(
    bucketName: string,
    key: string,
    buffer: Buffer,
    metadata?: Record<string, string>,
  ): Promise<void> {
    try {
      await this.minioClient.putObject(
        bucketName,
        key,
        buffer,
        buffer.length,
        metadata,
      );
      this.logger.log(`File uploaded successfully: ${key}`);
    } catch (error) {
      this.logger.error(`Error uploading file ${key}:`, error);
      throw error;
    }
  }

  async downloadFile(bucketName: string, key: string): Promise<Buffer> {
    try {
      const dataStream = await this.minioClient.getObject(bucketName, key);
      const chunks: Buffer[] = [];

      return new Promise((resolve, reject) => {
        dataStream.on('data', (chunk: Buffer) => chunks.push(chunk));
        dataStream.on('end', () => resolve(Buffer.concat(chunks)));
        dataStream.on('error', reject);
      });
    } catch (error) {
      this.logger.error(`Error downloading file ${key}:`, error);
      throw error;
    }
  }

  async deleteFile(bucketName: string, key: string): Promise<void> {
    try {
      await this.minioClient.removeObject(bucketName, key);
      this.logger.log(`File deleted successfully: ${key}`);
    } catch (error) {
      this.logger.error(`Error deleting file ${key}:`, error);
      throw error;
    }
  }

  async getPresignedUrl(
    bucketName: string,
    key: string,
    expirySeconds: number = 3600,
  ): Promise<string> {
    try {
      let url = await this.minioClient.presignedGetObject(
        bucketName,
        key,
        expirySeconds,
      );

      if (this.publicUrl) {
        const urlObj = new URL(url);
        const publicUrlObj = new URL(this.publicUrl);
        url = url.replace(urlObj.origin, publicUrlObj.origin);
      }

      return url;
    } catch (error) {
      this.logger.error(`Error generating presigned URL for ${key}:`, error);
      throw error;
    }
  }

  getBucketName(): string {
    return this.bucketName;
  }
}
