import { Migration } from "@mikro-orm/migrations";

export class Migration20251119172228 extends Migration {
	override async up(): Promise<void> {
		this.addSql(
			`create table "file_metadata" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "filename" varchar(255) not null, "original_name" varchar(255) not null, "mime_type" varchar(255) not null, "size" int not null, "bucket" varchar(255) not null default 'budgio-files', "key" varchar(255) not null, "category" text check ("category" in ('receipt', 'profile', 'document', 'export')) not null, "url" varchar(255) null, constraint "file_metadata_pkey" primary key ("id"));`,
		);
		this.addSql(
			`create index "file_metadata_key_index" on "file_metadata" ("key");`,
		);

		this.addSql(
			`alter table "file_metadata" add constraint "file_metadata_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);
	}
}
