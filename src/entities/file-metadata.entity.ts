import { Entity, Property, ManyToOne, Index, Enum } from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { User } from './user.entity';

export enum FileCategory {
  RECEIPT = 'receipt',
  PROFILE = 'profile',
  DOCUMENT = 'document',
  EXPORT = 'export',
}

@Entity({ tableName: 'file_metadata' })
export class FileMetadata extends BaseEntity {
  @ManyToOne(() => User)
  user: User;

  @Property()
  filename: string;

  @Property()
  originalName: string;

  @Property()
  mimeType: string;

  @Property()
  size: number;

  @Property({ default: 'budgio-files' })
  bucket: string = 'budgio-files';

  @Property()
  @Index()
  key: string;

  @Enum(() => FileCategory)
  category: FileCategory;

  @Property({ nullable: true })
  url?: string;

  constructor(
    user: User,
    filename: string,
    originalName: string,
    mimeType: string,
    size: number,
    key: string,
    category: FileCategory,
  ) {
    super();
    this.user = user;
    this.filename = filename;
    this.originalName = originalName;
    this.mimeType = mimeType;
    this.size = size;
    this.key = key;
    this.category = category;
  }
}
