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
import { Receipt, ReceiptStatus } from '../entities/receipt.entity';
import { Category } from '../entities/category.entity';

@ApiTags('Receipts')
@ApiBearerAuth()
@Controller('receipts')
export class ReceiptsController {
  constructor(
    private readonly aiAdvisorService: AiAdvisorService,
    private readonly subscriptionsService: SubscriptionsService,
    private readonly em: EntityManager,
  ) {}

  @Post('scan')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Scan receipt and extract transaction data via OCR',
  })
  @ApiResponse({
    status: 201,
    description: 'Receipt scanned and processed successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'No file uploaded or processing failed',
  })
  @ApiResponse({
    status: 402,
    description: 'OCR limit reached for current plan',
  })
  async scanReceipt(
    @UploadedFile() file: Express.Multer.File,
    @GetUser() user: User,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    const hasCredit = await this.subscriptionsService.checkLimit(
      user.id,
      'ocr',
    );

    if (!hasCredit) {
      throw new BadRequestException('OCR limit reached for your current plan');
    }

    const imageUrl = `data:${file.mimetype};base64,${file.buffer.toString('base64').substring(0, 50)}...`;

    const receipt = new Receipt(user, imageUrl);
    this.em.persist(receipt);

    const categories = await this.em.find(Category, { user: { id: user.id } });
    const categoryObjects = categories.map((c) => ({ id: c.id, name: c.name }));

    try {
      const parsedData = await this.aiAdvisorService.processImage(
        file.buffer,
        file.mimetype,
        user.defaultCurrency,
        categoryObjects,
      );

      if (parsedData.error) {
        receipt.status = ReceiptStatus.FAILED;
        receipt.ocrRawText = parsedData.error;
        await this.em.flush();
        throw new BadRequestException(parsedData.error);
      }

      receipt.status = ReceiptStatus.PROCESSED;
      receipt.parsedData = parsedData;
      receipt.processedAt = new Date();
      await this.subscriptionsService.incrementUsage(user.id, 'ocr');

      // Validate category ID exists, otherwise use default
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
        // No category ID returned, use default
        const defaultCategory = categories.find((cat) => cat.isDefault);
        if (defaultCategory) {
          parsedData.categoryId = defaultCategory.id;
        }
      }

      await this.em.flush();
      return { receipt, parsedData };
    } catch (error) {
      receipt.status = ReceiptStatus.FAILED;
      await this.em.flush();

      const errorMessage =
        error instanceof Error ? error.message : 'Failed to process receipt';

      const errObj = error as Record<string, unknown>;
      const errorCode = errObj.code;
      const errorStatus = errObj.status;

      // Check for quota/rate limit errors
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

      // Check for other AI service errors
      if (
        typeof errorMessage === 'string' &&
        (errorMessage.toLowerCase().includes('api key') ||
          errorMessage.toLowerCase().includes('authentication'))
      ) {
        throw new BadRequestException(
          'AI service configuration error. Please contact support.',
        );
      }

      // Generic error
      throw new BadRequestException(
        'Failed to process receipt. Please ensure the image is clear and try again.',
      );
    }
  }
}
