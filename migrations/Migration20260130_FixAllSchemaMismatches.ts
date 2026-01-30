import { Migration } from '@mikro-orm/migrations';

/**
 * This migration adds all potentially missing columns identified in the schema analysis.
 * It uses IF NOT EXISTS to safely add columns even if some already exist.
 */
export class Migration20260130_FixAllSchemaMismatches extends Migration {

  override async up(): Promise<void> {
    // Fix monthly_budgets table
    this.addSql(`
      DO $$
      BEGIN
        -- Add last_notified_threshold if it doesn't exist
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'monthly_budgets' AND column_name = 'last_notified_threshold'
        ) THEN
          ALTER TABLE "monthly_budgets" ADD COLUMN "last_notified_threshold" int NOT NULL DEFAULT 0;
        END IF;

        -- Verify current_spending exists (should exist, but check anyway)
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'monthly_budgets' AND column_name = 'current_spending'
        ) THEN
          ALTER TABLE "monthly_budgets" ADD COLUMN "current_spending" numeric(10,2) NOT NULL DEFAULT 0;
        END IF;
      END $$;
    `);

    // Fix monthly_reports table
    this.addSql(`
      DO $$
      BEGIN
        -- Add exceeded_amount if it doesn't exist
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'monthly_reports' AND column_name = 'exceeded_amount'
        ) THEN
          ALTER TABLE "monthly_reports" ADD COLUMN "exceeded_amount" numeric(10,2) NOT NULL DEFAULT 0;
        END IF;

        -- Verify unallocated_cash exists (should exist as it's in constructor)
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'monthly_reports' AND column_name = 'unallocated_cash'
        ) THEN
          ALTER TABLE "monthly_reports" ADD COLUMN "unallocated_cash" numeric(10,2) NOT NULL DEFAULT 0;
        END IF;
      END $$;
    `);

    // Fix savings_goals table
    this.addSql(`
      DO $$
      BEGIN
        -- Add current_amount if it doesn't exist
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'savings_goals' AND column_name = 'current_amount'
        ) THEN
          ALTER TABLE "savings_goals" ADD COLUMN "current_amount" numeric(10,2) NOT NULL DEFAULT 0;
        END IF;

        -- Add is_general_box if it doesn't exist
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'savings_goals' AND column_name = 'is_general_box'
        ) THEN
          ALTER TABLE "savings_goals" ADD COLUMN "is_general_box" boolean NOT NULL DEFAULT false;
        END IF;
      END $$;
    `);

    // Fix categories table
    this.addSql(`
      DO $$
      BEGIN
        -- Add is_default if it doesn't exist
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'categories' AND column_name = 'is_default'
        ) THEN
          ALTER TABLE "categories" ADD COLUMN "is_default" boolean NOT NULL DEFAULT false;
        END IF;
      END $$;
    `);
  }

  override async down(): Promise<void> {
    // Only drop columns that were added by this migration
    // Note: This is a simplified down migration - in production you might want more careful rollback
    this.addSql(`
      DO $$
      BEGIN
        -- Remove columns if they exist (idempotent)
        ALTER TABLE "monthly_budgets" DROP COLUMN IF EXISTS "last_notified_threshold";
        ALTER TABLE "monthly_reports" DROP COLUMN IF EXISTS "exceeded_amount";
        ALTER TABLE "savings_goals" DROP COLUMN IF EXISTS "current_amount";
        ALTER TABLE "savings_goals" DROP COLUMN IF EXISTS "is_general_box";
        ALTER TABLE "categories" DROP COLUMN IF EXISTS "is_default";
      END $$;
    `);
  }

}
