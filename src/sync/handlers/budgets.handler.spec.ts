import { pushBudgets } from './budgets.handler';
import { User, AuthProvider } from '../../entities/user.entity';
import { MonthlyBudget } from '../../entities/monthly-budget.entity';
import { Category } from '../../entities/category.entity';

const makeUser = () =>
  new User(
    'test@example.com',
    'Test User',
    AuthProvider.EMAIL,
    undefined,
    'hash',
  );

const createMockEm = (
  existingBudgets: MonthlyBudget[] = [],
  categories: Category[] = [],
) => {
  return {
    find: jest.fn().mockImplementation((entity: any) => {
      if (entity === MonthlyBudget) {
        return Promise.resolve(existingBudgets);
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

describe('pushBudgets', () => {
  it('creates new budget when serverId is null', async () => {
    const user = makeUser();
    const category = new Category(user, 'Food', 'food', '#FF0000', 0);
    category.id = 'cat_id';

    const em = createMockEm([], [category]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_budget',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        isDeleted: false,
        allocatedAmount: 500,
        currentSpending: 0,
        month: '2024-01-01T00:00:00.000Z',
        categoryId: 'cat_id',
      },
    ];

    const results = await pushBudgets(user, records, em, tempIdMap);

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('created');
    expect(results[0].serverId).toBeTruthy();
    expect(em.persist).toHaveBeenCalled();
  });

  it('creates budget when serverId exists but record not found', async () => {
    const user = makeUser();
    const category = new Category(user, 'Food', 'food', '#FF0000', 0);
    category.id = 'cat_id';

    const em = createMockEm([], [category]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_budget',
        serverId: 'orphaned_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        allocatedAmount: 500,
        month: '2024-01-01T00:00:00.000Z',
        categoryId: 'cat_id',
      },
    ];

    const results = await pushBudgets(user, records, em, tempIdMap);

    expect(results[0].status).toBe('created');
    expect(results[0].serverId).toBe('orphaned_id');
  });

  it('updates existing budget', async () => {
    const user = makeUser();
    const category = new Category(user, 'Food', 'food', '#FF0000', 0);
    const existing = new MonthlyBudget(
      user,
      category,
      new Date('2024-01-01'),
      500,
    );
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-01T00:00:00.000Z');

    const em = createMockEm([existing], [category]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_budget',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        allocatedAmount: 600,
      },
    ];

    const results = await pushBudgets(user, records, em, tempIdMap);

    expect(results[0].status).toBe('updated');
    expect(em.assign).toHaveBeenCalled();
  });

  it('marks budget as deleted', async () => {
    const user = makeUser();
    const category = new Category(user, 'Food', 'food', '#FF0000', 0);
    const existing = new MonthlyBudget(
      user,
      category,
      new Date('2024-01-01'),
      500,
    );
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-01T00:00:00.000Z');

    const em = createMockEm([existing]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_budget',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        isDeleted: true,
      },
    ];

    const results = await pushBudgets(user, records, em, tempIdMap);

    expect(results[0].status).toBe('deleted');
    expect(existing.deletedAt).toBeInstanceOf(Date);
  });

  it('handles delete-only payload', async () => {
    const user = makeUser();
    const em = createMockEm();
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_budget',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        isDeleted: true,
      },
    ];

    const results = await pushBudgets(user, records, em, tempIdMap);

    expect(results[0].status).toBe('deleted');
    expect(em.persist).not.toHaveBeenCalled();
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
        id: 'temp_budget',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        allocatedAmount: 500,
        month: '2024-01-01T00:00:00.000Z',
        categoryId: 'temp_cat_id',
      },
    ];

    const results = await pushBudgets(user, records, em, tempIdMap);

    expect(results[0].status).toBe('created');
  });

  it('returns error when category not found', async () => {
    const user = makeUser();
    const em = createMockEm([], []);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_budget',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        allocatedAmount: 500,
        month: '2024-01-01T00:00:00.000Z',
        categoryId: 'nonexistent',
      },
    ];

    const results = await pushBudgets(user, records, em, tempIdMap);

    expect(results[0].status).toBe('error');
    expect(results[0].error).toContain('Category not found');
  });

  it('validates allocatedAmount is non-negative', async () => {
    const user = makeUser();
    const category = new Category(user, 'Food', 'food', '#FF0000', 0);
    category.id = 'cat_id';

    const em = createMockEm([], [category]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_budget',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        allocatedAmount: -100,
        month: '2024-01-01T00:00:00.000Z',
        categoryId: 'cat_id',
      },
    ];

    const results = await pushBudgets(user, records, em, tempIdMap);

    expect(results[0].status).toBe('error');
  });

  it('returns conflict when server version is newer', async () => {
    const user = makeUser();
    const category = new Category(user, 'Food', 'food', '#FF0000', 0);
    const existing = new MonthlyBudget(
      user,
      category,
      new Date('2024-01-01'),
      500,
    );
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-03T00:00:00.000Z');

    const em = createMockEm([existing]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_budget',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        allocatedAmount: 600,
      },
    ];

    const results = await pushBudgets(user, records, em, tempIdMap);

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
          id: 'temp_budget',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          allocatedAmount: 500,
          month: '2024-01-01T00:00:00.000Z',
          categoryId: 'cat_id',
        },
      ];

      const results = await pushBudgets(user, records, em, tempIdMap);

      expect(results[0].status).toBe('error');
      expect(results[0].error).toContain('Category not found');
    });

    it('handles missing required field: allocatedAmount', async () => {
      const user = makeUser();
      const category = new Category(user, 'Food', 'food', '#FF0000', 0);
      category.id = 'cat_id';

      const em = createMockEm([], [category]);
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_budget',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          month: '2024-01-01T00:00:00.000Z',
          categoryId: 'cat_id',
        } as any,
      ];

      const results = await pushBudgets(user, records, em, tempIdMap);

      expect(results[0].status).toBe('error');
    });

    it('handles missing required field: month', async () => {
      const user = makeUser();
      const category = new Category(user, 'Food', 'food', '#FF0000', 0);
      category.id = 'cat_id';

      const em = createMockEm([], [category]);
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_budget',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          allocatedAmount: 500,
          categoryId: 'cat_id',
        } as any,
      ];

      const results = await pushBudgets(user, records, em, tempIdMap);

      expect(results[0].status).toBe('error');
    });

    it('handles invalid month format', async () => {
      const user = makeUser();
      const category = new Category(user, 'Food', 'food', '#FF0000', 0);
      category.id = 'cat_id';

      const em = createMockEm([], [category]);
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_budget',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          allocatedAmount: 500,
          month: 'invalid-date',
          categoryId: 'cat_id',
        },
      ];

      const results = await pushBudgets(user, records, em, tempIdMap);

      expect(results[0].status).toBe('error');
    });

    it('handles zero allocatedAmount', async () => {
      const user = makeUser();
      const category = new Category(user, 'Food', 'food', '#FF0000', 0);
      category.id = 'cat_id';

      const em = createMockEm([], [category]);
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_budget',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          allocatedAmount: 0,
          month: '2024-01-01T00:00:00.000Z',
          categoryId: 'cat_id',
        },
      ];

      const results = await pushBudgets(user, records, em, tempIdMap);

      expect(results[0].status).toBe('created');
    });

    it('reactivates soft-deleted budget instead of creating duplicate', async () => {
      const user = makeUser();
      const category = new Category(user, 'Food', 'food', '#FF0000', 0);
      category.id = 'cat_id';

      const softDeletedBudget = new MonthlyBudget(
        user,
        category,
        new Date('2024-01-01'),
        300,
      );
      softDeletedBudget.id = 'soft_deleted_id';
      softDeletedBudget.deletedAt = new Date('2024-01-10T00:00:00.000Z');
      softDeletedBudget.updatedAt = new Date('2024-01-10T00:00:00.000Z');

      const em = {
        find: jest.fn().mockImplementation((entity: any, query: any) => {
          if (entity === MonthlyBudget) {
            if (query.deletedAt && query.deletedAt.$ne === null) {
              return Promise.resolve([softDeletedBudget]);
            }
            return Promise.resolve([]);
          }
          if (entity === Category) {
            return Promise.resolve([category]);
          }
          return Promise.resolve([]);
        }),
        persist: jest.fn(),
        assign: jest.fn((entity: any, data: any) => Object.assign(entity, data)),
      } as any;

      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_budget',
          serverId: null,
          updatedAt: '2024-01-15T00:00:00.000Z',
          createdAt: '2024-01-15T00:00:00.000Z',
          allocatedAmount: 500,
          currentSpending: 0,
          month: '2024-01-01T00:00:00.000Z',
          categoryId: 'cat_id',
        },
      ];

      const results = await pushBudgets(user, records, em, tempIdMap);

      expect(results).toHaveLength(1);
      expect(results[0].status).toBe('created');
      expect(results[0].serverId).toBe('soft_deleted_id');
      expect(em.assign).toHaveBeenCalledWith(
        softDeletedBudget,
        expect.objectContaining({
          allocatedAmount: 500,
          deletedAt: undefined,
        }),
      );
      expect(em.persist).not.toHaveBeenCalled();
    });
  });
});
