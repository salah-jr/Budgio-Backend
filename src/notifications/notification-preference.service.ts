import { Injectable } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { NotificationPreference } from '../entities/notification-preference.entity';
import { User } from '../entities/user.entity';

export type NotificationType =
  | 'transactionAlerts'
  | 'budgetAlerts'
  | 'weeklyReports'
  | 'dailyReminders'
  | 'marketingNotifications';

@Injectable()
export class NotificationPreferenceService {
  constructor(private readonly em: EntityManager) {}

  async getPreferences(userId: string): Promise<NotificationPreference> {
    let preferences = await this.em.findOne(NotificationPreference, {
      user: userId,
    });

    if (!preferences) {
      const user = await this.em.findOneOrFail(User, userId);
      preferences = new NotificationPreference(user);
      await this.em.persistAndFlush(preferences);
    }

    return preferences;
  }

  async updatePreferences(
    userId: string,
    updates: Partial<
      Omit<NotificationPreference, 'id' | 'user' | 'createdAt' | 'updatedAt'>
    >,
  ): Promise<NotificationPreference> {
    const preferences = await this.getPreferences(userId);

    Object.assign(preferences, updates);
    await this.em.flush();

    return preferences;
  }

  async canSendNotification(
    userId: string,
    type: NotificationType,
  ): Promise<boolean> {
    const preferences = await this.getPreferences(userId);
    return preferences[type] === true;
  }
}
