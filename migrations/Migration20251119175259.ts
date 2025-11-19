import { Migration } from "@mikro-orm/migrations";

export class Migration20251119175259 extends Migration {
	override async up(): Promise<void> {
		this.addSql(
			`create table "notification_history" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "title" varchar(255) not null, "body" varchar(255) not null, "category" text check ("category" in ('transaction', 'budget', 'report', 'reminder', 'marketing')) not null, "status" text check ("status" in ('sent', 'failed', 'pending')) not null default 'pending', "data" jsonb null, "error_message" varchar(255) null, "badge" int null default 0, "sound" varchar(255) null default 'default', "read" boolean not null default false, "read_at" timestamptz null, constraint "notification_history_pkey" primary key ("id"));`,
		);

		this.addSql(
			`alter table "notification_history" add constraint "notification_history_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);
	}
}
