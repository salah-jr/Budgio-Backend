import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiConsumes,
} from '@nestjs/swagger';
import { GetUser } from '../auth/get-user.decorator';
import { User } from '../entities/user.entity';
import { AiAdvisorService } from '../ai-advisor/ai-advisor.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { EntityManager } from '@mikro-orm/core';
import { Category } from '../entities/category.entity';

@ApiTags('Voice')
@ApiBearerAuth()
@Controller('voice')
export class VoiceController {
  constructor(
    private readonly aiAdvisorService: AiAdvisorService,
    private readonly subscriptionsService: SubscriptionsService,
    private readonly em: EntityManager,
  ) {}

  @Post('command')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Process voice command and extract transaction data',
  })
  @ApiResponse({
    status: 201,
    description: 'Voice command processed successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'No file uploaded or processing failed',
  })
  @ApiResponse({
    status: 402,
    description: 'Voice command limit reached for current plan',
  })
  async processVoiceCommand(
    @UploadedFile() file: Express.Multer.File,
    @GetUser() user: User,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    const hasCredit = await this.subscriptionsService.checkLimit(
      user.id,
      'voice',
    );
    if (!hasCredit) {
      throw new BadRequestException(
        'Voice command limit reached for your current plan',
      );
    }

    const categories = await this.em.find(Category, { user: { id: user.id } });
    const categoryObjects = categories.map((c) => ({ id: c.id, name: c.name }));

    try {
      const parsedData = await this.aiAdvisorService.processAudio(
        file.buffer,
        file.mimetype,
        user.defaultCurrency,
        categoryObjects,
      );

      if (parsedData.error) {
        throw new BadRequestException(parsedData.error);
      }

      if (parsedData.categoryId) {
        const categoryId = parsedData.categoryId;
        const categoryExists = categories.some((cat) => cat.id === categoryId);
        if (!categoryExists) {
          const defaultCategory = categories.find((cat) => cat.isDefault);
          if (defaultCategory) {
            parsedData.categoryId = defaultCategory.id;
          }
        }
      } else {
        const defaultCategory = categories.find((cat) => cat.isDefault);
        if (defaultCategory) {
          parsedData.categoryId = defaultCategory.id;
        }
      }

      await this.subscriptionsService.incrementUsage(user.id, 'voice');

      return parsedData;
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Failed to process voice command';

      const errObj = error as Record<string, unknown>;
      const errorCode = errObj.code;
      const errorStatus = errObj.status;

      if (
        errorCode === 429 ||
        errorStatus === 429 ||
        (typeof errorMessage === 'string' &&
          (errorMessage.toLowerCase().includes('quota') ||
            errorMessage.toLowerCase().includes('resource_exhausted') ||
            errorMessage.toLowerCase().includes('rate limit')))
      ) {
        throw new BadRequestException(
          'AI service quota exceeded. Please try again later or contact support.',
        );
      }

      if (
        typeof errorMessage === 'string' &&
        (errorMessage.toLowerCase().includes('api key') ||
          errorMessage.toLowerCase().includes('authentication'))
      ) {
        throw new BadRequestException(
          'AI service configuration error. Please contact support.',
        );
      }

      throw new BadRequestException(
        'Failed to process voice command. Please speak clearly and try again.',
      );
    }
  }
}
