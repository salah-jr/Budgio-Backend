import { pushTransactions } from './transactions.handler';
import { User, AuthProvider } from '../../entities/user.entity';
import {
  Transaction,
  TransactionType,
  TransactionSource,
} from '../../entities/transaction.entity';
import { Category } from '../../entities/category.entity';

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

const createMockEm = (
  existingTransactions: Transaction[] = [],
  categories: Category[] = [],
) => {
  return {
    find: jest.fn().mockImplementation((entity: any) => {
      if (entity === Transaction) {
        return Promise.resolve(existingTransactions);
      }
      if (entity === Category) {
        return Promise.resolve(categories);
      }
      return Promise.resolve([]);
    }),
    persist: jest.fn(),
    assign: jest.fn((entity: any, data: any) => Object.assign(entity, data)),
  } as any;
};

describe('pushTransactions', () => {
  it('creates new transaction when serverId is null', async () => {
    const user = makeUser();
    const em = createMockEm();
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_txn',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        isDeleted: false,
        title: 'Grocery',
        amount: 50,
        currency: 'USD',
        date: '2024-01-02T00:00:00.000Z',
        type: 'expense' as any,
        source: 'manual' as any,
      },
    ];

    const results = await pushTransactions(user, records, em, tempIdMap);

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('created');
    expect(results[0].clientId).toBe('temp_txn');
    expect(results[0].serverId).toBeTruthy();
    expect(em.persist).toHaveBeenCalled();
  });

  it('CRITICAL: creates transaction when serverId exists but record not found on server', async () => {
    const user = makeUser();
    const em = createMockEm([], []);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_txn',
        serverId: 'deleted_from_server_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        isDeleted: false,
        title: 'Orphaned Transaction',
        amount: 100,
        currency: 'USD',
        date: '2024-01-02T00:00:00.000Z',
        type: 'expense' as any,
        source: 'manual' as any,
      },
    ];

    const results = await pushTransactions(user, records, em, tempIdMap);

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('created');
    expect(results[0].serverId).toBe('deleted_from_server_id');
    expect(em.persist).toHaveBeenCalled();
  });

  it('updates existing transaction', async () => {
    const user = makeUser();
    const existing = new Transaction(
      user,
      TransactionType.EXPENSE,
      'Old Title',
      50,
      'USD',
      new Date('2024-01-01T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-01T00:00:00.000Z');

    const em = createMockEm([existing]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_txn',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        isDeleted: false,
        title: 'Updated Title',
        amount: 75,
      },
    ];

    const results = await pushTransactions(user, records, em, tempIdMap);

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('updated');
    expect(em.assign).toHaveBeenCalled();
  });

  it('marks transaction as deleted', async () => {
    const user = makeUser();
    const existing = new Transaction(
      user,
      TransactionType.EXPENSE,
      'To Delete',
      50,
      'USD',
      new Date('2024-01-01T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-01T00:00:00.000Z');

    const em = createMockEm([existing]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_txn',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        isDeleted: true,
      },
    ];

    const results = await pushTransactions(user, records, em, tempIdMap);

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('deleted');
    expect(existing.deletedAt).toBeInstanceOf(Date);
  });

  it('handles delete-only payload', async () => {
    const user = makeUser();
    const em = createMockEm();
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_txn',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        isDeleted: true,
      },
    ];

    const results = await pushTransactions(user, records, em, tempIdMap);

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('deleted');
    expect(em.persist).not.toHaveBeenCalled();
  });

  it('clears category when categoryId is null', async () => {
    const user = makeUser();
    const category = new Category(user, 'Food', 'food', '#FF0000', 0);
    const existing = new Transaction(
      user,
      TransactionType.EXPENSE,
      'Test',
      50,
      'USD',
      new Date('2024-01-01T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    existing.id = 'existing_id';
    existing.category = category;
    existing.updatedAt = new Date('2024-01-01T00:00:00.000Z');

    const em = createMockEm([existing]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_txn',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        categoryId: null,
      },
    ];

    const results = await pushTransactions(user, records, em, tempIdMap);

    expect(results[0].status).toBe('updated');
    expect(existing.category).toBeUndefined();
  });

  it('resolves category from tempIdMap', async () => {
    const user = makeUser();
    const category = new Category(user, 'Food', 'food', '#FF0000', 0);
    category.id = 'real_cat_id';

    const em = createMockEm([], [category]);
    const tempIdMap = new Map<string, string>();
    tempIdMap.set('temp_cat_id', 'real_cat_id');

    const records = [
      {
        id: 'temp_txn',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        title: 'Test',
        amount: 50,
        currency: 'USD',
        date: '2024-01-02T00:00:00.000Z',
        type: 'expense' as any,
        source: 'manual' as any,
        categoryId: 'temp_cat_id',
      },
    ];

    const results = await pushTransactions(user, records, em, tempIdMap);

    expect(results[0].status).toBe('created');
    expect(em.persist).toHaveBeenCalled();
  });

  it('returns error when category not found', async () => {
    const user = makeUser();
    const em = createMockEm([], []);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_txn',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        title: 'Test',
        amount: 50,
        currency: 'USD',
        date: '2024-01-02T00:00:00.000Z',
        type: 'expense' as any,
        source: 'manual' as any,
        categoryId: 'nonexistent_cat',
      },
    ];

    const results = await pushTransactions(user, records, em, tempIdMap);

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('error');
    expect(results[0].error).toContain('Category not found');
  });

  it('returns conflict when server version is newer', async () => {
    const user = makeUser();
    const existing = new Transaction(
      user,
      TransactionType.EXPENSE,
      'Server Version',
      50,
      'USD',
      new Date('2024-01-01T00:00:00.000Z'),
      TransactionSource.MANUAL,
    );
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-03T00:00:00.000Z');

    const em = createMockEm([existing]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_txn',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        title: 'Client Version',
        amount: 100,
      },
    ];

    const results = await pushTransactions(user, records, em, tempIdMap);

    expect(results[0].status).toBe('conflict_server_wins');
  });

  describe('Data Integrity Edge Cases', () => {
    it('returns error when categoryId references deleted category', async () => {
      const user = makeUser();
      const category = new Category(user, 'Deleted', 'del', '#FF0000', 0);
      category.id = 'cat_id';
      category.deletedAt = new Date();

      // Mock em.find to filter out deleted entities (simulating real DB behavior)
      const em = {
        find: jest.fn().mockImplementation((entity: any) => {
          if (entity === Category) {
            // Don't return deleted categories
            return Promise.resolve([]);
          }
          return Promise.resolve([]);
        }),
        persist: jest.fn(),
        assign: jest.fn((entity: any, data: any) =>
          Object.assign(entity, data),
        ),
      } as any;

      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_txn',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          title: 'Test',
          amount: 50,
          currency: 'USD',
          date: '2024-01-02T00:00:00.000Z',
          type: 'expense' as any,
          source: 'manual' as any,
          categoryId: 'cat_id',
        },
      ];

      const results = await pushTransactions(user, records, em, tempIdMap);

      expect(results[0].status).toBe('error');
      expect(results[0].error).toContain('Category not found');
    });

    it('handles missing required field: title', async () => {
      const user = makeUser();
      const em = createMockEm();
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_txn',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          amount: 50,
          currency: 'USD',
          date: '2024-01-02T00:00:00.000Z',
          type: 'expense' as any,
          source: 'manual' as any,
        } as any,
      ];

      const results = await pushTransactions(user, records, em, tempIdMap);

      expect(results[0].status).toBe('error');
    });

    it('handles invalid enum value for type', async () => {
      const user = makeUser();
      const em = createMockEm();
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_txn',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          title: 'Test',
          amount: 50,
          currency: 'USD',
          date: '2024-01-02T00:00:00.000Z',
          type: 'invalid_type' as any,
          source: 'manual' as any,
        },
      ];

      const results = await pushTransactions(user, records, em, tempIdMap);

      expect(results[0].status).toBe('error');
    });

    it('handles invalid enum value for source', async () => {
      const user = makeUser();
      const em = createMockEm();
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_txn',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          title: 'Test',
          amount: 50,
          currency: 'USD',
          date: '2024-01-02T00:00:00.000Z',
          type: 'expense' as any,
          source: 'invalid_source' as any,
        },
      ];

      const results = await pushTransactions(user, records, em, tempIdMap);

      expect(results[0].status).toBe('error');
    });

    it('handles invalid date format', async () => {
      const user = makeUser();
      const em = createMockEm();
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_txn',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          title: 'Test',
          amount: 50,
          currency: 'USD',
          date: 'invalid-date',
          type: 'expense' as any,
          source: 'manual' as any,
        },
      ];

      const results = await pushTransactions(user, records, em, tempIdMap);

      expect(results[0].status).toBe('error');
    });

    it('handles zero amount', async () => {
      const user = makeUser();
      const em = createMockEm();
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_txn',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          title: 'Zero Amount',
          amount: 0,
          currency: 'USD',
          date: '2024-01-02T00:00:00.000Z',
          type: 'expense' as any,
          source: 'manual' as any,
        },
      ];

      const results = await pushTransactions(user, records, em, tempIdMap);

      expect(results[0].status).toBe('created');
    });
  });
});
