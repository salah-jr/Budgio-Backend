import { Migration } from '@mikro-orm/migrations';

export class Migration20251206154816_IncreaseProfileImageLength extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table "users" alter column "profile_image" type varchar(500) using ("profile_image"::varchar(500));`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "users" alter column "profile_image" type varchar(255) using ("profile_image"::varchar(255));`);
  }

}
