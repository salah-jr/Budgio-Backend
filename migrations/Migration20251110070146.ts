import { Migration } from "@mikro-orm/migrations";

export class Migration20251110070146 extends Migration {
	override async up(): Promise<void> {
		this.addSql(
			`create index "sms_suggestions_user_id_sender_created_at_index" on "sms_suggestions" ("user_id", "sender", "created_at");`,
		);
		this.addSql(
			`create index "sms_suggestions_user_id_status_created_at_index" on "sms_suggestions" ("user_id", "status", "created_at");`,
		);

		this.addSql(
			`create index "savings_goals_user_id_deadline_index" on "savings_goals" ("user_id", "deadline");`,
		);
		this.addSql(
			`create index "savings_goals_user_id_status_deleted_at_index" on "savings_goals" ("user_id", "status", "deleted_at");`,
		);

		this.addSql(
			`create index "savings_contributions_user_id_date_index" on "savings_contributions" ("user_id", "date");`,
		);
		this.addSql(
			`create index "savings_contributions_savings_goal_id_date_index" on "savings_contributions" ("savings_goal_id", "date");`,
		);

		this.addSql(
			`create index "receipts_status_index" on "receipts" ("status");`,
		);
		this.addSql(
			`create index "receipts_user_id_created_at_index" on "receipts" ("user_id", "created_at");`,
		);

		this.addSql(
			`create index "monthly_reports_user_id_viewed_at_index" on "monthly_reports" ("user_id", "viewed_at");`,
		);
		this.addSql(
			`alter table "monthly_reports" add constraint "monthly_reports_user_id_month_unique" unique ("user_id", "month");`,
		);

		this.addSql(
			`create index "incomes_user_id_created_at_index" on "incomes" ("user_id", "created_at");`,
		);
		this.addSql(
			`create index "incomes_user_id_month_index" on "incomes" ("user_id", "month");`,
		);

		this.addSql(
			`create index "categories_user_id_display_order_index" on "categories" ("user_id", "display_order");`,
		);
		this.addSql(
			`create index "categories_user_id_deleted_at_index" on "categories" ("user_id", "deleted_at");`,
		);

		this.addSql(
			`create index "transactions_user_id_type_date_index" on "transactions" ("user_id", "type", "date");`,
		);
		this.addSql(
			`create index "transactions_category_id_date_index" on "transactions" ("category_id", "date");`,
		);
		this.addSql(
			`create index "transactions_user_id_created_at_index" on "transactions" ("user_id", "created_at");`,
		);
		this.addSql(
			`create index "transactions_user_id_date_index" on "transactions" ("user_id", "date");`,
		);

		this.addSql(
			`create index "monthly_budgets_user_id_month_index" on "monthly_budgets" ("user_id", "month");`,
		);
		this.addSql(
			`alter table "monthly_budgets" add constraint "monthly_budgets_category_id_month_unique" unique ("category_id", "month");`,
		);
	}

	override async down(): Promise<void> {
		this.addSql(
			`drop index "sms_suggestions_user_id_sender_created_at_index";`,
		);
		this.addSql(
			`drop index "sms_suggestions_user_id_status_created_at_index";`,
		);

		this.addSql(`drop index "savings_goals_user_id_deadline_index";`);
		this.addSql(`drop index "savings_goals_user_id_status_deleted_at_index";`);

		this.addSql(`drop index "savings_contributions_user_id_date_index";`);
		this.addSql(
			`drop index "savings_contributions_savings_goal_id_date_index";`,
		);

		this.addSql(`drop index "receipts_status_index";`);
		this.addSql(`drop index "receipts_user_id_created_at_index";`);

		this.addSql(`drop index "monthly_reports_user_id_viewed_at_index";`);
		this.addSql(
			`alter table "monthly_reports" drop constraint "monthly_reports_user_id_month_unique";`,
		);

		this.addSql(`drop index "incomes_user_id_created_at_index";`);
		this.addSql(`drop index "incomes_user_id_month_index";`);

		this.addSql(`drop index "categories_user_id_display_order_index";`);
		this.addSql(`drop index "categories_user_id_deleted_at_index";`);

		this.addSql(`drop index "transactions_user_id_type_date_index";`);
		this.addSql(`drop index "transactions_category_id_date_index";`);
		this.addSql(`drop index "transactions_user_id_created_at_index";`);
		this.addSql(`drop index "transactions_user_id_date_index";`);

		this.addSql(`drop index "monthly_budgets_user_id_month_index";`);
		this.addSql(
			`alter table "monthly_budgets" drop constraint "monthly_budgets_category_id_month_unique";`,
		);
	}
}
