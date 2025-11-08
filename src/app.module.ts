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
import Joi from "joi";

@Module({
	imports: [
		ConfigModule.forRoot({
			validationSchema: Joi.object({
				DB_NAME: Joi.string().required(),
				DB_USERNAME: Joi.string().required(),
				DB_PASSWORD: Joi.string().required(),
				DB_HOST: Joi.string().required(),
				DB_PORT: Joi.number().default(5432),
			}),
		}),
		MikroOrmModule.forRoot(),
		ScheduleModule.forRoot(),
		ThrottlerModule.forRoot(),
		AuthModule,
		UsersModule,
		HealthModule,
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
