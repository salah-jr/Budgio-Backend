import { Migration } from '@mikro-orm/migrations';

export class Migration20260222000000_RevenueCatWebhook extends Migration {
  override async up(): Promise<void> {
    // New columns on subscriptions table
    this.addSql(
      `alter table "subscriptions" add column "rc_transaction_id" varchar(255) null;`,
    );
    this.addSql(
      `alter table "subscriptions" add column "rc_product_id" varchar(255) null;`,
    );
    this.addSql(
      `alter table "subscriptions" add column "rc_provider" varchar(255) null;`,
    );
    this.addSql(
      `alter table "subscriptions" add column "last_rc_event_at" timestamptz null;`,
    );
    this.addSql(
      `create index "subscriptions_rc_transaction_id_index" on "subscriptions" ("rc_transaction_id");`,
    );

    // New webhook_events table
    this.addSql(
      `create table "webhook_events" (
        "id" uuid not null,
        "created_at" timestamptz not null,
        "updated_at" timestamptz not null,
        "rc_event_id" varchar(255) not null,
        "event_type" varchar(255) not null,
        "app_user_id" varchar(255) not null,
        "product_id" varchar(255) null,
        "processed_at" timestamptz not null,
        "raw_payload" jsonb not null,
        constraint "webhook_events_pkey" primary key ("id")
      );`,
    );
    this.addSql(
      `create unique index "webhook_events_rc_event_id_unique" on "webhook_events" ("rc_event_id");`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "webhook_events";`);
    this.addSql(
      `drop index if exists "subscriptions_rc_transaction_id_index";`,
    );
    this.addSql(
      `alter table "subscriptions" drop column if exists "rc_transaction_id";`,
    );
    this.addSql(
      `alter table "subscriptions" drop column if exists "rc_product_id";`,
    );
    this.addSql(
      `alter table "subscriptions" drop column if exists "rc_provider";`,
    );
    this.addSql(
      `alter table "subscriptions" drop column if exists "last_rc_event_at";`,
    );
  }
}
