import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard';
import { GetUser } from '../auth/get-user.decorator';
import { User } from '../entities/user.entity';
import { SyncService } from './sync.service';
import { SyncPullDto } from './dto/sync-pull.dto';
import { SyncPushDto } from './dto/sync-push.dto';
import { SyncPullResponse, SyncPushResult } from './sync.types';

@ApiTags('sync')
@Controller('sync')
@UseGuards(AuthGuard)
@ApiBearerAuth()
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Get('pull')
  @ApiOperation({ summary: 'Pull server changes since lastPulledAt timestamp' })
  async pull(
    @Query() query: SyncPullDto,
    @GetUser() user: User,
  ): Promise<SyncPullResponse> {
    const lastPulledAt = query.lastPulledAt
      ? new Date(query.lastPulledAt)
      : null;
    return this.syncService.pullChanges(user, lastPulledAt);
  }

  @Post('push')
  @ApiOperation({
    summary: 'Push local changes to server with conflict resolution',
  })
  async push(
    @Body() body: SyncPushDto,
    @GetUser() user: User,
  ): Promise<{ results: SyncPushResult[] }> {
    return this.syncService.pushChanges(user, body);
  }

  @Get('bootstrap')
  @ApiOperation({ summary: 'Initial sync - get last 2 years of data' })
  async bootstrap(
    @Query('startDate') startDate: string,
    @GetUser() user: User,
  ) {
    const start = startDate ? new Date(startDate) : this.getTwoYearsAgo();
    return this.syncService.pullChanges(user, start);
  }

  private getTwoYearsAgo(): Date {
    const date = new Date();
    date.setFullYear(date.getFullYear() - 2);
    return date;
  }
}
