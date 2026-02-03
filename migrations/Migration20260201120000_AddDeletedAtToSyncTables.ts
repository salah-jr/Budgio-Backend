import { Migration } from '@mikro-orm/migrations';

export class Migration20260201120000_AddDeletedAtToSyncTables extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table "transactions" add column "deleted_at" timestamptz null;`);
    this.addSql(`alter table "monthly_budgets" add column "deleted_at" timestamptz null;`);
    this.addSql(`alter table "incomes" add column "deleted_at" timestamptz null;`);
    this.addSql(`alter table "savings_contributions" add column "deleted_at" timestamptz null;`);
    this.addSql(`alter table "monthly_reports" add column "deleted_at" timestamptz null;`);
    this.addSql(`alter table "chat_sessions" add column "deleted_at" timestamptz null;`);
    this.addSql(`alter table "chat_messages" add column "deleted_at" timestamptz null;`);
    this.addSql(`alter table "chat_messages" add column "tokens_used" int null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "transactions" drop column "deleted_at";`);
    this.addSql(`alter table "monthly_budgets" drop column "deleted_at";`);
    this.addSql(`alter table "incomes" drop column "deleted_at";`);
    this.addSql(`alter table "savings_contributions" drop column "deleted_at";`);
    this.addSql(`alter table "monthly_reports" drop column "deleted_at";`);
    this.addSql(`alter table "chat_sessions" drop column "deleted_at";`);
    this.addSql(`alter table "chat_messages" drop column "deleted_at";`);
    this.addSql(`alter table "chat_messages" drop column "tokens_used";`);
  }

}
