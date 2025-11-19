import { Migration } from "@mikro-orm/migrations";

export class Migration20251119170630 extends Migration {
	override async up(): Promise<void> {
		this.addSql(
			`create table "password_reset_tokens" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "token" varchar(255) not null, "user_id" uuid not null, "expires_at" timestamptz not null, "used" boolean not null default false, constraint "password_reset_tokens_pkey" primary key ("id"));`,
		);
		this.addSql(
			`create index "password_reset_tokens_token_index" on "password_reset_tokens" ("token");`,
		);

		this.addSql(
			`alter table "password_reset_tokens" add constraint "password_reset_tokens_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);
	}
}
