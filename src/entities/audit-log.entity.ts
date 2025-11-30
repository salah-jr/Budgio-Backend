import { Entity, PrimaryKey, Property } from '@mikro-orm/core';
import { v4 } from 'uuid';

@Entity({ tableName: 'audit_logs' })
export class AuditLog {
  @PrimaryKey({ type: 'uuid' })
  id: string = v4();

  @Property({ nullable: true })
  userId?: string;

  @Property()
  method: string;

  @Property()
  path: string;

  @Property()
  statusCode: number;

  @Property()
  duration: number;

  @Property({ nullable: true })
  ip?: string;

  @Property({ nullable: true })
  userAgent?: string;

  @Property({ type: 'json', nullable: true })
  body?: any;

  @Property()
  createdAt: Date = new Date();

  constructor(partial?: Partial<AuditLog>) {
    Object.assign(this, partial);
  }
}
