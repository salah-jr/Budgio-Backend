import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller";
import { TerminusModule } from "@nestjs/terminus";
import { PostgreSqlDriver } from "@mikro-orm/postgresql";

@Module({
	imports: [
		MikroOrmModule.forRoot({
			driver: PostgreSqlDriver,
			dbName: process.env.DB_NAME || "budgio",
			user: process.env.DB_USERNAME || "postgres",
			password: process.env.DB_PASSWORD || "yourpassword",
			host: process.env.DB_HOST || "localhost",
			port: Number(process.env.DB_PORT) || 5432,
			discovery: { warnWhenNoEntities: false }, // disable validation entities
			strict: true,
		}),
		TerminusModule,
	],
	controllers: [HealthController],
})
export class HealthModule {}
