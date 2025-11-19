import { Migration } from "@mikro-orm/migrations";

export class Migration20251119003119 extends Migration {
	override async up(): Promise<void> {
		this.addSql(
			`create table "insights" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "content" text not null, "type" text check ("type" in ('spending', 'saving', 'income', 'general')) not null, "monthly_report_id" uuid not null, constraint "insights_pkey" primary key ("id"));`,
		);

		this.addSql(
			`alter table "insights" add constraint "insights_monthly_report_id_foreign" foreign key ("monthly_report_id") references "monthly_reports" ("id") on update cascade;`,
		);
	}
}
