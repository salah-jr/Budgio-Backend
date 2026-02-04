import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { Expo, ExpoPushMessage } from 'expo-server-sdk';
import { EntityManager, FilterQuery, QueryOrder } from '@mikro-orm/core';
import { DeviceToken } from '../entities/device-token.entity';
import { User } from '../entities/user.entity';
import { DevicePlatform } from '../entities/device-token.entity';
import {
  NotificationHistory,
  NotificationCategory,
  NotificationStatus,
} from '../entities/notification-history.entity';

export interface SendNotificationDto {
  userId: string;
  title: string;
  body: string;
  category: NotificationCategory;
  data?: Record<string, any>;
  badge?: number;
  sound?: string;
}

export interface NotificationHistoryQuery {
  limit?: number;
  offset?: number;
  unreadOnly?: boolean;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private expo: Expo;

  constructor(private readonly em: EntityManager) {
    this.expo = new Expo();
  }

  async registerDeviceToken(
    user: User,
    token: string,
    platform: DevicePlatform,
    deviceName?: string,
    deviceType?: string,
  ): Promise<DeviceToken> {
    if (!Expo.isExpoPushToken(token)) {
      throw new BadRequestException('Invalid Expo push token');
    }

    const existingToken = await this.em.findOne(DeviceToken, {
      user: user.id,
      token,
    });

    if (existingToken) {
      existingToken.isActive = true;
      existingToken.lastUsedAt = new Date();
      existingToken.deviceName = deviceName || existingToken.deviceName;
      existingToken.deviceType = deviceType || existingToken.deviceType;
      await this.em.flush();
      this.logger.log(`Updated device token for user ${user.id}`);
      return existingToken;
    }

    const deviceToken = new DeviceToken(
      user,
      token,
      platform,
      deviceName,
      deviceType,
    );
    await this.em.persistAndFlush(deviceToken);
    this.logger.log(`Registered new device token for user ${user.id}`);
    return deviceToken;
  }

  async removeDeviceToken(userId: string, token: string): Promise<void> {
    const deviceToken = await this.em.findOne(DeviceToken, {
      user: userId,
      token,
    });

    if (deviceToken) {
      deviceToken.isActive = false;
      await this.em.flush();
      this.logger.log(`Deactivated device token for user ${userId}`);
    }
  }

  async getUserDeviceTokens(userId: string): Promise<string[]> {
    const devices = await this.em.find(DeviceToken, {
      user: userId,
      isActive: true,
    });

    return devices
      .map((d) => d.token)
      .filter((token) => Expo.isExpoPushToken(token));
  }

  async getNotificationHistory(
    userId: string,
    query: NotificationHistoryQuery,
  ) {
    const limit =
      query.limit && Number.isFinite(query.limit)
        ? Math.min(Math.max(query.limit, 1), 100)
        : 20;
    const offset =
      query.offset && Number.isFinite(query.offset)
        ? Math.max(query.offset, 0)
        : 0;

    const where: FilterQuery<NotificationHistory> = { user: userId };
    if (query.unreadOnly) {
      where.read = false;
    }

    const [items, total] = await this.em.findAndCount(
      NotificationHistory,
      where,
      {
        orderBy: { createdAt: QueryOrder.DESC },
        limit,
        offset,
      },
    );

    return {
      items: items.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        category: n.category,
        status: n.status,
        data: n.data,
        badge: n.badge,
        sound: n.sound,
        read: n.read,
        readAt: n.readAt,
        createdAt: n.createdAt,
      })),
      total,
      limit,
      offset,
    };
  }

  async getUnreadCount(userId: string): Promise<number> {
    return this.em.count(NotificationHistory, { user: userId, read: false });
  }

  async markNotificationRead(userId: string, notificationId: string) {
    const notification = await this.em.findOne(NotificationHistory, {
      id: notificationId,
      user: userId,
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    if (!notification.read) {
      notification.read = true;
      notification.readAt = new Date();
      await this.em.flush();
    }

    return {
      id: notification.id,
      read: notification.read,
      readAt: notification.readAt,
    };
  }

  async markAllNotificationsRead(userId: string): Promise<number> {
    const updatedCount = await this.em.nativeUpdate(
      NotificationHistory,
      { user: userId, read: false },
      { read: true, readAt: new Date() },
    );

    return typeof updatedCount === 'number' ? updatedCount : 0;
  }

  async sendNotification(
    userId: string,
    title: string,
    body: string,
    category: NotificationCategory,
    data?: Record<string, any>,
    badge?: number,
    sound: string = 'default',
  ): Promise<void> {
    const tokens = await this.getUserDeviceTokens(userId);

    const user = await this.em.findOneOrFail(User, userId);
    const history = new NotificationHistory(user, title, body, category, data);
    history.badge = badge;
    history.sound = sound;

    if (tokens.length === 0) {
      this.logger.warn(`No active device tokens for user ${userId}`);
      history.status = NotificationStatus.FAILED;
      history.errorMessage = 'No active device tokens';
      await this.em.persistAndFlush(history);
      return;
    }

    const messages: ExpoPushMessage[] = tokens.map((token) => ({
      to: token,
      sound: sound === 'default' ? 'default' : null,
      title,
      body,
      data: data as Record<string, any>,
      badge,
    }));

    try {
      await this.sendPushNotifications(messages);
      history.status = NotificationStatus.SENT;
    } catch (error) {
      history.status = NotificationStatus.FAILED;
      history.errorMessage = (error as Error).message;
      this.logger.error(
        `Failed to send notification: ${(error as Error).message}`,
      );
    }

    await this.em.persistAndFlush(history);
  }

  async sendBatchNotifications(
    notifications: SendNotificationDto[],
  ): Promise<void> {
    const messages: ExpoPushMessage[] = [];

    for (const notification of notifications) {
      const tokens = await this.getUserDeviceTokens(notification.userId);

      for (const token of tokens) {
        messages.push({
          to: token,
          sound: notification.sound === 'default' ? 'default' : null,
          title: notification.title,
          body: notification.body,
          data: notification.data as Record<string, any>,
          badge: notification.badge,
        });
      }

      const user = await this.em.findOneOrFail(User, notification.userId);
      const history = new NotificationHistory(
        user,
        notification.title,
        notification.body,
        notification.category,
        notification.data,
      );
      history.badge = notification.badge;
      history.sound = notification.sound || 'default';
      history.status = NotificationStatus.SENT;
      this.em.persist(history);
    }

    if (messages.length > 0) {
      await this.sendPushNotifications(messages);
    }

    await this.em.flush();
  }

  private async sendPushNotifications(
    messages: ExpoPushMessage[],
  ): Promise<void> {
    const chunks = this.expo.chunkPushNotifications(messages);

    for (const chunk of chunks) {
      try {
        const ticketChunk = await this.expo.sendPushNotificationsAsync(chunk);
        this.logger.log(`Sent ${chunk.length} notifications`);

        for (let i = 0; i < ticketChunk.length; i++) {
          const ticket = ticketChunk[i];
          const message = chunk[i];

          if (ticket?.status !== 'error') {
            continue;
          }

          this.logger.error(`Push notification error: ${ticket.message}`);

          if (ticket.details?.error === 'DeviceNotRegistered') {
            const token =
              typeof message?.to === 'string' ? message.to : undefined;
            if (token) {
              await this.deactivateToken(token);
            }
          }
        }
      } catch (error) {
        this.logger.error('Error sending push notifications:', error);
      }
    }
  }

  private async deactivateToken(token: string): Promise<void> {
    const deviceToken = await this.em.findOne(DeviceToken, { token });
    if (!deviceToken || !deviceToken.isActive) {
      return;
    }
    deviceToken.isActive = false;
    await this.em.flush();
    this.logger.log(`Deactivated unregistered device token ${token}`);
  }
}
