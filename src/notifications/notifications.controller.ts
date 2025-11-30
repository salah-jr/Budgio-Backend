import {
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Body,
  Param,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { NotificationPreferenceService } from './notification-preference.service';
import { RegisterTokenDto } from './dto/register-token.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { SendTestNotificationDto } from './dto/send-test-notification.dto';

@Controller('notifications')
@ApiTags('Notifications')
@ApiBearerAuth()
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly preferenceService: NotificationPreferenceService,
  ) {}

  @Post('register-token')
  @ApiOperation({ summary: 'Register device token for push notifications' })
  @ApiResponse({ status: 201, description: 'Token registered successfully' })
  async registerToken(@Body() dto: RegisterTokenDto, @Request() req: any) {
    const user = req.user;
    const deviceToken = await this.notificationsService.registerDeviceToken(
      user,
      dto.token,
      dto.platform,
      dto.deviceName,
      dto.deviceType,
    );

    return {
      message: 'Device token registered successfully',
      token: {
        id: deviceToken.id,
        platform: deviceToken.platform,
        deviceName: deviceToken.deviceName,
        createdAt: deviceToken.createdAt,
      },
    };
  }

  @Delete('token/:token')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove device token' })
  @ApiResponse({ status: 204, description: 'Token removed successfully' })
  async removeToken(@Param('token') token: string, @Request() req: any) {
    const userId = req.user.sub;
    await this.notificationsService.removeDeviceToken(userId, token);
  }

  @Get('preferences')
  @ApiOperation({ summary: 'Get notification preferences' })
  @ApiResponse({ status: 200, description: 'Returns notification preferences' })
  async getPreferences(@Request() req: any) {
    const userId = req.user.sub;
    const preferences = await this.preferenceService.getPreferences(userId);

    return {
      transactionAlerts: preferences.transactionAlerts,
      budgetAlerts: preferences.budgetAlerts,
      weeklyReports: preferences.weeklyReports,
      dailyReminders: preferences.dailyReminders,
      marketingNotifications: preferences.marketingNotifications,
    };
  }

  @Put('preferences')
  @ApiOperation({ summary: 'Update notification preferences' })
  @ApiResponse({ status: 200, description: 'Preferences updated successfully' })
  async updatePreferences(
    @Body() dto: UpdatePreferencesDto,
    @Request() req: any,
  ) {
    const userId = req.user.sub;
    const preferences = await this.preferenceService.updatePreferences(
      userId,
      dto,
    );

    return {
      message: 'Preferences updated successfully',
      preferences: {
        transactionAlerts: preferences.transactionAlerts,
        budgetAlerts: preferences.budgetAlerts,
        weeklyReports: preferences.weeklyReports,
        dailyReminders: preferences.dailyReminders,
        marketingNotifications: preferences.marketingNotifications,
      },
    };
  }

  @Post('test')
  @ApiOperation({ summary: 'Send test notification' })
  @ApiResponse({ status: 200, description: 'Test notification sent' })
  async sendTestNotification(
    @Body() dto: SendTestNotificationDto,
    @Request() req: any,
  ) {
    const userId = req.user.sub;
    await this.notificationsService.sendNotification(
      userId,
      dto.title,
      dto.body,
      'marketing' as any,
      dto.data,
    );

    return {
      message: 'Test notification sent successfully',
    };
  }
}
