import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { EntityManager } from '@mikro-orm/core';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { AppModule } from '../src/app.module';
import { MailService } from '../src/mail/mail.service';
import { Category } from '../src/entities/category.entity';
import { User } from '../src/entities/user.entity';
import {
  Transaction,
  TransactionSource,
  TransactionType,
} from '../src/entities/transaction.entity';
import { MonthlyBudget } from '../src/entities/monthly-budget.entity';
import { SavingsGoal } from '../src/entities/savings-goal.entity';
import { Income } from '../src/entities/income.entity';
import { PayloadTooLargeFilter } from './utils/payload-too-large.filter';
import { HttpAdapterHost } from '@nestjs/core';

const makeUserPayload = (suffix: string) => ({
  name: `Test User ${suffix}`,
  email: `test.user.${suffix}@example.com`,
  password: 'Password123',
});

describe('SyncController (e2e)', () => {
  let app: INestApplication;
  let em: EntityManager;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MailService)
      .useValue({
        sendUserConfirmation: jest.fn(),
        sendPasswordResetEmail: jest.fn(),
      })
      .compile();

    app = moduleFixture.createNestApplication();

    app.setGlobalPrefix('api');
    app.useGlobalFilters(new PayloadTooLargeFilter(app.get(HttpAdapterHost)));
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );

    await app.init();
    em = app.get(EntityManager).fork();
  });

  afterEach(async () => {
    await app.close();
  });

  const registerAndGetToken = async () => {
    const suffix = Date.now().toString();
    const payload = makeUserPayload(suffix);

    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send(payload)
      .expect(201);

    const user = await em.findOneOrFail(User, { email: payload.email });
    return { token: res.body.access_token, user };
  };

  it('rejects unauthenticated sync push', async () => {
    await request(app.getHttpServer())
      .post('/api/sync/push')
      .send({ categories: [] })
      .expect(401);
  });

  it('creates, updates, conflicts, and deletes a category via push', async () => {
    const { token } = await registerAndGetToken();

    const createRes = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Food',
            icon: 'food',
            color: '#FF0000',
            displayOrder: 0,
            isDefault: false,
          },
        ],
      })
      .expect(201);

    expect(createRes.body.results[0].status).toBe('created');
    const serverId = createRes.body.results[0].serverId;

    const updateRes = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat_2',
            serverId,
            updatedAt: '2099-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Food Updated',
            icon: 'food',
            color: '#00FF00',
            displayOrder: 1,
            isDefault: true,
          },
        ],
      })
      .expect(201);

    expect(updateRes.body.results[0].status).toBe('updated');

    const conflictRes = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat_3',
            serverId,
            updatedAt: '2000-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Food Old',
            icon: 'food',
            color: '#000000',
            displayOrder: 2,
            isDefault: false,
          },
        ],
      })
      .expect(201);

    expect(conflictRes.body.results[0].status).toBe('conflict_server_wins');

    const deleteRes = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat_4',
            serverId,
            updatedAt: '2099-01-03T00:00:00.000Z',
            isDeleted: true,
          },
        ],
      })
      .expect(201);

    expect(deleteRes.body.results[0].status).toBe('deleted');

    const deleted = await em.findOne(Category, { id: serverId });
    expect(deleted?.deletedAt).toBeTruthy();
  });

  it('returns error for invalid updatedAt', async () => {
    const { token } = await registerAndGetToken();

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: null,
            updatedAt: 'not-a-date',
            isDeleted: false,
            name: 'Food',
            icon: 'food',
            color: '#FF0000',
            displayOrder: 0,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('error');
  });

  it('returns error when updatedAt is missing', async () => {
    const { token } = await registerAndGetToken();

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: null,
            isDeleted: false,
            name: 'Food',
            icon: 'food',
            color: '#FF0000',
            displayOrder: 0,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('error');
  });

  it('filters pull results by lastPulledAt', async () => {
    const { token, user } = await registerAndGetToken();

    const cat1 = new Category(user, 'Cat 1', 'c1', '#111111', 0);
    const cat2 = new Category(user, 'Cat 2', 'c2', '#222222', 0);
    await em.persistAndFlush([cat1, cat2]);

    await em.nativeUpdate(
      Category,
      { id: cat1.id },
      {
        updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      },
    );
    await em.nativeUpdate(
      Category,
      { id: cat2.id },
      {
        updatedAt: new Date('2024-01-03T00:00:00.000Z'),
      },
    );

    const res = await request(app.getHttpServer())
      .get('/api/sync/pull')
      .set('Authorization', `Bearer ${token}`)
      .query({ lastPulledAt: '2024-01-02T00:00:00.000Z' })
      .expect(200);

    const ids = (res.body.categories || []).map((c: any) => c.id);
    expect(ids).toContain(cat2.id);
    expect(ids).not.toContain(cat1.id);
  });

  it('rejects invalid lastPulledAt', async () => {
    const { token } = await registerAndGetToken();

    await request(app.getHttpServer())
      .get('/api/sync/pull')
      .set('Authorization', `Bearer ${token}`)
      .query({ lastPulledAt: 'invalid-date' })
      .expect(400);
  });

  it('returns error for budget with missing category', async () => {
    const { token } = await registerAndGetToken();

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        budgets: [
          {
            id: 'temp_budget',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            allocatedAmount: 100,
            currentSpending: 0,
            month: '2024-01-01T00:00:00.000Z',
            categoryId: '00000000-0000-0000-0000-000000000001',
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('error');
    expect(res.body.results[0].error).toBe('Category not found');
  });

  it('accepts month values at the end of the month', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Month', 'm', '#123456', 0);
    await em.persistAndFlush(category);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        budgets: [
          {
            id: 'temp_budget_eom',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            allocatedAmount: 200,
            currentSpending: 0,
            month: '2024-01-31T23:59:59.000Z',
            categoryId: category.id,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('created');
    const stored = await em.findOneOrFail(MonthlyBudget, {
      id: res.body.results[0].serverId,
    });
    expect(stored.month.getUTCDate()).toBe(31);
  });

  it('creates with serverId when record is not found', async () => {
    const { token } = await registerAndGetToken();
    const serverId = randomUUID();

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Food',
            icon: 'food',
            color: '#FF0000',
            displayOrder: 0,
            isDefault: false,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('created');
    expect(res.body.results[0].serverId).toBe(serverId);
  });

  it('returns error for invalid updatedAt', async () => {
    const { token } = await registerAndGetToken();

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: null,
            updatedAt: 'invalid-date',
            isDeleted: false,
            name: 'Food',
            icon: 'food',
            color: '#FF0000',
            displayOrder: 0,
            isDefault: false,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('error');
  });

  it('returns error for missing required fields', async () => {
    const { token } = await registerAndGetToken();

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            // amount missing
            currency: 'USD',
            date: '2024-01-02T00:00:00.000Z',
            title: 'Missing amount',
            type: 'expense',
            source: 'manual',
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('error');
  });

  it('returns error for wrong field types', async () => {
    const { token } = await registerAndGetToken();

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        budgets: [
          {
            id: 'temp_budget',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            allocatedAmount: 'not-a-number',
            currentSpending: 0,
            month: '2024-01-01T00:00:00.000Z',
            categoryId: '00000000-0000-0000-0000-000000000001',
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('error');
  });

  it('succeeds when transaction references a savings goal created later in the payload', async () => {
    const { token } = await registerAndGetToken();

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn_goal',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            title: 'Goal txn',
            amount: 10,
            currency: 'USD',
            date: '2024-01-02T00:00:00.000Z',
            type: 'expense',
            source: 'manual',
            savingsGoalId: 'temp_goal',
          },
        ],
        savingsGoals: [
          {
            id: 'temp_goal',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Deferred goal',
            targetAmount: 50,
          },
        ],
      })
      .expect(201);

    const txnResult = res.body.results.find(
      (r: any) => r.entityType === 'transaction',
    );
    const goalResult = res.body.results.find(
      (r: any) => r.entityType === 'savingsGoal',
    );
    expect(txnResult.status).toBe('created');
    expect(goalResult.status).toBe('created');
    expect(goalResult.serverId).toBeDefined();
  });

  it('continues later entity arrays after earlier errors', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Rollback', 'r', '#111111', 0);
    await em.persistAndFlush(category);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn_bad',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            amount: 'not-a-number',
            currency: 'USD',
            date: '2024-01-02T00:00:00.000Z',
            title: 'Bad',
            type: 'expense',
            source: 'manual',
          },
        ],
        income: [
          {
            id: 'temp_income_roll',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Salary',
            amount: 1000,
            currency: 'USD',
            month: '2024-01-01T00:00:00.000Z',
          },
        ],
      })
      .expect(201);

    expect(
      res.body.results.some(
        (r: any) => r.entityType === 'transaction' && r.status === 'error',
      ),
    ).toBe(true);
    expect(
      res.body.results.some(
        (r: any) => r.entityType === 'income' && r.status === 'created',
      ),
    ).toBe(true);
  });

  it('returns error for negative amounts', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Cat', 'c', '#111111', 0);
    const goal = new SavingsGoal(user, 'Goal', 100);
    await em.persistAndFlush([category, goal]);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            title: 'Negative',
            amount: -10,
            currency: 'USD',
            date: '2024-01-02T00:00:00.000Z',
            type: 'expense',
            source: 'manual',
          },
        ],
        budgets: [
          {
            id: 'temp_budget',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            allocatedAmount: -100,
            currentSpending: 0,
            month: '2024-01-01T00:00:00.000Z',
            categoryId: category.id,
          },
        ],
        income: [
          {
            id: 'temp_income',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Negative Income',
            amount: -5,
            currency: 'USD',
            month: '2024-01-01T00:00:00.000Z',
          },
        ],
        savingsGoals: [
          {
            id: 'temp_goal',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Goal',
            targetAmount: -1,
          },
        ],
      })
      .expect(201);

    const byType = (type: string) =>
      res.body.results.find((r: any) => r.entityType === type);
    expect(byType('transaction').status).toBe('error');
    expect(byType('budget').status).toBe('error');
    expect(byType('income').status).toBe('error');
    expect(byType('savingsGoal').status).toBe('error');
  });

  it('ignores extra unknown fields', async () => {
    const { token } = await registerAndGetToken();

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Food',
            icon: 'food',
            color: '#FF0000',
            displayOrder: 0,
            extraField: 'ignored',
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('created');
  });

  it('handles empty arrays and undefined payloads', async () => {
    const { token } = await registerAndGetToken();

    const emptyRes = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({ categories: [] })
      .expect(201);

    expect(emptyRes.body.results.length).toBe(0);

    const undefinedRes = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(201);

    expect(undefinedRes.body.results.length).toBe(0);
  });

  it('creates dependent entities in same payload when serverId is known', async () => {
    const { token } = await registerAndGetToken();
    const categoryServerId = randomUUID();

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: categoryServerId,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Food',
            icon: 'food',
            color: '#FF0000',
            displayOrder: 0,
          },
        ],
        budgets: [
          {
            id: 'temp_budget',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            allocatedAmount: 100,
            currentSpending: 0,
            month: '2024-01-01T00:00:00.000Z',
            categoryId: categoryServerId,
          },
        ],
      })
      .expect(201);

    expect(res.body.results.length).toBe(2);
    expect(res.body.results.every((r: any) => r.status === 'created')).toBe(
      true,
    );

    const budget = await em.findOne(MonthlyBudget, {
      category: { id: categoryServerId },
    });
    expect(budget).toBeTruthy();
  });

  it('succeeds dependent entities in same payload when category uses temp id', async () => {
    const { token } = await registerAndGetToken();

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Food',
            icon: 'food',
            color: '#FF0000',
            displayOrder: 0,
          },
        ],
        budgets: [
          {
            id: 'temp_budget',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            allocatedAmount: 100,
            currentSpending: 0,
            month: '2024-01-01T00:00:00.000Z',
            categoryId: 'temp_cat',
          },
        ],
      })
      .expect(201);

    expect(res.body.results.length).toBe(2);
    const statuses = res.body.results.map((r: any) => r.status);
    expect(statuses).toContain('created');
    expect(statuses).not.toContain('error');
  });

  it('returns conflict when updatedAt is equal even if fields differ', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Original', 'o', '#111111', 0);
    category.updatedAt = new Date('2024-01-02T00:00:00.000Z');
    await em.persistAndFlush(category);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: category.id,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Changed',
            icon: 'c',
            color: '#FFFFFF',
            displayOrder: 2,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('conflict_server_wins');
    const stored = await em.findOneOrFail(Category, { id: category.id });
    expect(stored.name).toBe('Original');
  });

  it('returns conflict when updatedAt is equal for budgets', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Cat', 'c', '#111111', 0);
    const budget = new MonthlyBudget(
      user,
      category,
      new Date('2024-01-01T00:00:00.000Z'),
      100,
    );
    budget.updatedAt = new Date('2024-01-02T00:00:00.000Z');
    await em.persistAndFlush([category, budget]);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        budgets: [
          {
            id: 'temp_budget',
            serverId: budget.id,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            allocatedAmount: 999,
            currentSpending: 0,
            month: '2024-01-01T00:00:00.000Z',
            categoryId: category.id,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('conflict_server_wins');
    const stored = await em.findOneOrFail(MonthlyBudget, { id: budget.id });
    expect(stored.allocatedAmount).toBe(100);
  });

  it('returns conflict when updatedAt is equal for income', async () => {
    const { token, user } = await registerAndGetToken();
    const income = new Income(
      user,
      'Salary',
      1000,
      'USD',
      new Date('2024-01-01T00:00:00.000Z'),
    );
    income.updatedAt = new Date('2024-01-02T00:00:00.000Z');
    await em.persistAndFlush(income);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        income: [
          {
            id: 'temp_income',
            serverId: income.id,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Salary Updated',
            amount: 2000,
            currency: 'USD',
            month: '2024-01-01T00:00:00.000Z',
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('conflict_server_wins');
    const stored = await em.findOneOrFail(Income, { id: income.id });
    expect(stored.amount).toBe(1000);
  });

  it('returns conflict when updatedAt is equal for savings goals', async () => {
    const { token, user } = await registerAndGetToken();
    const goal = new SavingsGoal(user, 'Goal', 100);
    goal.updatedAt = new Date('2024-01-02T00:00:00.000Z');
    await em.persistAndFlush(goal);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        savingsGoals: [
          {
            id: 'temp_goal',
            serverId: goal.id,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Goal Updated',
            targetAmount: 200,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('conflict_server_wins');
    const stored = await em.findOneOrFail(SavingsGoal, { id: goal.id });
    expect(stored.targetAmount).toBe(100);
  });

  it('savings-linked transactions are immutable and always conflict_server_wins', async () => {
    const { token, user } = await registerAndGetToken();
    const goal = new SavingsGoal(user, 'Goal', 100);
    const txn = new Transaction(
      user,
      TransactionType.EXPENSE,
      'Savings contribution',
      10,
      'USD',
      new Date('2024-01-02T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    txn.savingsGoal = goal;
    txn.updatedAt = new Date('2024-01-03T00:00:00.000Z');
    await em.persistAndFlush([goal, txn]);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn',
            serverId: txn.id,
            updatedAt: '2099-01-03T00:00:00.000Z',
            isDeleted: false,
            title: 'Updated',
            amount: 20,
            currency: 'USD',
            date: '2024-01-02T00:00:00.000Z',
            type: 'expense',
            source: 'manual',
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('conflict_server_wins');
    em.clear();
    const stored = await em.findOneOrFail(Transaction, { id: txn.id });
    expect(stored.amount).toBe(10);
  });

  it('processes duplicate records in one payload in order', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Original', 'o', '#111111', 0);
    category.updatedAt = new Date('2024-01-01T00:00:00.000Z');
    await em.persistAndFlush(category);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat_newer',
            serverId: category.id,
            updatedAt: '2099-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'First',
            icon: 'c',
            color: '#222222',
            displayOrder: 1,
          },
          {
            id: 'temp_cat_older',
            serverId: category.id,
            updatedAt: '2000-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Second',
            icon: 'c',
            color: '#333333',
            displayOrder: 2,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('updated');
    expect(res.body.results[1].status).toBe('conflict_server_wins');
    const stored = await em.findOneOrFail(Category, { id: category.id });
    expect(stored.name).toBe('First');
  });

  it('is idempotent on mixed replay with per-record results', async () => {
    const { token, user } = await registerAndGetToken();
    const baselineCount = await em.count(Category, { user: user.id });

    const first = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Food',
            icon: 'food',
            color: '#FF0000',
            displayOrder: 0,
          },
        ],
        budgets: [
          {
            id: 'temp_budget',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            allocatedAmount: 100,
            currentSpending: 0,
            month: '2024-01-01T00:00:00.000Z',
            categoryId: '00000000-0000-0000-0000-000000000001',
          },
        ],
      })
      .expect(201);

    const created = first.body.results.find(
      (r: any) => r.entityType === 'category',
    );
    const categoryServerId = created.serverId;
    const countAfterFirst = await em.count(Category, { user: user.id });
    expect(countAfterFirst).toBe(baselineCount + 1);

    const second = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: categoryServerId,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Food',
            icon: 'food',
            color: '#FF0000',
            displayOrder: 0,
          },
        ],
        budgets: [
          {
            id: 'temp_budget',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            allocatedAmount: 100,
            currentSpending: 0,
            month: '2024-01-01T00:00:00.000Z',
            categoryId: '00000000-0000-0000-0000-000000000001',
          },
        ],
      })
      .expect(201);

    const categoryResult = second.body.results.find(
      (r: any) => r.entityType === 'category',
    );
    const budgetResult = second.body.results.find(
      (r: any) => r.entityType === 'budget',
    );
    expect(categoryResult.status).toBe('conflict_server_wins');
    expect(budgetResult.status).toBe('error');
    const countAfterSecond = await em.count(Category, { user: user.id });
    expect(countAfterSecond).toBe(countAfterFirst);
  });

  it('soft-deletes transactions when isDeleted is true', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Cat', 'c1', '#111111', 0);
    const txn = new Transaction(
      user,
      TransactionType.EXPENSE,
      'Lunch',
      10,
      'USD',
      new Date('2024-01-01T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    txn.category = category;
    await em.persistAndFlush([category, txn]);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn',
            serverId: txn.id,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: true,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('deleted');
    const deleted = await em.findOneOrFail(Transaction, { id: txn.id });
    expect(deleted.deletedAt).toBeTruthy();
  });

  it('deletes even when client updatedAt is older', async () => {
    const { token, user } = await registerAndGetToken();
    const txn = new Transaction(
      user,
      TransactionType.EXPENSE,
      'Lunch',
      10,
      'USD',
      new Date('2024-01-01T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    txn.updatedAt = new Date('2024-01-03T00:00:00.000Z');
    await em.persistAndFlush(txn);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn',
            serverId: txn.id,
            updatedAt: '2024-01-01T00:00:00.000Z',
            isDeleted: true,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('deleted');
  });

  it('updates only provided fields and preserves others', async () => {
    const { token, user } = await registerAndGetToken();
    const txn = new Transaction(
      user,
      TransactionType.EXPENSE,
      'Lunch',
      10,
      'USD',
      new Date('2024-01-01T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    txn.description = 'old';
    await em.persistAndFlush(txn);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn',
            serverId: txn.id,
            updatedAt: '2099-01-02T00:00:00.000Z',
            isDeleted: false,
            description: 'new',
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('updated');
    const stored = await em.findOneOrFail(Transaction, { id: txn.id });
    expect(stored.amount).toBe(10);
    expect(stored.title).toBe('Lunch');
    expect(stored.description).toBe('new');
  });

  it('treats categoryId null as clear and undefined as keep', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Cat', 'c', '#111111', 0);
    const txnClear = new Transaction(
      user,
      TransactionType.EXPENSE,
      'Lunch',
      10,
      'USD',
      new Date('2024-01-01T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    txnClear.category = category;
    const txnKeep = new Transaction(
      user,
      TransactionType.EXPENSE,
      'Dinner',
      20,
      'USD',
      new Date('2024-01-01T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    txnKeep.category = category;
    await em.persistAndFlush([category, txnClear, txnKeep]);

    await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn_clear',
            serverId: txnClear.id,
            updatedAt: '2099-01-02T00:00:00.000Z',
            isDeleted: false,
            categoryId: null,
          },
        ],
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn_keep',
            serverId: txnKeep.id,
            updatedAt: '2099-01-03T00:00:00.000Z',
            isDeleted: false,
            description: 'still with category',
          },
        ],
      })
      .expect(201);

    em.clear();
    const cleared = await em.findOneOrFail(
      Transaction,
      { id: txnClear.id },
      { populate: ['category'] },
    );
    const kept = await em.findOneOrFail(
      Transaction,
      { id: txnKeep.id },
      { populate: ['category'] },
    );
    expect(cleared.category).toBeFalsy();
    expect(kept.category?.id).toBe(category.id);
  });

  it('rejects invalid transaction type and source', async () => {
    const { token } = await registerAndGetToken();

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn_bad_type',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            title: 'Bad Type',
            amount: 10,
            currency: 'USD',
            date: '2024-01-01T00:00:00.000Z',
            type: 'invalid',
            source: 'manual',
          },
          {
            id: 'temp_txn_bad_source',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            title: 'Bad Source',
            amount: 10,
            currency: 'USD',
            date: '2024-01-01T00:00:00.000Z',
            type: 'expense',
            source: 'invalid',
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('error');
    expect(res.body.results[1].status).toBe('error');
  });

  it('rejects transaction serverId that belongs to another user', async () => {
    const { token } = await registerAndGetToken();
    const { user: userB } = await registerAndGetToken();

    const otherTxn = new Transaction(
      userB,
      TransactionType.EXPENSE,
      'Other',
      5,
      'USD',
      new Date('2024-01-01T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    await em.persistAndFlush(otherTxn);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn',
            serverId: otherTxn.id,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            title: 'Hijack',
            amount: 10,
            currency: 'USD',
            date: '2024-01-01T00:00:00.000Z',
            type: 'expense',
            source: 'manual',
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('error');
  });

  it('rejects updates that try to point to another user’s category', async () => {
    const { token, user } = await registerAndGetToken();
    const { user: userB } = await registerAndGetToken();

    const categoryA = new Category(user, 'A', 'a', '#111111', 0);
    const categoryB = new Category(userB, 'B', 'b', '#222222', 0);
    const txn = new Transaction(
      user,
      TransactionType.EXPENSE,
      'Lunch',
      10,
      'USD',
      new Date('2024-01-01T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    txn.category = categoryA;
    await em.persistAndFlush([categoryA, categoryB, txn]);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn',
            serverId: txn.id,
            updatedAt: '2099-01-02T00:00:00.000Z',
            isDeleted: false,
            categoryId: categoryB.id,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('error');
    em.clear();
    const stored = await em.findOne(
      Transaction,
      { id: txn.id },
      { populate: ['category'] },
    );
    expect(stored?.category?.id).toBe(categoryA.id);
  });

  it('applies delete after update when both appear in same payload', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Cat', 'c', '#111111', 0);
    await em.persistAndFlush(category);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat_update',
            serverId: category.id,
            updatedAt: '2099-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Updated',
            icon: 'c',
            color: '#222222',
            displayOrder: 1,
          },
          {
            id: 'temp_cat_delete',
            serverId: category.id,
            updatedAt: '2000-01-02T00:00:00.000Z',
            isDeleted: true,
          },
        ],
      })
      .expect(201);

    expect(res.body.results.length).toBe(2);
    const stored = await em.findOneOrFail(Category, { id: category.id });
    expect(stored.deletedAt).toBeTruthy();
  });

  it('keeps deletion when delete precedes update in same payload', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Cat', 'c', '#111111', 0);
    await em.persistAndFlush(category);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat_delete',
            serverId: category.id,
            updatedAt: '2099-01-02T00:00:00.000Z',
            isDeleted: true,
          },
          {
            id: 'temp_cat_update',
            serverId: category.id,
            updatedAt: '2099-01-03T00:00:00.000Z',
            isDeleted: false,
            name: 'Updated',
            icon: 'c',
            color: '#222222',
            displayOrder: 1,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('deleted');
    expect(res.body.results[1].status).toBe('updated');
    const stored = await em.findOneOrFail(Category, { id: category.id });
    expect(stored.deletedAt).toBeTruthy();
  });

  it('handles idempotent soft-delete for categories', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Cat', 'c', '#111111', 0);
    await em.persistAndFlush(category);

    const first = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat_delete',
            serverId: category.id,
            updatedAt: '2099-01-02T00:00:00.000Z',
            isDeleted: true,
          },
        ],
      })
      .expect(201);

    const second = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat_delete_again',
            serverId: category.id,
            updatedAt: '2099-01-03T00:00:00.000Z',
            isDeleted: true,
          },
        ],
      })
      .expect(201);

    expect(first.body.results[0].status).toBe('deleted');
    expect(second.body.results[0].status).toBe('deleted');
    const stored = await em.findOneOrFail(Category, { id: category.id });
    expect(stored.deletedAt).toBeTruthy();
  });

  it('handles idempotent soft-delete for savings goals', async () => {
    const { token, user } = await registerAndGetToken();
    const goal = new SavingsGoal(user, 'Goal', 100);
    await em.persistAndFlush(goal);

    const first = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        savingsGoals: [
          {
            id: 'temp_goal_delete',
            serverId: goal.id,
            updatedAt: '2099-01-02T00:00:00.000Z',
            isDeleted: true,
          },
        ],
      })
      .expect(201);

    const second = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        savingsGoals: [
          {
            id: 'temp_goal_delete_again',
            serverId: goal.id,
            updatedAt: '2099-01-03T00:00:00.000Z',
            isDeleted: true,
          },
        ],
      })
      .expect(201);

    expect(first.body.results[0].status).toBe('deleted');
    expect(second.body.results[0].status).toBe('deleted');
    const stored = await em.findOneOrFail(SavingsGoal, { id: goal.id });
    expect(stored.deletedAt).toBeTruthy();
  });

  it('pull returns soft-deleted categories with deletedAt metadata', async () => {
    const { token } = await registerAndGetToken();

    const createRes = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_pull_cat',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'PullCat',
            icon: 'p',
            color: '#000000',
            displayOrder: 0,
          },
        ],
      })
      .expect(201);

    const serverId = createRes.body.results[0].serverId;
    await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_pull_cat_delete',
            serverId,
            updatedAt: '2099-01-02T00:00:00.000Z',
            isDeleted: true,
          },
        ],
      })
      .expect(201);

    const pull = await request(app.getHttpServer())
      .get('/api/sync/pull')
      .set('Authorization', `Bearer ${token}`)
      .query({ lastPulledAt: '2020-01-01T00:00:00.000Z' })
      .expect(200);

    const entry = (pull.body.categories || []).find(
      (c: any) => c.serverId === serverId,
    );
    expect(entry).toBeTruthy();
    expect(entry.deletedAt).toBeTruthy();
  });

  it('deleting a category does not remove related transactions or budgets', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Cat', 'c', '#111111', 0);
    const txn = new Transaction(
      user,
      TransactionType.EXPENSE,
      'Lunch',
      10,
      'USD',
      new Date('2024-01-01T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    txn.category = category;
    const budget = new MonthlyBudget(
      user,
      category,
      new Date('2024-01-01T00:00:00.000Z'),
      100,
    );
    await em.persistAndFlush([category, txn, budget]);

    await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat_delete',
            serverId: category.id,
            updatedAt: '2099-01-02T00:00:00.000Z',
            isDeleted: true,
          },
        ],
      })
      .expect(201);

    const storedCategory = await em.findOneOrFail(Category, {
      id: category.id,
    });
    const storedTxn = await em.findOneOrFail(Transaction, { id: txn.id });
    const storedBudget = await em.findOneOrFail(
      MonthlyBudget,
      { id: budget.id },
      { populate: ['category'] },
    );

    expect(storedCategory.deletedAt).toBeTruthy();
    expect(storedTxn).toBeTruthy();
    expect(storedBudget).toBeTruthy();
    expect(storedBudget.category?.id).toBe(category.id);
  });

  it('handles idempotent soft-delete for transactions', async () => {
    const { token, user } = await registerAndGetToken();
    const txn = new Transaction(
      user,
      TransactionType.EXPENSE,
      'Lunch',
      10,
      'USD',
      new Date('2024-01-01T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    await em.persistAndFlush(txn);

    await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn',
            serverId: txn.id,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: true,
          },
        ],
      })
      .expect(201);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn_resurrect',
            serverId: txn.id,
            updatedAt: '2024-01-03T00:00:00.000Z',
            isDeleted: true,
            title: 'Resurrected',
            amount: 20,
            currency: 'USD',
            date: '2024-01-03T00:00:00.000Z',
            type: 'expense',
            source: 'manual',
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('deleted');
    const recreated = await em.findOneOrFail(Transaction, { id: txn.id });
    expect(recreated.deletedAt).toBeTruthy();
  });

  it('does not clear deletedAt when a soft-deleted category is updated', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Soft', 's', '#111111', 0);
    await em.persistAndFlush(category);

    await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: category.id,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: true,
          },
        ],
      })
      .expect(201);

    const updateRes = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat_update',
            serverId: category.id,
            updatedAt: '2099-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Revived?',
            icon: 's',
            color: '#222222',
            displayOrder: 1,
          },
        ],
      })
      .expect(201);

    expect(updateRes.body.results[0].status).toBe('updated');
    const stored = await em.findOneOrFail(Category, { id: category.id });
    expect(stored.deletedAt).toBeTruthy();
  });

  it('creates transaction without savings goal link when savingsGoalId not found', async () => {
    const { token } = await registerAndGetToken();

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            title: 'Savings txn',
            amount: 10,
            currency: 'USD',
            date: '2024-01-02T00:00:00.000Z',
            type: 'expense',
            source: 'manual',
            savingsGoalId: '00000000-0000-0000-0000-000000000011',
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('created');
    const stored = await em.findOneOrFail(
      Transaction,
      { id: res.body.results[0].serverId },
      { populate: ['savingsGoal'] },
    );
    expect(stored.savingsGoal).toBeFalsy();
  });

  it('rejects invalid savings goal status', async () => {
    const { token } = await registerAndGetToken();

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        savingsGoals: [
          {
            id: 'temp_goal',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Goal',
            targetAmount: 100,
            status: 'invalid',
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('error');
  });

  it('creates savings-linked transaction via transactions array', async () => {
    const { token, user } = await registerAndGetToken();
    const goal = new SavingsGoal(user, 'Goal', 100);
    await em.persistAndFlush(goal);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            title: 'Savings deposit',
            amount: 10,
            currency: 'USD',
            date: '2024-01-02T00:00:00.000Z',
            type: 'expense',
            source: 'manual',
            savingsGoalId: goal.id,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('created');
    em.clear();
    const stored = await em.findOneOrFail(
      Transaction,
      { id: res.body.results[0].serverId },
      { populate: ['savingsGoal'] },
    );
    expect(stored.savingsGoal?.id).toBe(goal.id);
  });

  it('rejects foreign key ownership mismatch for budgets', async () => {
    const { token } = await registerAndGetToken();
    const { user: userB } = await registerAndGetToken();

    const otherCategory = new Category(userB, 'Other', 'o', '#000000', 0);
    await em.persistAndFlush(otherCategory);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        budgets: [
          {
            id: 'temp_budget',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            allocatedAmount: 100,
            currentSpending: 0,
            month: '2024-01-01T00:00:00.000Z',
            categoryId: otherCategory.id,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('error');
  });

  it('ignores budget updates that reference another user category', async () => {
    const { token, user: userA } = await registerAndGetToken();
    const { user: userB } = await registerAndGetToken();

    const categoryA = new Category(userA, 'A', 'a', '#111111', 0);
    const categoryB = new Category(userB, 'B', 'b', '#222222', 0);
    await em.persistAndFlush([categoryA, categoryB]);

    const budget = new MonthlyBudget(
      userA,
      categoryA,
      new Date('2024-01-01T00:00:00.000Z'),
      100,
    );
    await em.persistAndFlush(budget);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        budgets: [
          {
            id: 'temp_budget',
            serverId: budget.id,
            updatedAt: '2099-01-02T00:00:00.000Z',
            isDeleted: false,
            allocatedAmount: 150,
            currentSpending: 0,
            month: '2024-01-01T00:00:00.000Z',
            categoryId: categoryB.id,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('error');
    const stored = await em.findOneOrFail(
      MonthlyBudget,
      { id: budget.id },
      { populate: ['category'] },
    );
    expect(stored.category?.id).toBe(categoryA.id);
  });

  it('rejects serverId that belongs to another user', async () => {
    const { token } = await registerAndGetToken();
    const { user: userB } = await registerAndGetToken();

    const otherCategory = new Category(userB, 'Other', 'o', '#000000', 0);
    await em.persistAndFlush(otherCategory);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: otherCategory.id,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Food',
            icon: 'food',
            color: '#FF0000',
            displayOrder: 0,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('error');
  });

  it('is idempotent on replay with same serverId', async () => {
    const { token } = await registerAndGetToken();

    const createRes = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Food',
            icon: 'food',
            color: '#FF0000',
            displayOrder: 0,
          },
        ],
      })
      .expect(201);

    const serverId = createRes.body.results[0].serverId;

    const replayRes = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat_2',
            serverId,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Food',
            icon: 'food',
            color: '#FF0000',
            displayOrder: 0,
          },
        ],
      })
      .expect(201);

    expect(replayRes.body.results[0].status).toBe('conflict_server_wins');
    const count = await em.count(Category, {});
    expect(count).toBeGreaterThan(0);
  });

  it('keeps soft-deletion when a deleted transaction is updated', async () => {
    const { token, user } = await registerAndGetToken();
    const txn = new Transaction(
      user,
      TransactionType.EXPENSE,
      'Dinner',
      15,
      'USD',
      new Date('2024-01-01T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    await em.persistAndFlush(txn);

    await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn',
            serverId: txn.id,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: true,
          },
        ],
      })
      .expect(201);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn_resurrect',
            serverId: txn.id,
            updatedAt: '2024-01-03T00:00:00.000Z',
            isDeleted: false,
            title: 'Dinner',
            amount: 15,
            currency: 'USD',
            date: '2024-01-03T00:00:00.000Z',
            type: 'expense',
            source: 'manual',
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('updated');
    const recreated = await em.findOneOrFail(Transaction, { id: txn.id });
    expect(recreated.deletedAt).toBeTruthy();
  });

  it('handles mixed payload with partial failure', async () => {
    const { token } = await registerAndGetToken();

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Food',
            icon: 'food',
            color: '#FF0000',
            displayOrder: 0,
          },
        ],
        budgets: [
          {
            id: 'temp_budget',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            allocatedAmount: 100,
            currentSpending: 0,
            month: '2024-01-01T00:00:00.000Z',
            categoryId: '00000000-0000-0000-0000-000000000001',
          },
        ],
      })
      .expect(201);

    expect(res.body.results.length).toBe(2);
    expect(res.body.results.some((r: any) => r.status === 'created')).toBe(
      true,
    );
    expect(res.body.results.some((r: any) => r.status === 'error')).toBe(true);
  });

  it('handles large batch payloads', async () => {
    const { token } = await registerAndGetToken();

    const categories = Array.from({ length: 1000 }, (_, i) => ({
      id: `temp_cat_${i}`,
      serverId: null,
      updatedAt: '2024-01-02T00:00:00.000Z',
      isDeleted: false,
      name: `Cat ${i}`,
      icon: 'c',
      color: '#FF0000',
      displayOrder: i,
    }));

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({ categories });

    if (res.status === 201) {
      expect(res.body.results.length).toBe(1000);
    } else {
      expect(res.status).toBe(413);
    }
  });

  it('returns conflict when updatedAt is equal', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Cat', 'c', '#111111', 0);
    category.updatedAt = new Date('2024-01-02T00:00:00.000Z');
    await em.persistAndFlush(category);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: category.id,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Cat',
            icon: 'c',
            color: '#111111',
            displayOrder: 0,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('conflict_server_wins');
  });

  it('returns conflict for identical push (no changes)', async () => {
    const { token } = await registerAndGetToken();

    const first = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat_noop',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Noop',
            icon: 'n',
            color: '#123456',
            displayOrder: 0,
          },
        ],
      })
      .expect(201);

    const entry = first.body.results[0];

    const second = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat_noop_2',
            serverId: entry.serverId,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Noop',
            icon: 'n',
            color: '#123456',
            displayOrder: 0,
          },
        ],
      })
      .expect(201);

    expect(second.body.results[0].status).toBe('conflict_server_wins');
    const serverRecord = second.body.results[0].serverRecord;
    expect(serverRecord.name).toBe('Noop');
  });

  it('includes serverRecord on transaction conflict', async () => {
    const { token, user } = await registerAndGetToken();
    const txn = new Transaction(
      user,
      TransactionType.EXPENSE,
      'Lunch',
      10,
      'USD',
      new Date('2024-01-01T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    txn.updatedAt = new Date('2024-01-03T00:00:00.000Z');
    await em.persistAndFlush(txn);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        transactions: [
          {
            id: 'temp_txn',
            serverId: txn.id,
            updatedAt: '2024-01-01T00:00:00.000Z',
            isDeleted: false,
            title: 'Changed',
            amount: 999,
            currency: 'USD',
            date: '2024-01-01T00:00:00.000Z',
            type: 'expense',
            source: 'manual',
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('conflict_server_wins');
    expect(res.body.results[0].serverRecord?.id).toBe(txn.id);
    expect(Number(res.body.results[0].serverRecord?.amount)).toBe(10);
  });

  it('accepts client clock far in the future', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Cat', 'c', '#111111', 0);
    await em.persistAndFlush(category);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: category.id,
            updatedAt: '2099-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Cat Updated',
            icon: 'c',
            color: '#111111',
            displayOrder: 0,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('updated');
  });

  it('returns conflict when client clock is far in the past', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Cat', 'c', '#111111', 0);
    category.updatedAt = new Date('2024-01-02T00:00:00.000Z');
    await em.persistAndFlush(category);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: category.id,
            updatedAt: '2000-01-02T00:00:00.000Z',
            isDeleted: false,
            name: 'Cat Old',
            icon: 'c',
            color: '#111111',
            displayOrder: 0,
          },
        ],
      })
      .expect(201);

    expect(res.body.results[0].status).toBe('conflict_server_wins');
  });

  it('pull excludes transactions older than 2 years', async () => {
    const { token, user } = await registerAndGetToken();
    const oldDate = new Date();
    oldDate.setFullYear(oldDate.getFullYear() - 3);

    const txn = new Transaction(
      user,
      TransactionType.EXPENSE,
      'Old',
      10,
      'USD',
      oldDate,
      TransactionSource.MANUAL,
    );
    await em.persistAndFlush(txn);

    const res = await request(app.getHttpServer())
      .get('/api/sync/pull')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const ids = (res.body.transactions || []).map((t: any) => t.id);
    expect(ids).not.toContain(txn.id);
  });

  it('pull includes boundary updatedAt', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Boundary', 'b', '#111111', 0);
    await em.persistAndFlush(category);

    await em.nativeUpdate(
      Category,
      { id: category.id },
      {
        updatedAt: new Date('2024-01-02T00:00:00.000Z'),
      },
    );

    const res = await request(app.getHttpServer())
      .get('/api/sync/pull')
      .set('Authorization', `Bearer ${token}`)
      .query({ lastPulledAt: '2024-01-02T00:00:00.000Z' })
      .expect(200);

    const ids = (res.body.categories || []).map((c: any) => c.id);
    expect(ids).toContain(category.id);
  });

  it('bootstrap returns data and pulledAt', async () => {
    const { token } = await registerAndGetToken();

    const res = await request(app.getHttpServer())
      .get('/api/sync/bootstrap')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.pulledAt).toBeTruthy();
  });

  it('pull includes soft-deleted categories', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Soft', 's', '#111111', 0);
    category.deletedAt = new Date();
    await em.persistAndFlush(category);

    const res = await request(app.getHttpServer())
      .get('/api/sync/pull')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const deleted = (res.body.categories || []).find(
      (c: any) => c.id === category.id,
    );
    expect(deleted).toBeTruthy();
  });

  it('pull includes soft-deleted transactions', async () => {
    const { token, user } = await registerAndGetToken();
    const txn = new Transaction(
      user,
      TransactionType.EXPENSE,
      'Temp',
      5,
      'USD',
      new Date('2025-01-01T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    txn.deletedAt = new Date('2024-01-02T00:00:00.000Z');
    await em.persistAndFlush(txn);

    const res = await request(app.getHttpServer())
      .get('/api/sync/pull')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const deleted = (res.body.transactions || []).find(
      (t: any) => t.id === txn.id,
    );
    expect(deleted).toBeTruthy();
    expect(deleted.isDeleted).toBe(true);
  });

  it('pull is idempotent for same lastPulledAt', async () => {
    const { token, user } = await registerAndGetToken();
    const category = new Category(user, 'Stable', 's', '#111111', 0);
    await em.persistAndFlush(category);

    const res1 = await request(app.getHttpServer())
      .get('/api/sync/pull')
      .set('Authorization', `Bearer ${token}`)
      .query({ lastPulledAt: '2024-01-01T00:00:00.000Z' })
      .expect(200);

    const res2 = await request(app.getHttpServer())
      .get('/api/sync/pull')
      .set('Authorization', `Bearer ${token}`)
      .query({ lastPulledAt: '2024-01-01T00:00:00.000Z' })
      .expect(200);

    const ids1 = (res1.body.categories || []).map((c: any) => c.id).sort();
    const ids2 = (res2.body.categories || []).map((c: any) => c.id).sort();
    expect(ids1).toEqual(ids2);
  });

  it('returns more results for older lastPulledAt windows', async () => {
    const { token, user } = await registerAndGetToken();
    const cat1 = new Category(user, 'Old', 'o', '#111111', 0);
    const cat2 = new Category(user, 'New', 'n', '#222222', 0);
    await em.persistAndFlush([cat1, cat2]);

    await em.nativeUpdate(
      Category,
      { id: cat1.id },
      {
        updatedAt: new Date('2024-01-02T00:00:00.000Z'),
      },
    );
    await em.nativeUpdate(
      Category,
      { id: cat2.id },
      {
        updatedAt: new Date('2024-01-04T00:00:00.000Z'),
      },
    );

    const older = await request(app.getHttpServer())
      .get('/api/sync/pull')
      .set('Authorization', `Bearer ${token}`)
      .query({ lastPulledAt: '2024-01-01T00:00:00.000Z' })
      .expect(200);

    const newer = await request(app.getHttpServer())
      .get('/api/sync/pull')
      .set('Authorization', `Bearer ${token}`)
      .query({ lastPulledAt: '2024-01-03T00:00:00.000Z' })
      .expect(200);

    const olderIds = (older.body.categories || []).map((c: any) => c.id);
    const newerIds = (newer.body.categories || []).map((c: any) => c.id);
    expect(olderIds.length).toBeGreaterThan(newerIds.length);
    expect(olderIds).toContain(cat1.id);
    expect(olderIds).toContain(cat2.id);
    expect(newerIds).not.toContain(cat1.id);
    expect(newerIds).toContain(cat2.id);
  });

  it('rejects invalid auth token', async () => {
    await request(app.getHttpServer())
      .get('/api/sync/pull')
      .set('Authorization', 'Bearer invalid')
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', 'Bearer invalid')
      .send({ categories: [] })
      .expect(401);
  });

  it('handles oversized payloads safely', async () => {
    const { token } = await registerAndGetToken();
    const bigName = 'x'.repeat(200000);

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            id: 'temp_cat',
            serverId: null,
            updatedAt: '2024-01-02T00:00:00.000Z',
            isDeleted: false,
            name: bigName,
            icon: 'c',
            color: '#111111',
            displayOrder: 0,
          },
        ],
      });

    expect([201, 400, 413]).toContain(res.status);
  });

  it('resolves temp IDs for dependent entities in the same batch', async () => {
    const { token } = await registerAndGetToken();

    const pushPayload = {
      categories: [
        {
          id: 'temp_cat_1', // Client ID
          serverId: null,
          updatedAt: new Date().toISOString(),
          isDeleted: false,
          name: 'Temp Category',
          icon: 'test-icon',
          color: '#000000',
        },
      ],
      transactions: [
        {
          id: 'temp_txn_1',
          serverId: null,
          updatedAt: new Date().toISOString(),
          isDeleted: false,
          title: 'Dependent Transaction',
          amount: 100,
          currency: 'USD',
          date: new Date().toISOString(),
          type: 'expense',
          categoryId: 'temp_cat_1', // References Client ID
        },
      ],
    };

    const res = await request(app.getHttpServer())
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send(pushPayload)
      .expect(201);

    const results = res.body.results;

    // Find created category result
    const catResult = results.find(
      (r: any) => r.entityType === 'category' && r.clientId === 'temp_cat_1',
    );
    expect(catResult).toBeDefined();
    expect(catResult.status).toBe('created');
    expect(catResult.serverId).toBeDefined();
    const realCatId = catResult.serverId;

    // Find created transaction result
    const txnResult = results.find(
      (r: any) => r.entityType === 'transaction' && r.clientId === 'temp_txn_1',
    );
    expect(txnResult).toBeDefined();
    expect(txnResult.status).toBe('created');

    // Verify in DB that transaction links to realCatId
    const em = app.get(EntityManager).fork();
    const savedTxn = await em.findOne(
      Transaction,
      { id: txnResult.serverId },
      { populate: ['category'] },
    );

    expect(savedTxn).toBeDefined();
    expect(savedTxn!.category).toBeDefined();
    expect(savedTxn!.category!.id).toBe(realCatId);
  });
});
