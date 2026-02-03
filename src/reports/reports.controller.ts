import {
  Controller,
  Get,
  Post,
  Patch,
  Query,
  Param,
  Body,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { GetUser } from '../auth/get-user.decorator';
import { User } from '../entities/user.entity';

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post('generate')
  @ApiOperation({ summary: 'Generate monthly report with AI insights' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        month: {
          type: 'string',
          description:
            'Month in ISO date format (optional, defaults to current month)',
          example: '2024-01-01',
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Monthly report generated successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'User not found',
  })
  async generateReport(@GetUser() user: User, @Body('month') month: string) {
    const date = month ? new Date(month) : new Date();
    const report = await this.reportsService.generateReport(user.id, date);
    await this.reportsService.generateInsights(user.id);
    return report;
  }

  @Get('weekly')
  @ApiOperation({ summary: 'Get all weekly reports for the user' })
  @ApiResponse({
    status: 200,
    description: 'List of weekly reports retrieved successfully',
    isArray: true,
  })
  async getWeeklyReports(@GetUser() user: User) {
    return this.reportsService.getWeeklyReports(user.id);
  }

  @Get('weekly/:startDate')
  @ApiOperation({ summary: 'Get a specific weekly report by start date' })
  @ApiResponse({
    status: 200,
    description: 'Weekly report retrieved successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Weekly report not found',
  })
  async getWeeklyReport(
    @GetUser() user: User,
    @Param('startDate') startDate: string,
  ) {
    return this.reportsService.getWeeklyReport(user.id, startDate);
  }

  @Post('weekly/generate')
  @ApiOperation({ summary: 'Generate weekly report with AI insights' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        date: {
          type: 'string',
          description:
            'Date for week calculation (optional, defaults to current date)',
          example: '2024-01-01',
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Weekly report generated successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'User not found',
  })
  async generateWeeklyReport(
    @GetUser() user: User,
    @Body('date') dateStr: string,
  ) {
    const date = dateStr ? new Date(dateStr) : new Date();
    const report = await this.reportsService.generateWeeklyReport(
      user.id,
      date,
    );
    await this.reportsService.generateWeeklyInsights(
      user.id,
      report.weekStartDate.toISOString(),
    );
    return report;
  }

  @Get()
  @ApiOperation({ summary: 'Get monthly report with optional month filter' })
  @ApiQuery({
    name: 'month',
    required: false,
    description: 'Filter by month (ISO date string)',
    example: '2024-01-01',
  })
  @ApiResponse({
    status: 200,
    description: 'Monthly report retrieved successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Report not found',
  })
  async getReport(@GetUser() user: User, @Query('month') month?: string) {
    return this.reportsService.getReport(user.id, month);
  }

  @Patch('weekly/:id/view')
  @ApiOperation({ summary: 'Mark weekly report as viewed' })
  @ApiResponse({
    status: 200,
    description: 'Weekly report marked as viewed',
  })
  @ApiResponse({
    status: 404,
    description: 'Weekly report not found',
  })
  async markWeeklyReportViewed(
    @GetUser() user: User,
    @Param('id') reportId: string,
  ) {
    return this.reportsService.markWeeklyReportViewed(user.id, reportId);
  }
}
