import { Seeder } from '@mikro-orm/seeder';
import { EntityManager } from '@mikro-orm/postgresql';
import { Plan } from '../entities/plan.entity';

export class PlanSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    // Check if plans already exist
    const existingPlans = await em.find(Plan, {});
    if (existingPlans.length > 0) {
      console.log('ℹ️ Plans already seeded. Skipping...');
      return;
    }

    const plans = [
      new Plan('Free', 0, 5, 5, 30),
      new Plan('Pro', 29.99, 100, 100, 30),
      new Plan('Premium', 99.99, 1000, 1000, 30),
    ];

    plans.forEach((plan) => em.persist(plan));

    await em.flush();

    console.log('✅ Subscription plans seeded successfully!');
    console.log('📋 Plans:');
    console.log('  - Free: 0 EGP, 5 OCR/Voice, 30 days');
    console.log('  - Pro: 29.99 EGP, 100 OCR/Voice, 30 days');
    console.log('  - Premium: 99.99 EGP, 1000 OCR/Voice, 30 days');
  }
}
