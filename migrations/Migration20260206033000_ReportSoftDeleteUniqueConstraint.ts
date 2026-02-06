import { Migration } from '@mikro-orm/migrations';

export class Migration20260206033000_ReportSoftDeleteUniqueConstraint extends Migration {
    override async up(): Promise<void> {
        this.addSql(
            `ALTER TABLE "monthly_reports" DROP CONSTRAINT IF EXISTS "monthly_reports_user_id_month_unique";`,
        );

        this.addSql(
            `CREATE UNIQUE INDEX IF NOT EXISTS "monthly_reports_user_month_active_unique" ON "monthly_reports" ("user_id", "month") WHERE "deleted_at" IS NULL;`,
        );
    }

    override async down(): Promise<void> {
        this.addSql(
            `DROP INDEX IF EXISTS "monthly_reports_user_month_active_unique";`,
        );

        this.addSql(
            `ALTER TABLE "monthly_reports" ADD CONSTRAINT "monthly_reports_user_id_month_unique" UNIQUE ("user_id", "month");`,
        );
    }
}
