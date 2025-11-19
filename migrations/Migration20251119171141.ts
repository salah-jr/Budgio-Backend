import { Migration } from "@mikro-orm/migrations";

export class Migration20251119171141 extends Migration {
	override async up(): Promise<void> {
		this.addSql(
			`create table "user_sessions" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "token" varchar(255) not null, "device_name" varchar(255) null, "device_type" varchar(255) null, "browser" varchar(255) null, "os" varchar(255) null, "ip_address" varchar(255) not null, "last_activity_at" timestamptz not null, "expires_at" timestamptz not null, "is_active" boolean not null default true, constraint "user_sessions_pkey" primary key ("id"));`,
		);
		this.addSql(
			`create index "user_sessions_token_index" on "user_sessions" ("token");`,
		);

		this.addSql(
			`alter table "user_sessions" add constraint "user_sessions_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);
	}
}
