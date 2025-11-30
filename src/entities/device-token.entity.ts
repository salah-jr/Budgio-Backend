import { Entity, Property, ManyToOne, Index, Enum } from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';

export enum DevicePlatform {
  IOS = 'ios',
  ANDROID = 'android',
}

@Entity({ tableName: 'device_tokens' })
export class DeviceToken extends BaseEntity {
  @ManyToOne(() => User)
  user: User;

  @Property()
  @Index()
  token: string;

  @Property({ nullable: true })
  deviceName?: string;

  @Property({ nullable: true })
  deviceType?: string;

  @Enum(() => DevicePlatform)
  platform: DevicePlatform;

  @Property({ default: true })
  isActive: boolean = true;

  @Property()
  lastUsedAt: Date = new Date();

  constructor(
    user: User,
    token: string,
    platform: DevicePlatform,
    deviceName?: string,
    deviceType?: string,
  ) {
    super();
    this.user = user;
    this.token = token;
    this.platform = platform;
    this.deviceName = deviceName;
    this.deviceType = deviceType;
  }
}
