import * as dotenv from 'dotenv';
import * as path from 'path';

const isTestEnv =
  process.env.NODE_ENV === 'test' ||
  process.env.DB_PORT === '5435' ||
  process.env.MINIO_PORT === '9002';

if (isTestEnv) {
  dotenv.config({ path: path.resolve(process.cwd(), '.env.test'), override: true });
} else {
  dotenv.config({ override: true });
}

import { MikroORM } from '@mikro-orm/core';
import { NestFactory } from '@nestjs/core';

import { AppModule } from '../app.module';
import { DatabaseSeeder } from '../seeders/DatabaseSeeder';

async function resetDatabaseAndSeed() {
  try {
    console.log('Bootstrapping NestJS application...');
    const app = await NestFactory.createApplicationContext(AppModule);

    console.log('Getting MikroORM instance...');
    const orm = app.get(MikroORM);

    console.log('Reverting migrations to baseline...');
    const migrator = orm.getMigrator();
    await migrator.down({ to: 0 });

    console.log('Running migrations...');
    await migrator.up();

    console.log('Running seeders...');
    const seeder = orm.getSeeder();
    await seeder.seed(DatabaseSeeder);

    console.log('Database reset and seeding completed successfully!');

    await app.close();
    process.exit(0);
  } catch (error) {
    console.error('Database reset failed:', error);
    process.exit(1);
  }
}

resetDatabaseAndSeed();
