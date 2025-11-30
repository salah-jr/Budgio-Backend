import { Module } from '@nestjs/common';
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

import Joi from 'joi';
import config from '../mikro-orm.config';

@Module({
  imports: [
    ConfigModule.forRoot({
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
      }),
    }),
    MikroOrmModule.forRoot(config),
    ScheduleModule.forRoot(),
    LoggerModule.forRoot({
      pinoHttp: {
        transport:
          process.env.NODE_ENV !== 'production'
            ? { target: 'pino-pretty' }
            : undefined,
      },
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [
          {
            ttl: 60000,
            limit: process.env.NODE_ENV === 'production' ? 10 : 10000,
          },
        ],
        storage: new ThrottlerStorageRedisService(
          `redis://${config.get('REDIS_HOST')}:${config.get('REDIS_PORT')}`,
        ),
      }),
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
    NotificationsModule,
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
