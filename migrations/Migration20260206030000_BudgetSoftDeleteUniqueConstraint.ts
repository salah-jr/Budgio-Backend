import { Migration } from '@mikro-orm/migrations';

export class Migration20260206030000_BudgetSoftDeleteUniqueConstraint extends Migration {
    async up(): Promise<void> {
        this.addSql(
            'ALTER TABLE "monthly_budgets" DROP CONSTRAINT IF EXISTS "monthly_budgets_category_id_month_unique";',
        );
        this.addSql(
            'CREATE UNIQUE INDEX IF NOT EXISTS "monthly_budgets_category_month_active_unique" ON "monthly_budgets" ("category_id", "month") WHERE "deleted_at" IS NULL;',
        );
    }

    async down(): Promise<void> {
        this.addSql(
            'DROP INDEX IF EXISTS "monthly_budgets_category_month_active_unique";',
        );
        this.addSql(
            'ALTER TABLE "monthly_budgets" ADD CONSTRAINT "monthly_budgets_category_id_month_unique" UNIQUE ("category_id", "month");',
        );
    }
}
