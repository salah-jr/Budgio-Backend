import { Injectable } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { AuditLog } from '../entities/audit-log.entity';

@Injectable()
export class AuditService {
  constructor(private readonly em: EntityManager) {}

  async createLog(data: Partial<AuditLog>): Promise<void> {
    const log = new AuditLog(data);
    await this.em.persistAndFlush(log);
  }
}
