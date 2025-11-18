import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller";
import { TerminusModule } from "@nestjs/terminus";
import config from "mikro-orm.config";
@Module({
	imports: [
		MikroOrmModule.forRoot(config),
		TerminusModule,
	],
	controllers: [HealthController],
})
export class HealthModule {}
