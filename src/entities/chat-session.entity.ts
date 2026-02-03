import {
  Entity,
  Property,
  ManyToOne,
  OneToMany,
  Collection,
  Index,
  types,
} from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';
import { ChatMessage } from './chat-message.entity';

@Entity({ tableName: 'chat_sessions' })
@Index({ properties: ['user', 'createdAt'] })
export class ChatSession extends BaseEntity {
  @ManyToOne(() => User)
  user!: User;

  @Property({ default: 'New Chat' })
  title: string;

  @Property({ type: types.datetime, nullable: true })
  deletedAt?: Date;

  @OneToMany(() => ChatMessage, (message) => message.session)
  messages = new Collection<ChatMessage>(this);

  constructor(user: User, title: string = 'New Chat') {
    super();
    this.user = user;
    this.title = title;
  }
}
