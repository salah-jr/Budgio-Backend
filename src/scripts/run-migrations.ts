import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { MikroORM } from '@mikro-orm/core';

async function runMigrations() {
  try {
    console.log('Bootstrapping NestJS application...');
    const app = await NestFactory.createApplicationContext(AppModule);

    console.log('Getting MikroORM instance...');
    const orm = app.get(MikroORM);

    console.log('Running migrations...');
    const migrator = orm.getMigrator();
    await migrator.up();

    console.log('Migrations completed successfully!');

    await app.close();
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

runMigrations();
