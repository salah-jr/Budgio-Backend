import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { EntityManager } from '@mikro-orm/core';
import { AuditLog } from '../src/entities/audit-log.entity';

describe('AuditController (e2e)', () => {
  let app: INestApplication;
  let em: EntityManager;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    em = app.get(EntityManager).fork();
  });

  afterEach(async () => {
    await app.close();
  });

  it('should create an audit log entry for a request', async () => {
    await request(app.getHttpServer()).get('/health').expect(200);

    await new Promise((resolve) => setTimeout(resolve, 1000));

    const logs = await em.find(
      AuditLog,
      {},
      { orderBy: { createdAt: 'DESC' }, limit: 1 },
    );
    expect(logs.length).toBeGreaterThan(0);
    const log = logs[0];
    expect(log.path).toBe('/health');
    expect(log.method).toBe('GET');
    expect(log.statusCode).toBe(200);
  });
});
