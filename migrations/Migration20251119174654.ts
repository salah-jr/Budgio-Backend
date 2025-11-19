import { Migration } from "@mikro-orm/migrations";

export class Migration20251119174654 extends Migration {
	override async up(): Promise<void> {
		this.addSql(
			`create table "notification_preferences" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "transaction_alerts" boolean not null default true, "budget_alerts" boolean not null default true, "weekly_reports" boolean not null default true, "daily_reminders" boolean not null default true, "marketing_notifications" boolean not null default false, constraint "notification_preferences_pkey" primary key ("id"));`,
		);
		this.addSql(
			`alter table "notification_preferences" add constraint "notification_preferences_user_id_unique" unique ("user_id");`,
		);

		this.addSql(
			`create table "device_tokens" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "token" varchar(255) not null, "device_name" varchar(255) null, "device_type" varchar(255) null, "platform" text check ("platform" in ('ios', 'android')) not null, "is_active" boolean not null default true, "last_used_at" timestamptz not null, constraint "device_tokens_pkey" primary key ("id"));`,
		);
		this.addSql(
			`create index "device_tokens_token_index" on "device_tokens" ("token");`,
		);

		this.addSql(
			`alter table "notification_preferences" add constraint "notification_preferences_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);

		this.addSql(
			`alter table "device_tokens" add constraint "device_tokens_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);
	}
}
