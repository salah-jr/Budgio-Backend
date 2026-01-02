import { Seeder } from '@mikro-orm/seeder';
import { EntityManager } from '@mikro-orm/postgresql';
import { Plan } from '../entities/plan.entity';

export class PlanSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    const existingPlans = await em.find(Plan, {});
    if (existingPlans.length > 0) {
      console.log('ℹ️ Plans already seeded. Skipping...');
      return;
    }

    const plans = [
      new Plan('Free', 0, 5, 5, 30),
      new Plan('Pro Monthly', 49.99, 100, 100, 30),
      new Plan('Pro Yearly', 499.99, 1200, 1200, 365),
      new Plan('Premium Monthly', 149.99, 1000, 1000, 30),
      new Plan('Premium Yearly', 1499.99, 12000, 12000, 365),
      new Plan('Family Plan', 199.99, 5000, 5000, 30),
    ];

    plans.forEach((plan) => em.persist(plan));

    await em.flush();

    console.log('✅ Subscription plans seeded successfully!');
    console.log('📋 Plans seeded: Free, Pro (M/Y), Premium (M/Y), Family');
  }
}
