import { Module, Logger } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import { LoggerModule } from 'nestjs-pino';
import { HealthModule } from './health/health.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TransactionsModule } from './transactions/transactions.module';
import { CurrenciesModule } from './currencies/currencies.module';
import { AiAdvisorModule } from './ai-advisor/ai-advisor.module';
import { CategoriesModule } from './categories/categories.module';
import { IncomeModule } from './income/income.module';
import { SavingsModule } from './savings/savings.module';
import { BudgetsModule } from './budgets/budgets.module';
import { ReportsModule } from './reports/reports.module';
import { ReceiptsModule } from './receipts/receipts.module';
import { VoiceModule } from './voice/voice.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { ExportsModule } from './exports/exports.module';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { AuditModule } from './audit/audit.module';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditInterceptor } from './audit/audit.interceptor';
import { MailModule } from './mail/mail.module';
import { SessionModule } from './auth/session.module';
import { StorageModule } from './storage/storage.module';
import { NotificationsModule } from './notifications/notifications.module';
import { SyncModule } from './sync/sync.module';
import { WebhooksModule } from './webhooks/webhooks.module';
import { BullModule } from '@nestjs/bullmq';

import Joi from 'joi';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { SqlHighlighter } from '@mikro-orm/sql-highlighter';
import { TsMorphMetadataProvider } from '@mikro-orm/reflection';

const logger = new Logger('MikroORM');

const isTest =
  process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined;

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        DB_NAME: Joi.string().required(),
        DB_USERNAME: Joi.string().required(),
        DB_PASSWORD: Joi.string().required(),
        DB_HOST: Joi.string().required(),
        DB_PORT: Joi.number().default(5432),
        JWT_SECRET: Joi.string().required(),
        FRONTEND_URL: Joi.string().default('http://localhost:3000'),
        GOOGLE_CLIENT_ID: Joi.string().optional(),
        GOOGLE_CLIENT_SECRET: Joi.string().optional(),
        GOOGLE_CALLBACK_URL: Joi.string().optional(),
        APPLE_CLIENT_ID: Joi.string().optional(),
        APPLE_TEAM_ID: Joi.string().optional(),
        APPLE_KEY_ID: Joi.string().optional(),
        APPLE_PRIVATE_KEY: Joi.string().optional(),
        APPLE_CALLBACK_URL: Joi.string().optional(),
        GEMINI_API_KEY: Joi.string().required(),
        REDIS_HOST: Joi.string().default('redis'),
        REDIS_PORT: Joi.number().default(6379),
        MAIL_HOST: Joi.string().required(),
        MAIL_PORT: Joi.number().required(),
        MAIL_USER: Joi.string().optional().allow(''),
        MAIL_PASSWORD: Joi.string().optional().allow(''),
        MAIL_FROM: Joi.string().required(),
        MINIO_ROOT_USER: Joi.string().required(),
        MINIO_ROOT_PASSWORD: Joi.string().required(),
        MINIO_ENDPOINT: Joi.string().required(),
        MINIO_PORT: Joi.number().required(),
        MINIO_BUCKET_NAME: Joi.string().required(),
        MINIO_USE_SSL: Joi.string().valid('true', 'false').default('false'),
        REVENUECAT_WEBHOOK_SECRET: Joi.string().when('NODE_ENV', {
          is: 'production',
          then: Joi.required(),
          otherwise: Joi.optional(),
        }),
        REVENUECAT_SECRET_KEY: Joi.string().when('NODE_ENV', {
          is: 'production',
          then: Joi.required(),
          otherwise: Joi.optional(),
        }),
      }),
    }),
    MikroOrmModule.forRootAsync({
      driver: PostgreSqlDriver,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        entities: ['dist/**/*.entity.js'],
        entitiesTs: ['src/**/*.entity.ts'],
        dbName: configService.get<string>('DB_NAME'),
        driver: PostgreSqlDriver,
        ensureDatabase: false,
        port: configService.get<number>('DB_PORT'),
        highlighter: new SqlHighlighter(),
        debug: !isTest,
        logger: logger.log.bind(logger),
        host: configService.get<string>('DB_HOST'),
        user: configService.get<string>('DB_USERNAME'),
        password: configService.get<string>('DB_PASSWORD'),
        metadataProvider: TsMorphMetadataProvider,
        allowGlobalContext: true,
        migrations: {
          tableName: 'mikro_orm_migrations',
          path: './migrations',
          pattern: /^[\w-]+\d+\.ts$/,
          transactional: true,
          disableForeignKeys: true,
          allOrNothing: true,
          dropTables: true,
          safe: true,
          emit: 'ts',
        },
        seeder: {
          path: './src/seeders',
          pathTs: './src/seeders',
          defaultSeeder: 'DatabaseSeeder',
          glob: '!(*.d).{js,ts}',
          emit: 'ts',
        },
      }),
    }),
    ...(isTest ? [] : [ScheduleModule.forRoot()]),
    LoggerModule.forRoot({
      pinoHttp: {
        level: isTest ? 'silent' : process.env.LOG_LEVEL || 'info',
        transport:
          !isTest && process.env.NODE_ENV !== 'production'
            ? { target: 'pino-pretty' }
            : undefined,
      },
    }),
    ...(isTest
      ? []
      : [
          BullModule.forRootAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (config: ConfigService) => ({
              connection: {
                host: config.get('REDIS_HOST'),
                port: config.get('REDIS_PORT'),
              },
            }),
          }),
        ]),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const base = {
          throttlers: [
            {
              ttl: 60000,
              limit: process.env.NODE_ENV === 'production' ? 10 : 10000,
            },
          ],
        };

        if (process.env.NODE_ENV !== 'production') {
          return base;
        }

        return {
          ...base,
          storage: new ThrottlerStorageRedisService(
            `redis://${config.get('REDIS_HOST')}:${config.get('REDIS_PORT')}`,
          ),
        };
      },
    }),
    AuthModule,
    UsersModule,
    HealthModule,
    TransactionsModule,
    CurrenciesModule,
    AiAdvisorModule,
    CategoriesModule,
    IncomeModule,
    SavingsModule,
    BudgetsModule,
    ReportsModule,
    ReceiptsModule,
    VoiceModule,
    SubscriptionsModule,
    ExportsModule,
    EventEmitterModule.forRoot(),
    AuditModule,
    MailModule,
    SessionModule,
    StorageModule,
    ...(isTest ? [] : [NotificationsModule]),
    SyncModule,
    WebhooksModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: 'APP_GUARD',
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditInterceptor,
    },
  ],
})
export class AppModule {}
