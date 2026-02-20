import { Migration } from '@mikro-orm/migrations';

export class Migration20260220000000_SavingsContributionsToTransactions extends Migration {
  async up(): Promise<void> {
    // Add savings_goal_id to transactions
    this.addSql(
      `ALTER TABLE "transactions" ADD COLUMN "savings_goal_id" UUID NULL REFERENCES "savings_goals"("id") ON DELETE SET NULL;`,
    );

    this.addSql(
      `CREATE INDEX "transactions_savings_goal_id_index" ON "transactions" ("savings_goal_id");`,
    );

    // Drop savings_contributions table
    this.addSql(`DROP TABLE IF EXISTS "savings_contributions" CASCADE;`);
  }

  async down(): Promise<void> {
    // Recreate savings_contributions table
    this.addSql(`
      CREATE TABLE "savings_contributions" (
        "id" UUID NOT NULL DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "user_id" UUID NOT NULL REFERENCES "users"("id"),
        "savings_goal_id" UUID NOT NULL REFERENCES "savings_goals"("id"),
        "amount" NUMERIC(10,2) NOT NULL,
        "type" VARCHAR(255) NOT NULL,
        "date" DATE NOT NULL,
        "notes" TEXT NULL,
        "deleted_at" TIMESTAMPTZ NULL,
        CONSTRAINT "savings_contributions_pkey" PRIMARY KEY ("id")
      );
    `);

    this.addSql(
      `CREATE INDEX "savings_contributions_savings_goal_id_date_index" ON "savings_contributions" ("savings_goal_id", "date");`,
    );
    this.addSql(
      `CREATE INDEX "savings_contributions_user_id_date_index" ON "savings_contributions" ("user_id", "date");`,
    );

    // Remove savings_goal_id from transactions
    this.addSql(
      `DROP INDEX IF EXISTS "transactions_savings_goal_id_index";`,
    );
    this.addSql(
      `ALTER TABLE "transactions" DROP COLUMN IF EXISTS "savings_goal_id";`,
    );
  }
}
