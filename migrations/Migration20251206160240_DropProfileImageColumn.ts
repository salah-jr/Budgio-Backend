import { Migration } from '@mikro-orm/migrations';

export class Migration20251206160240_DropProfileImageColumn extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table "users" drop column "profile_image";`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "users" add column "profile_image" varchar(500) null;`);
  }

}
