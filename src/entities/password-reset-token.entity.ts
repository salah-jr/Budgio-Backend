import { Entity, Property, ManyToOne, Index } from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';

@Entity({ tableName: 'password_reset_tokens' })
export class PasswordResetToken extends BaseEntity {
  @Property()
  @Index()
  token: string;

  @ManyToOne(() => User)
  user: User;

  @Property()
  expiresAt: Date;

  @Property({ default: false })
  used: boolean = false;

  constructor(token: string, user: User, expiresAt: Date) {
    super();
    this.token = token;
    this.user = user;
    this.expiresAt = expiresAt;
  }
}
