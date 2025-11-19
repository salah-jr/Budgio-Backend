import { Migration } from "@mikro-orm/migrations";

export class Migration20251119192239_AddProfileImageFileIdToUser extends Migration {
	override async up(): Promise<void> {
		this.addSql(
			`alter table "users" add column "profile_image_file_id" varchar(255) null;`,
		);
	}

	override async down(): Promise<void> {
		this.addSql(`alter table "users" drop column "profile_image_file_id";`);
	}
}
