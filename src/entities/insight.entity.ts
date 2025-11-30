import { Entity, Property, ManyToOne, Enum, types } from '@mikro-orm/core';
import { BaseEntity } from './base.entity';
import { MonthlyReport } from './monthly-report.entity';
import { WeeklyReport } from './weekly-report.entity';

export enum InsightType {
  SPENDING = 'spending',
  SAVING = 'saving',
  INCOME = 'income',
  GENERAL = 'general',
}

@Entity({ tableName: 'insights' })
export class Insight extends BaseEntity {
  @Property({ type: types.text })
  content: string;

  @Enum(() => InsightType)
  type: InsightType;

  @ManyToOne(() => MonthlyReport, { nullable: true })
  monthlyReport?: MonthlyReport;

  @ManyToOne(() => WeeklyReport, { nullable: true })
  weeklyReport?: WeeklyReport;

  constructor(
    content: string,
    type: InsightType,
    report?: MonthlyReport | WeeklyReport,
  ) {
    super();
    this.content = content;
    this.type = type;
    if (report instanceof MonthlyReport) {
      this.monthlyReport = report;
    } else if (report instanceof WeeklyReport) {
      this.weeklyReport = report;
    }
  }
}
