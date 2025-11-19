import { Migration } from "@mikro-orm/migrations";

export class Migration20251119161103 extends Migration {
	override async up(): Promise<void> {
		this.addSql(
			`create table "plans" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "name" varchar(255) not null, "price" numeric(10,2) not null, "ocr_limit" int not null, "voice_limit" int not null, "duration_days" int not null, "features" jsonb null, constraint "plans_pkey" primary key ("id"));`,
		);

		this.addSql(
			`create table "subscriptions" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "plan_id" uuid not null, "status" text check ("status" in ('active', 'expired', 'canceled')) not null default 'active', "auto_renew" boolean not null default false, "start_date" timestamptz not null, "end_date" timestamptz not null, "ocr_usage" int not null default 0, "voice_usage" int not null default 0, constraint "subscriptions_pkey" primary key ("id"));`,
		);

		this.addSql(
			`create table "export_log" ("id" varchar(255) not null, "user_id" uuid not null, "type" text check ("type" in ('TRANSACTIONS', 'BUDGETS', 'REPORTS')) not null, "format" text check ("format" in ('CSV', 'JSON', 'PDF')) not null, "created_at" timestamptz not null, constraint "export_log_pkey" primary key ("id"));`,
		);

		this.addSql(
			`create table "chat_sessions" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "title" varchar(255) not null default 'New Chat', constraint "chat_sessions_pkey" primary key ("id"));`,
		);
		this.addSql(
			`create index "chat_sessions_user_id_created_at_index" on "chat_sessions" ("user_id", "created_at");`,
		);

		this.addSql(
			`create table "chat_messages" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "session_id" uuid not null, "role" text check ("role" in ('user', 'model')) not null, "content" text not null, constraint "chat_messages_pkey" primary key ("id"));`,
		);

		this.addSql(
			`create table "weekly_reports" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "week_start_date" date not null, "week_end_date" date not null, "total_income" numeric(10,2) not null, "total_spent" numeric(10,2) not null, "transaction_count" int not null, "average_transaction_value" numeric(10,2) not null, "spending_budget" numeric(10,2) not null, "category_breakdown" jsonb not null, "spending_trend" jsonb not null, "percentage_change" numeric(5,2) not null, "generated_at" timestamptz not null, "viewed_at" timestamptz null, constraint "weekly_reports_pkey" primary key ("id"));`,
		);
		this.addSql(
			`create index "weekly_reports_user_id_viewed_at_index" on "weekly_reports" ("user_id", "viewed_at");`,
		);
		this.addSql(
			`alter table "weekly_reports" add constraint "weekly_reports_user_id_week_start_date_unique" unique ("user_id", "week_start_date");`,
		);

		this.addSql(
			`alter table "subscriptions" add constraint "subscriptions_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);
		this.addSql(
			`alter table "subscriptions" add constraint "subscriptions_plan_id_foreign" foreign key ("plan_id") references "plans" ("id") on update cascade;`,
		);

		this.addSql(
			`alter table "export_log" add constraint "export_log_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);

		this.addSql(
			`alter table "chat_sessions" add constraint "chat_sessions_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);

		this.addSql(
			`alter table "chat_messages" add constraint "chat_messages_session_id_foreign" foreign key ("session_id") references "chat_sessions" ("id") on update cascade;`,
		);

		this.addSql(
			`alter table "weekly_reports" add constraint "weekly_reports_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);

		this.addSql(
			`alter table "insights" drop constraint "insights_monthly_report_id_foreign";`,
		);

		this.addSql(
			`alter table "monthly_reports" add column "unallocated_cash" numeric(10,2) not null default 0;`,
		);

		this.addSql(
			`alter table "insights" add column "weekly_report_id" uuid null;`,
		);
		this.addSql(
			`alter table "insights" alter column "monthly_report_id" drop default;`,
		);
		this.addSql(
			`alter table "insights" alter column "monthly_report_id" type uuid using ("monthly_report_id"::text::uuid);`,
		);
		this.addSql(
			`alter table "insights" alter column "monthly_report_id" drop not null;`,
		);
		this.addSql(
			`alter table "insights" add constraint "insights_weekly_report_id_foreign" foreign key ("weekly_report_id") references "weekly_reports" ("id") on update cascade on delete set null;`,
		);
		this.addSql(
			`alter table "insights" add constraint "insights_monthly_report_id_foreign" foreign key ("monthly_report_id") references "monthly_reports" ("id") on update cascade on delete set null;`,
		);
	}

	override async down(): Promise<void> {
		this.addSql(
			`alter table "insights" drop constraint "insights_monthly_report_id_foreign";`,
		);

		this.addSql(
			`alter table "insights" alter column "monthly_report_id" drop default;`,
		);
		this.addSql(
			`alter table "insights" alter column "monthly_report_id" type uuid using ("monthly_report_id"::text::uuid);`,
		);
		this.addSql(
			`alter table "insights" alter column "monthly_report_id" set not null;`,
		);
		this.addSql(
			`alter table "insights" add constraint "insights_monthly_report_id_foreign" foreign key ("monthly_report_id") references "monthly_reports" ("id") on update cascade;`,
		);
	}
}
