import * as dotenv from 'dotenv';
import * as path from 'path';

const isTestEnv = process.env.NODE_ENV === 'test' ||
  process.env.DB_PORT === '5435' ||
  process.env.MINIO_PORT === '9002';

if (isTestEnv) {
  dotenv.config({ path: path.resolve(process.cwd(), '.env.test'), override: true });
} else {
  dotenv.config({ override: true });
}

import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';

function parseRevenueCatProductIds(raw: string | undefined): string[] {
  if (!raw || raw.trim().length === 0) {
    return ['maal_monthly'];
  }

  return [...new Set(raw
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean))];
}

async function runRevenueCatPlanSync() {
  try {
    console.log('Bootstrapping NestJS application...');
    const app = await NestFactory.createApplicationContext(AppModule);

    const subscriptionsService = app.get(SubscriptionsService);
    const productIds = parseRevenueCatProductIds(
      process.env.REVENUECAT_PRODUCT_IDS,
    );

    console.log('Syncing RevenueCat plan IDs:', productIds);
    const result = await subscriptionsService.syncConfiguredRevenueCatPlans(
      productIds,
    );

    console.log('RevenueCat plan sync completed:', result);

    await app.close();
    process.exit(0);
  } catch (error) {
    console.error('RevenueCat plan sync failed:', error);
    process.exit(1);
  }
}

void runRevenueCatPlanSync();
