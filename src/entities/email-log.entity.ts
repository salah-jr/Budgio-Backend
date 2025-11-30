import { Entity, PrimaryKey, Property } from '@mikro-orm/core';
import { v4 } from 'uuid';

@Entity()
export class EmailLog {
  @PrimaryKey({ type: 'uuid' })
  id: string = v4();

  @Property()
  to: string;

  @Property()
  subject: string;

  @Property({ nullable: true, type: 'text' })
  body?: string;

  @Property()
  status: string;

  @Property()
  createdAt: Date = new Date();

  constructor(to: string, subject: string, status: string, body?: string) {
    this.to = to;
    this.subject = subject;
    this.status = status;
    this.body = body;
  }
}
