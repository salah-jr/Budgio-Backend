import {
  Controller,
  Post,
  Get,
  Body,
  BadRequestException,
  HttpCode,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { SubscriptionsService } from './subscriptions.service';
import { GetUser } from '../auth/get-user.decorator';
import { User } from '../entities/user.entity';
import { Public } from 'src/auth/auth.guard';

@ApiTags('Subscriptions')
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(
    private readonly subscriptionsService: SubscriptionsService,
    private readonly configService: ConfigService,
  ) {}

  @Get('plans')
  @Public()
  @ApiOperation({ summary: 'Get all available subscription plans' })
  @ApiResponse({
    status: 200,
    description: 'List of subscription plans retrieved successfully',
    isArray: true,
  })
  async getPlans() {
    return this.subscriptionsService.getPlans();
  }

  @Get('current')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current active subscription for the user' })
  @ApiResponse({
    status: 200,
    description: 'Current subscription retrieved successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'No active subscription found',
  })
  async getCurrentSubscription(@GetUser() user: User) {
    return this.subscriptionsService.getCurrentSubscription(user.id);
  }

  @Post('subscribe')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Subscribe to a plan' })
  @ApiResponse({
    status: 201,
    description: 'Subscription created successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Plan ID is required',
  })
  @ApiResponse({
    status: 404,
    description: 'Plan not found',
  })
  async subscribe(
    @GetUser() user: User,
    @Body('planId') planId: string,
    @Body('autoRenew') autoRenew?: boolean,
  ) {
    if (!planId) {
      throw new BadRequestException('Plan ID is required');
    }
    return this.subscriptionsService.subscribe(user, planId, autoRenew);
  }

  @Post('cancel')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cancel active subscription' })
  @ApiResponse({
    status: 200,
    description: 'Subscription canceled successfully (auto-renew disabled)',
  })
  @ApiResponse({
    status: 404,
    description: 'No active subscription found',
  })
  async cancel(@GetUser() user: User) {
    await this.subscriptionsService.cancelSubscription(user.id);
    return { message: 'Subscription canceled (auto-renew disabled)' };
  }

  @Post('sync-rc')
  @ApiBearerAuth()
  @HttpCode(200)
  @ApiOperation({ summary: 'Sync subscription state from RevenueCat' })
  @ApiResponse({ status: 200, description: 'Sync completed' })
  async syncRc(@GetUser() user: User) {
    const secret = this.configService.get<string>('REVENUECAT_SECRET_KEY') ?? '';
    await this.subscriptionsService.syncWithRevenueCat(user, secret);
    return { synced: true };
  }

  @Post('seed-plans')
  @Public()
  @ApiOperation({ summary: 'Seed subscription plans (development only)' })
  @ApiResponse({
    status: 200,
    description: 'Plans seeded successfully or already exist',
  })
  async seedPlans() {
    const plans = await this.subscriptionsService.getPlans();
    if (plans.length > 0) {
      return { message: 'Plans already seeded' };
    }

    await this.subscriptionsService.createPlan('Free', 0, 5, 5, 30);
    await this.subscriptionsService.createPlan('Pro', 9.99, 100, 100, 30);

    return { message: 'Plans seeded' };
  }
}
