import { Migration } from '@mikro-orm/migrations';

export class Migration20260130_AddLastNotifiedThresholdToMonthlyBudgets extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table "monthly_budgets" add column "last_notified_threshold" int not null default 0;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "monthly_budgets" drop column "last_notified_threshold";`);
  }

}
