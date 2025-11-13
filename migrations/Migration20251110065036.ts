import { Migration } from "@mikro-orm/migrations";

export class Migration20251110065036 extends Migration {
	override async up(): Promise<void> {
		this.addSql(
			`create table "bank_senders" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "sender_id" varchar(255) not null, "bank_name" varchar(255) not null, "country" varchar(255) not null, "is_verified" boolean not null default false, "user_reported" boolean not null default false, constraint "bank_senders_pkey" primary key ("id"));`,
		);
		this.addSql(
			`alter table "bank_senders" add constraint "bank_senders_sender_id_country_unique" unique ("sender_id", "country");`,
		);

		this.addSql(
			`create table "users" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "email" varchar(255) not null, "password" varchar(255) null, "full_name" varchar(255) not null, "default_currency" varchar(255) not null default 'EGP', "language" varchar(255) not null default 'en', "onboarding_completed" boolean not null default false, "is_active" boolean not null default true, "profile_image" varchar(255) null, "provider" text check ("provider" in ('email', 'google', 'apple')) not null, "provider_id" varchar(255) null, "is_email_verified" boolean not null default false, constraint "users_pkey" primary key ("id"));`,
		);
		this.addSql(
			`alter table "users" add constraint "users_email_unique" unique ("email");`,
		);

		this.addSql(
			`create table "sms_suggestions" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "sms_hash" varchar(255) not null, "sender" varchar(255) not null, "raw_text" text not null, "parsed_type" text check ("parsed_type" in ('expense', 'income', 'refund')) not null, "parsed_title" varchar(255) not null, "parsed_amount" numeric(10,2) not null, "parsed_currency" varchar(255) not null, "parsed_date" timestamptz not null, "parsed_category" varchar(255) not null, "card_last4" varchar(255) null, "confidence_score" real not null, "status" text check ("status" in ('pending', 'approved', 'dismissed')) not null default 'pending', "processed_at" timestamptz null, constraint "sms_suggestions_pkey" primary key ("id"));`,
		);
		this.addSql(
			`alter table "sms_suggestions" add constraint "sms_suggestions_sms_hash_unique" unique ("sms_hash");`,
		);

		this.addSql(
			`create table "savings_goals" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "name" varchar(255) not null, "target_amount" numeric(10,2) not null, "current_amount" numeric(10,2) not null default 0, "deadline" date null, "is_general_box" boolean not null default false, "status" text check ("status" in ('active', 'completed', 'paused')) not null default 'active', "deleted_at" timestamptz null, constraint "savings_goals_pkey" primary key ("id"));`,
		);

		this.addSql(
			`create table "savings_contributions" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "savings_goal_id" uuid not null, "amount" numeric(10,2) not null, "type" text check ("type" in ('contribution', 'withdrawal')) not null, "date" date not null, "notes" text null, constraint "savings_contributions_pkey" primary key ("id"));`,
		);

		this.addSql(
			`create table "receipts" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "image_url" varchar(255) not null, "ocr_raw_text" text null, "parsed_data" jsonb null, "confidence_score" real null, "status" text check ("status" in ('pending', 'processed', 'failed')) not null default 'pending', "processed_at" timestamptz null, constraint "receipts_pkey" primary key ("id"));`,
		);

		this.addSql(
			`create table "monthly_reports" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "month" date not null, "total_income" numeric(10,2) not null, "total_spent" numeric(10,2) not null, "total_saved" numeric(10,2) not null, "spending_budget" numeric(10,2) not null, "exceeded_amount" numeric(10,2) not null default 0, "category_breakdown" jsonb not null, "savings_breakdown" jsonb not null, "generated_at" timestamptz not null, "viewed_at" timestamptz null, constraint "monthly_reports_pkey" primary key ("id"));`,
		);

		this.addSql(
			`create table "incomes" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "name" varchar(255) not null, "amount" numeric(10,2) not null, "currency" varchar(255) not null, "month" date not null, "notes" text null, constraint "incomes_pkey" primary key ("id"));`,
		);

		this.addSql(
			`create table "categories" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "name" varchar(255) not null, "icon" varchar(255) not null, "color" varchar(255) not null, "is_default" boolean not null default false, "display_order" int not null, "deleted_at" timestamptz null, constraint "categories_pkey" primary key ("id"));`,
		);

		this.addSql(
			`create table "transactions" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "category_id" uuid null, "type" text check ("type" in ('expense', 'income')) not null, "title" varchar(255) not null, "amount" numeric(10,2) not null, "currency" varchar(255) not null, "date" date not null, "description" text null, "source" text check ("source" in ('manual', 'voice', 'receipt', 'sms')) not null, "receipt_id" uuid null, "sms_suggestion_id" uuid null, "metadata" jsonb null, constraint "transactions_pkey" primary key ("id"));`,
		);
		this.addSql(
			`alter table "transactions" add constraint "transactions_receipt_id_unique" unique ("receipt_id");`,
		);
		this.addSql(
			`alter table "transactions" add constraint "transactions_sms_suggestion_id_unique" unique ("sms_suggestion_id");`,
		);

		this.addSql(
			`create table "monthly_budgets" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "category_id" uuid not null, "month" date not null, "allocated_amount" numeric(10,2) not null, constraint "monthly_budgets_pkey" primary key ("id"));`,
		);

		this.addSql(
			`alter table "sms_suggestions" add constraint "sms_suggestions_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);

		this.addSql(
			`alter table "savings_goals" add constraint "savings_goals_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);

		this.addSql(
			`alter table "savings_contributions" add constraint "savings_contributions_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);
		this.addSql(
			`alter table "savings_contributions" add constraint "savings_contributions_savings_goal_id_foreign" foreign key ("savings_goal_id") references "savings_goals" ("id") on update cascade;`,
		);

		this.addSql(
			`alter table "receipts" add constraint "receipts_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);

		this.addSql(
			`alter table "monthly_reports" add constraint "monthly_reports_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);

		this.addSql(
			`alter table "incomes" add constraint "incomes_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);

		this.addSql(
			`alter table "categories" add constraint "categories_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);

		this.addSql(
			`alter table "transactions" add constraint "transactions_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);
		this.addSql(
			`alter table "transactions" add constraint "transactions_category_id_foreign" foreign key ("category_id") references "categories" ("id") on update cascade on delete set null;`,
		);
		this.addSql(
			`alter table "transactions" add constraint "transactions_receipt_id_foreign" foreign key ("receipt_id") references "receipts" ("id") on update cascade on delete set null;`,
		);
		this.addSql(
			`alter table "transactions" add constraint "transactions_sms_suggestion_id_foreign" foreign key ("sms_suggestion_id") references "sms_suggestions" ("id") on update cascade on delete set null;`,
		);

		this.addSql(
			`alter table "monthly_budgets" add constraint "monthly_budgets_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade;`,
		);
		this.addSql(
			`alter table "monthly_budgets" add constraint "monthly_budgets_category_id_foreign" foreign key ("category_id") references "categories" ("id") on update cascade;`,
		);
	}
}
