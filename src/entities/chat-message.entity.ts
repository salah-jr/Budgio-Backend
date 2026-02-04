import { Entity, Property, ManyToOne, Enum, types } from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { ChatSession } from './chat-session.entity';

export enum ChatRole {
  USER = 'user',
  ASSISTANT = 'assistant',
}

@Entity({ tableName: 'chat_messages' })
export class ChatMessage extends BaseEntity {
  @ManyToOne(() => ChatSession)
  session!: ChatSession;

  @Enum(() => ChatRole)
  role: ChatRole;

  @Property({ type: types.text })
  content: string;

  @Property({ type: types.integer, nullable: true })
  tokensUsed?: number;

  @Property({ type: types.datetime, nullable: true })
  deletedAt?: Date;

  constructor(session: ChatSession, role: ChatRole, content: string) {
    super();
    this.session = session;
    this.role = role;
    this.content = content;
  }
}
