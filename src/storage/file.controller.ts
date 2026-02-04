import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Query,
  UseInterceptors,
  UploadedFile,
  Request,
  BadRequestException,
  StreamableFile,
  Res,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { FileService } from './file.service';
import { UploadFileDto } from './dto/upload-file.dto';
import { FileCategory } from '../entities/file-metadata.entity';
import type { Response } from 'express';
import { GetUser } from '../auth/get-user.decorator';
import { User } from '../entities/user.entity';

@Controller('files')
@ApiTags('Files')
@ApiBearerAuth()
export class FileController {
  constructor(private readonly fileService: FileService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload a file' })
  @ApiResponse({ status: 201, description: 'File uploaded successfully' })
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Query() uploadFileDto: UploadFileDto,
    @GetUser() user: User,
  ) {
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    const category = uploadFileDto.category || FileCategory.DOCUMENT;

    const fileMetadata = await this.fileService.uploadUserFile(
      user,
      file,
      category,
    );
    const url = await this.fileService.getFileUrl(user, fileMetadata.id);

    return {
      id: fileMetadata.id,
      filename: fileMetadata.filename,
      originalName: fileMetadata.originalName,
      mimeType: fileMetadata.mimeType,
      size: fileMetadata.size,
      category: fileMetadata.category,
      url,
      uploadedAt: fileMetadata.createdAt,
    };
  }

  @Get()
  @ApiOperation({ summary: 'List user files' })
  @ApiResponse({ status: 200, description: 'Returns list of files' })
  async listFiles(
    @Query('category') category: FileCategory,
    @GetUser() user: User,
  ) {
    const files = await this.fileService.getUserFiles(user, category);

    return files.map((file) => ({
      id: file.id,
      filename: file.filename,
      originalName: file.originalName,
      mimeType: file.mimeType,
      size: file.size,
      category: file.category,
      uploadedAt: file.createdAt,
    }));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get file metadata with presigned URL' })
  @ApiResponse({ status: 200, description: 'Returns file metadata' })
  async getFile(@Param('id') id: string, @GetUser() user: User) {
    const file = await this.fileService.getUserFile(user, id);
    const url = await this.fileService.getFileUrl(user, id);

    return {
      id: file.id,
      filename: file.filename,
      originalName: file.originalName,
      mimeType: file.mimeType,
      size: file.size,
      category: file.category,
      url,
      uploadedAt: file.createdAt,
    };
  }

  @Get(':id/download')
  @ApiOperation({ summary: 'Download file' })
  @ApiResponse({ status: 200, description: 'File download' })
  async downloadFile(
    @Param('id') id: string,
    @GetUser() user: User,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { buffer, metadata } = await this.fileService.downloadFile(user, id);

    res.set({
      'Content-Type': metadata.mimeType,
      'Content-Disposition': `attachment; filename="${metadata.originalName}"`,
    });

    return new StreamableFile(buffer);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete file' })
  @ApiResponse({ status: 204, description: 'File deleted successfully' })
  async deleteFile(@Param('id') id: string, @GetUser() user: User) {
    await this.fileService.deleteUserFile(user, id);
  }
}
