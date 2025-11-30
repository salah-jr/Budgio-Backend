import { Controller, Get, Res, Query } from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { ExportsService } from './exports.service';
import { GetUser } from '../auth/get-user.decorator';
import { User } from '../entities/user.entity';

@ApiTags('Exports')
@ApiBearerAuth()
@Controller('exports')
export class ExportsController {
  constructor(private readonly exportsService: ExportsService) {}

  @Get('transactions')
  @ApiOperation({ summary: 'Export transactions in specified format' })
  @ApiQuery({
    name: 'format',
    required: false,
    description: 'Export format',
    enum: ['csv', 'json', 'pdf'],
    example: 'csv',
  })
  @ApiResponse({
    status: 200,
    description: 'Transactions exported successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid export format',
  })
  @ApiResponse({
    status: 404,
    description: 'No transactions found',
  })
  async exportTransactions(
    @GetUser() user: User,
    @Res() res: Response,
    @Query('format') format: 'csv' | 'json' | 'pdf' = 'csv',
  ) {
    const content = await this.exportsService.exportTransactions(
      user.id,
      format,
    );

    let contentType = 'text/csv';
    let extension = 'csv';

    if (format === 'json') {
      contentType = 'application/json';
      extension = 'json';
    } else if (format === 'pdf') {
      contentType = 'application/pdf';
      extension = 'pdf';
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=transactions-${new Date().toISOString().split('T')[0]}.${extension}`,
    );
    res.send(content);
  }
}
