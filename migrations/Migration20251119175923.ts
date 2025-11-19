import { Migration } from "@mikro-orm/migrations";

export class Migration20251119175923 extends Migration {
	override async up(): Promise<void> {
		this.addSql(
			`alter table "monthly_budgets" add column "current_spending" numeric(10,2) not null default 0;`,
		);
	}
}
