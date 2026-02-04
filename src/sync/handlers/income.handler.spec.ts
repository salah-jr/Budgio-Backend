import { pushIncome } from './income.handler';
import { User, AuthProvider } from '../../entities/user.entity';
import { Income } from '../../entities/income.entity';

const makeUser = () => {
  const user = new User(
    'test@example.com',
    'Test User',
    AuthProvider.EMAIL,
    undefined,
    'hash',
  );
  user.defaultCurrency = 'USD';
  return user;
};

const createMockEm = (existingIncome: Income[] = []) => {
  return {
    find: jest.fn().mockResolvedValue(existingIncome),
    persist: jest.fn(),
    assign: jest.fn((entity: any, data: any) => Object.assign(entity, data)),
  } as any;
};

describe('pushIncome', () => {
  it('creates new income when serverId is null', async () => {
    const user = makeUser();
    const em = createMockEm();

    const records = [
      {
        id: 'temp_income',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        isDeleted: false,
        name: 'Salary',
        amount: 5000,
        currency: 'USD',
        month: '2024-01-01T00:00:00.000Z',
        notes: 'Monthly salary',
      },
    ];

    const results = await pushIncome(user, records, em);

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('created');
    expect(results[0].serverId).toBeTruthy();
    expect(em.persist).toHaveBeenCalled();
  });

  it('creates income when serverId exists but record not found', async () => {
    const user = makeUser();
    const em = createMockEm([]);

    const records = [
      {
        id: 'temp_income',
        serverId: 'orphaned_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        name: 'Salary',
        amount: 5000,
        currency: 'USD',
        month: '2024-01-01T00:00:00.000Z',
      },
    ];

    const results = await pushIncome(user, records, em);

    expect(results[0].status).toBe('created');
    expect(results[0].serverId).toBe('orphaned_id');
  });

  it('updates existing income', async () => {
    const user = makeUser();
    const existing = new Income(
      user,
      'Old Salary',
      4000,
      'USD',
      new Date('2024-01-01'),
    );
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-01T00:00:00.000Z');

    const em = createMockEm([existing]);

    const records = [
      {
        id: 'temp_income',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        name: 'Salary',
        amount: 5000,
      },
    ];

    const results = await pushIncome(user, records, em);

    expect(results[0].status).toBe('updated');
    expect(em.assign).toHaveBeenCalled();
  });

  it('marks income as deleted', async () => {
    const user = makeUser();
    const existing = new Income(
      user,
      'Salary',
      5000,
      'USD',
      new Date('2024-01-01'),
    );
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-01T00:00:00.000Z');

    const em = createMockEm([existing]);

    const records = [
      {
        id: 'temp_income',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        isDeleted: true,
      },
    ];

    const results = await pushIncome(user, records, em);

    expect(results[0].status).toBe('deleted');
    expect(existing.deletedAt).toBeInstanceOf(Date);
  });

  it('handles delete-only payload', async () => {
    const user = makeUser();
    const em = createMockEm();

    const records = [
      {
        id: 'temp_income',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        isDeleted: true,
      },
    ];

    const results = await pushIncome(user, records, em);

    expect(results[0].status).toBe('deleted');
    expect(em.persist).not.toHaveBeenCalled();
  });

  it('validates amount is non-negative', async () => {
    const user = makeUser();
    const em = createMockEm();

    const records = [
      {
        id: 'temp_income',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        name: 'Salary',
        amount: -5000,
        currency: 'USD',
        month: '2024-01-01T00:00:00.000Z',
      },
    ];

    const results = await pushIncome(user, records, em);

    expect(results[0].status).toBe('error');
  });

  it('returns conflict when server version is newer', async () => {
    const user = makeUser();
    const existing = new Income(
      user,
      'Salary',
      5000,
      'USD',
      new Date('2024-01-01'),
    );
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-03T00:00:00.000Z');

    const em = createMockEm([existing]);

    const records = [
      {
        id: 'temp_income',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        amount: 6000,
      },
    ];

    const results = await pushIncome(user, records, em);

    expect(results[0].status).toBe('conflict_server_wins');
  });

  describe('Data Integrity Edge Cases', () => {
    it('handles missing required field: name', async () => {
      const user = makeUser();
      const em = createMockEm();

      const records = [
        {
          id: 'temp_income',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          amount: 5000,
          currency: 'USD',
          month: '2024-01-01T00:00:00.000Z',
        } as any,
      ];

      const results = await pushIncome(user, records, em);

      expect(results[0].status).toBe('error');
    });

    it('handles missing required field: amount', async () => {
      const user = makeUser();
      const em = createMockEm();

      const records = [
        {
          id: 'temp_income',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          name: 'Salary',
          currency: 'USD',
          month: '2024-01-01T00:00:00.000Z',
        } as any,
      ];

      const results = await pushIncome(user, records, em);

      expect(results[0].status).toBe('error');
    });

    it('uses default currency when currency is missing', async () => {
      const user = makeUser();
      const em = createMockEm();

      const records = [
        {
          id: 'temp_income',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          name: 'Salary',
          amount: 5000,
          month: '2024-01-01T00:00:00.000Z',
        },
      ];

      const results = await pushIncome(user, records, em);

      expect(results[0].status).toBe('created');
      expect(em.persist).toHaveBeenCalled();
    });

    it('handles missing required field: month', async () => {
      const user = makeUser();
      const em = createMockEm();

      const records = [
        {
          id: 'temp_income',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          name: 'Salary',
          amount: 5000,
          currency: 'USD',
        } as any,
      ];

      const results = await pushIncome(user, records, em);

      expect(results[0].status).toBe('error');
    });

    it('handles invalid month format', async () => {
      const user = makeUser();
      const em = createMockEm();

      const records = [
        {
          id: 'temp_income',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          name: 'Salary',
          amount: 5000,
          currency: 'USD',
          month: 'invalid-date',
        },
      ];

      const results = await pushIncome(user, records, em);

      expect(results[0].status).toBe('error');
    });

    it('handles zero amount', async () => {
      const user = makeUser();
      const em = createMockEm();

      const records = [
        {
          id: 'temp_income',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          name: 'No Income',
          amount: 0,
          currency: 'USD',
          month: '2024-01-01T00:00:00.000Z',
        },
      ];

      const results = await pushIncome(user, records, em);

      expect(results[0].status).toBe('created');
    });
  });
});
