import { Entity, Property, ManyToOne, Index } from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';

@Entity({ tableName: 'user_sessions' })
export class UserSession extends BaseEntity {
  @ManyToOne(() => User)
  user: User;

  @Property()
  @Index()
  token: string;

  @Property()
  deviceName?: string;

  @Property()
  deviceType?: string;

  @Property()
  browser?: string;

  @Property()
  os?: string;

  @Property()
  ipAddress: string;

  @Property()
  lastActivityAt: Date = new Date();

  @Property()
  expiresAt: Date;

  @Property({ default: true })
  isActive: boolean = true;

  constructor(
    user: User,
    token: string,
    ipAddress: string,
    expiresAt: Date,
    deviceInfo?: {
      deviceName?: string;
      deviceType?: string;
      browser?: string;
      os?: string;
    },
  ) {
    super();
    this.user = user;
    this.token = token;
    this.ipAddress = ipAddress;
    this.expiresAt = expiresAt;
    if (deviceInfo) {
      this.deviceName = deviceInfo.deviceName;
      this.deviceType = deviceInfo.deviceType;
      this.browser = deviceInfo.browser;
      this.os = deviceInfo.os;
    }
  }
}
