import { Migration } from '@mikro-orm/migrations';

export class Migration20260223090000_AddRcProductIdToPlans extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      'alter table "plans" add column "rc_product_id" varchar(255) null;',
    );
    this.addSql(
      'create unique index "plans_rc_product_id_unique" on "plans" ("rc_product_id");',
    );
  }

  override async down(): Promise<void> {
    this.addSql('drop index if exists "plans_rc_product_id_unique";');
    this.addSql(
      'alter table "plans" drop column if exists "rc_product_id";',
    );
  }
}
