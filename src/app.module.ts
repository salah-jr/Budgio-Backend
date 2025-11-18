import { Module } from "@nestjs/common";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { AuthModule } from "./auth/auth.module";
import { UsersModule } from "./users/users.module";
import { ScheduleModule } from "@nestjs/schedule";
import { ThrottlerModule, ThrottlerGuard } from "@nestjs/throttler";
import { HealthModule } from "./health/health.module";
import { ConfigModule } from "@nestjs/config";
import { TransactionsModule } from "./transactions/transactions.module";
import { AiModule } from "./ai/ai.module";
import { CurrenciesModule } from './currencies/currencies.module';
import { AiAdvisorModule } from './ai-advisor/ai-advisor.module';
import Joi from "joi";
import config from "../mikro-orm.config";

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
				FRONTEND_URL: Joi.string().default("http://localhost:3000"),
				GOOGLE_CLIENT_ID: Joi.string().optional(),
				GOOGLE_CLIENT_SECRET: Joi.string().optional(),
				GOOGLE_CALLBACK_URL: Joi.string().optional(),
				APPLE_CLIENT_ID: Joi.string().optional(),
				APPLE_TEAM_ID: Joi.string().optional(),
				APPLE_KEY_ID: Joi.string().optional(),
				APPLE_PRIVATE_KEY: Joi.string().optional(),
				APPLE_CALLBACK_URL: Joi.string().optional(),
				GEMINI_API_KEY: Joi.string().required(),
			}),
		}),
		MikroOrmModule.forRoot(config),
		ScheduleModule.forRoot(),
		ThrottlerModule.forRoot(),
		AuthModule,
		UsersModule,
		HealthModule,
		TransactionsModule,
		AiModule,
		CurrenciesModule,
		AiAdvisorModule,
	],
	controllers: [AppController],
	providers: [
		AppService,
		{
			provide: "APP_GUARD",
			useClass: ThrottlerGuard,
		},
	],
})
export class AppModule {}
