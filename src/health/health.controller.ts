import { Controller, Get } from "@nestjs/common";
import {
	HealthCheck,
	HealthCheckService,
	MikroOrmHealthIndicator,
} from "@nestjs/terminus";
import { Public } from "../auth/auth.guard";

@Controller("health")
export class HealthController {
	constructor(
		private health: HealthCheckService,
		private mikroOrm: MikroOrmHealthIndicator,
	) {}

	@Get()
	@Public()
	@HealthCheck()
	check() {
		return this.health.check([async () => this.mikroOrm.pingCheck("mikroOrm")]);
	}
}
