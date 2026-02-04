import { pushSavingsGoals } from './savings-goals.handler';
import { User, AuthProvider } from '../../entities/user.entity';
import {
  SavingsGoal,
  SavingsGoalStatus,
} from '../../entities/savings-goal.entity';

const makeUser = () =>
  new User(
    'test@example.com',
    'Test User',
    AuthProvider.EMAIL,
    undefined,
    'hash',
  );

const createMockEm = (existingGoals: SavingsGoal[] = []) => {
  return {
    find: jest.fn().mockResolvedValue(existingGoals),
    persist: jest.fn(),
    assign: jest.fn((entity: any, data: any) => Object.assign(entity, data)),
  } as any;
};

describe('pushSavingsGoals', () => {
  it('creates new savings goal when serverId is null', async () => {
    const user = makeUser();
    const em = createMockEm();
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_goal',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        isDeleted: false,
        name: 'Vacation',
        targetAmount: 5000,
        currentAmount: 0,
        status: 'active' as SavingsGoalStatus,
      },
    ];

    const results = await pushSavingsGoals(user, records, em, tempIdMap);

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('created');
    expect(results[0].serverId).toBeTruthy();
    expect(em.persist).toHaveBeenCalled();
    expect(tempIdMap.has('temp_goal')).toBe(true);
  });

  it('creates goal when serverId exists but record not found', async () => {
    const user = makeUser();
    const em = createMockEm([]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_goal',
        serverId: 'orphaned_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        name: 'Vacation',
        targetAmount: 5000,
      },
    ];

    const results = await pushSavingsGoals(user, records, em, tempIdMap);

    expect(results[0].status).toBe('created');
    expect(results[0].serverId).toBe('orphaned_id');
  });

  it('updates existing savings goal', async () => {
    const user = makeUser();
    const existing = new SavingsGoal(user, 'Old Name', 3000);
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-01T00:00:00.000Z');

    const em = createMockEm([existing]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_goal',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        name: 'Vacation',
        targetAmount: 5000,
      },
    ];

    const results = await pushSavingsGoals(user, records, em, tempIdMap);

    expect(results[0].status).toBe('updated');
    expect(em.assign).toHaveBeenCalled();
  });

  it('marks savings goal as deleted', async () => {
    const user = makeUser();
    const existing = new SavingsGoal(user, 'Vacation', 5000);
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-01T00:00:00.000Z');

    const em = createMockEm([existing]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_goal',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        isDeleted: true,
      },
    ];

    const results = await pushSavingsGoals(user, records, em, tempIdMap);

    expect(results[0].status).toBe('deleted');
    expect(existing.deletedAt).toBeInstanceOf(Date);
  });

  it('handles delete-only payload', async () => {
    const user = makeUser();
    const em = createMockEm();
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_goal',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        isDeleted: true,
      },
    ];

    const results = await pushSavingsGoals(user, records, em, tempIdMap);

    expect(results[0].status).toBe('deleted');
    expect(em.persist).not.toHaveBeenCalled();
  });

  it('validates targetAmount is non-negative', async () => {
    const user = makeUser();
    const em = createMockEm();
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_goal',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        name: 'Vacation',
        targetAmount: -1000,
      },
    ];

    const results = await pushSavingsGoals(user, records, em, tempIdMap);

    expect(results[0].status).toBe('error');
  });

  it('normalizes status enum', async () => {
    const user = makeUser();
    const em = createMockEm();
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_goal',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        name: 'Vacation',
        targetAmount: 5000,
        status: 'ACTIVE' as any,
      },
    ];

    const results = await pushSavingsGoals(user, records, em, tempIdMap);

    expect(results[0].status).toBe('created');
  });

  it('returns conflict when server version is newer', async () => {
    const user = makeUser();
    const existing = new SavingsGoal(user, 'Vacation', 5000);
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-03T00:00:00.000Z');

    const em = createMockEm([existing]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_goal',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        targetAmount: 6000,
      },
    ];

    const results = await pushSavingsGoals(user, records, em, tempIdMap);

    expect(results[0].status).toBe('conflict_server_wins');
  });

  describe('Data Integrity Edge Cases', () => {
    it('handles missing required field: name', async () => {
      const user = makeUser();
      const em = createMockEm();
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_goal',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          targetAmount: 5000,
        } as any,
      ];

      const results = await pushSavingsGoals(user, records, em, tempIdMap);

      expect(results[0].status).toBe('error');
    });

    it('handles missing required field: targetAmount', async () => {
      const user = makeUser();
      const em = createMockEm();
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_goal',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          name: 'Vacation',
        } as any,
      ];

      const results = await pushSavingsGoals(user, records, em, tempIdMap);

      expect(results[0].status).toBe('error');
    });

    it('handles invalid status enum', async () => {
      const user = makeUser();
      const em = createMockEm();
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_goal',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          name: 'Vacation',
          targetAmount: 5000,
          status: 'invalid_status' as any,
        },
      ];

      const results = await pushSavingsGoals(user, records, em, tempIdMap);

      expect(results[0].status).toBe('error');
    });

    it('handles zero targetAmount', async () => {
      const user = makeUser();
      const em = createMockEm();
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_goal',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          name: 'Flexible Goal',
          targetAmount: 0,
        },
      ];

      const results = await pushSavingsGoals(user, records, em, tempIdMap);

      expect(results[0].status).toBe('created');
    });
  });
});
