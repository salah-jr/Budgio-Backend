import { Migration } from "@mikro-orm/migrations";

export class Migration20251119161640 extends Migration {
	override async up(): Promise<void> {
		this.addSql(
			`create table "audit_logs" ("id" uuid not null, "user_id" varchar(255) null, "method" varchar(255) not null, "path" varchar(255) not null, "status_code" int not null, "duration" int not null, "ip" varchar(255) null, "user_agent" varchar(255) null, "body" jsonb null, "created_at" timestamptz not null, constraint "audit_logs_pkey" primary key ("id"));`,
		);
	}
}
