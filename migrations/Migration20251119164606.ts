import { Migration } from "@mikro-orm/migrations";

export class Migration20251119164606 extends Migration {
	override async up(): Promise<void> {
		this.addSql(
			`create table "email_log" ("id" uuid not null, "to" varchar(255) not null, "subject" varchar(255) not null, "body" text null, "status" varchar(255) not null, "created_at" timestamptz not null, constraint "email_log_pkey" primary key ("id"));`,
		);
	}
}
