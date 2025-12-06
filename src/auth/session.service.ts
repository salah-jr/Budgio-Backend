import { Injectable } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { UserSession } from '../entities/user-session.entity';
import { User } from '../entities/user.entity';
import * as UAParser from 'ua-parser-js';

@Injectable()
export class SessionService {
  constructor(private readonly em: EntityManager) {}

  async createSession(
    user: User,
    token: string,
    ipAddress: string,
    userAgent?: string,
  ): Promise<UserSession> {
    const deviceInfo = this.parseUserAgent(userAgent);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const session = new UserSession(
      user,
      token,
      ipAddress,
      expiresAt,
      deviceInfo,
    );
    await this.em.persistAndFlush(session);

    return session;
  }

  async getUserSessions(userId: string): Promise<UserSession[]> {
    return this.em.find(
      UserSession,
      {
        user: userId,
        isActive: true,
        expiresAt: { $gt: new Date() },
      },
      {
        orderBy: { lastActivityAt: 'DESC' },
      },
    );
  }

  async updateSessionActivity(token: string): Promise<void> {
    const session = await this.em.findOne(UserSession, {
      token,
      isActive: true,
    });
    if (session) {
      session.lastActivityAt = new Date();
      await this.em.flush();
    }
  }

  async revokeSession(sessionId: string, userId: string): Promise<void> {
    const session = await this.em.findOne(UserSession, {
      id: sessionId,
      user: userId,
    });

    if (session) {
      session.isActive = false;
      await this.em.flush();
    }
  }

  async revokeSessionByToken(token: string): Promise<void> {
    const session = await this.em.findOne(UserSession, { token });
    if (session) {
      session.isActive = false;
      await this.em.flush();
    }
  }

  async revokeAllSessions(userId: string, exceptToken?: string): Promise<void> {
    const sessions = await this.em.find(UserSession, {
      user: userId,
      isActive: true,
      ...(exceptToken && { token: { $ne: exceptToken } }),
    });

    sessions.forEach((session) => {
      session.isActive = false;
    });

    await this.em.flush();
  }

  async isSessionActive(token: string): Promise<boolean> {
    const session = await this.em.findOne(UserSession, {
      token,
      isActive: true,
      expiresAt: { $gt: new Date() },
    });
    return !!session;
  }

  async cleanupExpiredSessions(): Promise<void> {
    const expiredSessions = await this.em.find(UserSession, {
      expiresAt: { $lt: new Date() },
      isActive: true,
    });

    expiredSessions.forEach((session) => {
      session.isActive = false;
    });

    await this.em.flush();
  }

  private parseUserAgent(userAgent?: string): {
    deviceName?: string;
    deviceType?: string;
    browser?: string;
    os?: string;
  } {
    if (!userAgent) return {};

    const parser = new UAParser.UAParser(userAgent);
    const result = parser.getResult();

    return {
      deviceName: result.device.model || 'Unknown Device',
      deviceType: result.device.type || 'desktop',
      browser: result.browser.name
        ? `${result.browser.name} ${result.browser.version}`
        : undefined,
      os: result.os.name ? `${result.os.name} ${result.os.version}` : undefined,
    };
  }
}
