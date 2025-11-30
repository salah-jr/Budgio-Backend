import { Entity, ManyToOne, PrimaryKey, Property, Enum } from '@mikro-orm/core';
import { User } from './user.entity';
import { v4 } from 'uuid';

export enum ExportType {
  TRANSACTIONS = 'TRANSACTIONS',
  BUDGETS = 'BUDGETS',
  REPORTS = 'REPORTS',
}

export enum ExportFormat {
  CSV = 'CSV',
  JSON = 'JSON',
  PDF = 'PDF',
}

@Entity()
export class ExportLog {
  @PrimaryKey()
  id: string = v4();

  @ManyToOne(() => User)
  user: User;

  @Enum(() => ExportType)
  type: ExportType;

  @Enum(() => ExportFormat)
  format: ExportFormat;

  @Property()
  createdAt: Date = new Date();

  constructor(user: User, type: ExportType, format: ExportFormat) {
    this.user = user;
    this.type = type;
    this.format = format;
  }
}
