import { Migration } from "@mikro-orm/migrations";

export class Migration20251119000543 extends Migration {
	override async up(): Promise<void> {
		this.addSql(
			`alter table "users" add column "enable_daily_reminder" boolean not null default false;`,
		);
	}
}
