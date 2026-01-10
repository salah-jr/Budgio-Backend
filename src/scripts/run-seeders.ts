import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { MikroORM } from '@mikro-orm/core';

import { DatabaseSeeder } from '../seeders/DatabaseSeeder';

async function runSeeders() {
  try {
    console.log('Bootstrapping NestJS application...');
    const app = await NestFactory.createApplicationContext(AppModule);

    console.log('Getting MikroORM instance...');
    const orm = app.get(MikroORM);

    console.log('Running seeders...');
    const seeder = orm.getSeeder();
    await seeder.seed(DatabaseSeeder);

    console.log('Seeding completed successfully!');

    await app.close();
    process.exit(0);
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  }
}

runSeeders();
