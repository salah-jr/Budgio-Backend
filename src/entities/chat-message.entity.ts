import { Entity, Property, ManyToOne, Enum, types } from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { ChatSession } from './chat-session.entity';

export enum ChatRole {
  USER = 'user',
  MODEL = 'model',
}

@Entity({ tableName: 'chat_messages' })
export class ChatMessage extends BaseEntity {
  @ManyToOne(() => ChatSession)
  session!: ChatSession;

  @Enum(() => ChatRole)
  role: ChatRole;

  @Property({ type: types.text })
  content: string;

  constructor(session: ChatSession, role: ChatRole, content: string) {
    super();
    this.session = session;
    this.role = role;
    this.content = content;
  }
}
