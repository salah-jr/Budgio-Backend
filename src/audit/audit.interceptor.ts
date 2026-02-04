import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Request, Response } from 'express';
import { User } from '../entities/user.entity';

interface AuthenticatedRequest extends Request {
  user?: User;
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly eventEmitter: EventEmitter2) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const { method, url, ip } = request;
    const body = request.body as unknown;
    const user = request.user;
    const startTime = Date.now();

    return next.handle().pipe(
      tap(() => {
        const response = context.switchToHttp().getResponse<Response>();
        const statusCode = response.statusCode;
        const duration = Date.now() - startTime;

        this.eventEmitter.emit('audit.log', {
          userId: user?.id,
          method,
          path: url,
          statusCode,
          duration,
          ip,
          userAgent: request.get('user-agent'),
          body: method !== 'GET' ? body : undefined,
        });
      }),
    );
  }
}
