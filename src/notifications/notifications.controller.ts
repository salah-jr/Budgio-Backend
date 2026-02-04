import {
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Body,
  Param,
  Query,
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
import { GetUser } from '../auth/get-user.decorator';
import { User } from '../entities/user.entity';
import { NotificationCategory } from '../entities/notification-history.entity';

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
  async registerToken(@Body() dto: RegisterTokenDto, @GetUser() user: User) {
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
  async removeToken(@Param('token') token: string, @GetUser() user: User) {
    await this.notificationsService.removeDeviceToken(user.id, token);
  }

  @Get('preferences')
  @ApiOperation({ summary: 'Get notification preferences' })
  @ApiResponse({ status: 200, description: 'Returns notification preferences' })
  async getPreferences(@GetUser() user: User) {
    const preferences = await this.preferenceService.getPreferences(user.id);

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
    @GetUser() user: User,
  ) {
    const preferences = await this.preferenceService.updatePreferences(
      user.id,
      dto,
    );

    return {
      transactionAlerts: preferences.transactionAlerts,
      budgetAlerts: preferences.budgetAlerts,
      weeklyReports: preferences.weeklyReports,
      dailyReminders: preferences.dailyReminders,
      marketingNotifications: preferences.marketingNotifications,
    };
  }

  @Get('history')
  @ApiOperation({ summary: 'List notification history for current user' })
  @ApiResponse({
    status: 200,
    description: 'Returns notification history list',
  })
  async listHistory(
    @GetUser() user: User,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('unreadOnly') unreadOnly?: string,
  ) {
    return this.notificationsService.getNotificationHistory(user.id, {
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
      unreadOnly: unreadOnly === 'true',
    });
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get unread notification count for current user' })
  @ApiResponse({
    status: 200,
    description: 'Returns unread notification count',
  })
  async unreadCount(@GetUser() user: User) {
    const count = await this.notificationsService.getUnreadCount(user.id);
    return { count };
  }

  @Put('history/:id/read')
  @ApiOperation({ summary: 'Mark a notification as read' })
  @ApiResponse({ status: 200, description: 'Notification marked as read' })
  async markRead(@GetUser() user: User, @Param('id') id: string) {
    return this.notificationsService.markNotificationRead(user.id, id);
  }

  @Put('history/read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  @ApiResponse({ status: 200, description: 'All notifications marked as read' })
  async markAllRead(@GetUser() user: User) {
    const updatedCount =
      await this.notificationsService.markAllNotificationsRead(user.id);
    return { updatedCount };
  }

  @Post('test')
  @ApiOperation({ summary: 'Send test notification' })
  @ApiResponse({ status: 200, description: 'Test notification sent' })
  async sendTestNotification(
    @Body() dto: SendTestNotificationDto,
    @GetUser() user: User,
  ) {
    await this.notificationsService.sendNotification(
      user.id,
      dto.title,
      dto.body,
      NotificationCategory.MARKETING,
      dto.data,
    );

    return {
      message: 'Test notification sent successfully',
    };
  }
}
