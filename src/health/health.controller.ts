import { Controller, Get } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  MikroOrmHealthIndicator,
} from '@nestjs/terminus';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Public } from '../auth/auth.guard';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private mikroOrm: MikroOrmHealthIndicator,
  ) {}

  @Get()
  @Public()
  @HealthCheck()
  @ApiOperation({
    summary: 'Check application health and database connectivity',
  })
  @ApiResponse({
    status: 200,
    description: 'Health check passed, all services operational',
  })
  @ApiResponse({
    status: 503,
    description: 'Service unavailable, health check failed',
  })
  check() {
    return this.health.check([async () => this.mikroOrm.pingCheck('mikroOrm')]);
  }
}
