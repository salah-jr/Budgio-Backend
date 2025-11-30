import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AuditService } from './audit.service';
import { AuditLog } from '../entities/audit-log.entity';

@Injectable()
export class AuditListener {
  constructor(private readonly auditService: AuditService) {}

  @OnEvent('audit.log')
  async handleAuditLog(payload: Partial<AuditLog>) {
    await this.auditService.createLog(payload);
  }
}
