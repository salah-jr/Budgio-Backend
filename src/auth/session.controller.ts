import {
  Controller,
  Get,
  Delete,
  Param,
  Request as NestRequest,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { SessionService } from './session.service';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { User } from '../entities/user.entity';

interface AuthenticatedRequest extends Request {
  user: User;
}

@ApiTags('Sessions')
@ApiBearerAuth()
@Controller('sessions')
export class SessionController {
  constructor(private readonly sessionService: SessionService) {}

  @Get()
  @ApiOperation({ summary: 'Get all active sessions for current user' })
  @ApiResponse({ status: 200, description: 'Returns list of active sessions' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getSessions(@NestRequest() req: AuthenticatedRequest) {
    const userId = req.user.id;
    return this.sessionService.getUserSessions(userId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke a specific session' })
  @ApiResponse({ status: 204, description: 'Session revoked successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Session not found' })
  async revokeSession(
    @Param('id') sessionId: string,
    @NestRequest() req: AuthenticatedRequest,
  ) {
    const userId = req.user.id;
    await this.sessionService.revokeSession(sessionId, userId);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke all sessions except current one' })
  @ApiResponse({
    status: 204,
    description: 'All other sessions revoked successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async revokeAllSessions(@NestRequest() req: AuthenticatedRequest) {
    const userId = req.user.id;
    const authHeader = req.headers.authorization;
    const currentToken = authHeader?.replace('Bearer ', '');
    await this.sessionService.revokeAllSessions(userId, currentToken);
  }
}
