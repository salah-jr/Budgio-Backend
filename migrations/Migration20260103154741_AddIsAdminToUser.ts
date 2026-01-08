import { Migration } from '@mikro-orm/migrations';

export class Migration20260103154741_AddIsAdminToUser extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table "notification_history" drop constraint if exists "notification_history_category_check";`);

    this.addSql(`alter table "users" add column "is_admin" boolean not null default false;`);

    this.addSql(`alter table "notification_history" add constraint "notification_history_category_check" check("category" in ('transaction', 'budget', 'report', 'reminder', 'marketing', 'system', 'news'));`);

    this.addSql(`alter table "weekly_reports" alter column "total_income" type double precision using ("total_income"::double precision);`);
    this.addSql(`alter table "weekly_reports" alter column "total_spent" type double precision using ("total_spent"::double precision);`);
    this.addSql(`alter table "weekly_reports" alter column "average_transaction_value" type double precision using ("average_transaction_value"::double precision);`);
    this.addSql(`alter table "weekly_reports" alter column "spending_budget" type double precision using ("spending_budget"::double precision);`);
    this.addSql(`alter table "weekly_reports" alter column "percentage_change" type double precision using ("percentage_change"::double precision);`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "notification_history" drop constraint if exists "notification_history_category_check";`);

    this.addSql(`alter table "users" drop column "is_admin";`);

    this.addSql(`alter table "notification_history" add constraint "notification_history_category_check" check("category" in ('transaction', 'budget', 'report', 'reminder', 'marketing'));`);

    this.addSql(`alter table "weekly_reports" alter column "total_income" type numeric(10,2) using ("total_income"::numeric(10,2));`);
    this.addSql(`alter table "weekly_reports" alter column "total_spent" type numeric(10,2) using ("total_spent"::numeric(10,2));`);
    this.addSql(`alter table "weekly_reports" alter column "average_transaction_value" type numeric(10,2) using ("average_transaction_value"::numeric(10,2));`);
    this.addSql(`alter table "weekly_reports" alter column "spending_budget" type numeric(10,2) using ("spending_budget"::numeric(10,2));`);
    this.addSql(`alter table "weekly_reports" alter column "percentage_change" type numeric(5,2) using ("percentage_change"::numeric(5,2));`);
  }

}
