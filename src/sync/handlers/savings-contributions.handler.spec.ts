import { pushSavingsContributions } from './savings-contributions.handler';
import { User, AuthProvider } from '../../entities/user.entity';
import {
  SavingsContribution,
  ContributionType,
} from '../../entities/savings-contribution.entity';
import { SavingsGoal } from '../../entities/savings-goal.entity';

const makeUser = () =>
  new User(
    'test@example.com',
    'Test User',
    AuthProvider.EMAIL,
    undefined,
    'hash',
  );

const createMockEm = (
  existingContributions: SavingsContribution[] = [],
  goals: SavingsGoal[] = [],
) => {
  return {
    find: jest.fn().mockImplementation((entity: any) => {
      if (entity === SavingsContribution) {
        return Promise.resolve(existingContributions);
      }
      if (entity === SavingsGoal) {
        return Promise.resolve(goals);
      }
      return Promise.resolve([]);
    }),
    persist: jest.fn(),
    assign: jest.fn((entity: any, data: any) => Object.assign(entity, data)),
  } as any;
};

describe('pushSavingsContributions', () => {
  it('creates new contribution when serverId is null', async () => {
    const user = makeUser();
    const goal = new SavingsGoal(user, 'Vacation', 5000);
    goal.id = 'goal_id';

    const em = createMockEm([], [goal]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_contrib',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        isDeleted: false,
        amount: 100,
        type: 'contribution' as ContributionType,
        date: '2024-01-02T00:00:00.000Z',
        savingsGoalId: 'goal_id',
      },
    ];

    const results = await pushSavingsContributions(
      user,
      records,
      em,
      tempIdMap,
    );

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('created');
    expect(results[0].serverId).toBeTruthy();
    expect(em.persist).toHaveBeenCalled();
  });

  it('creates contribution when serverId exists but record not found', async () => {
    const user = makeUser();
    const goal = new SavingsGoal(user, 'Vacation', 5000);
    goal.id = 'goal_id';

    const em = createMockEm([], [goal]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_contrib',
        serverId: 'orphaned_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        amount: 100,
        date: '2024-01-02T00:00:00.000Z',
        savingsGoalId: 'goal_id',
      },
    ];

    const results = await pushSavingsContributions(
      user,
      records,
      em,
      tempIdMap,
    );

    expect(results[0].status).toBe('created');
    expect(results[0].serverId).toBe('orphaned_id');
  });

  it('updates existing contribution', async () => {
    const user = makeUser();
    const goal = new SavingsGoal(user, 'Vacation', 5000);
    const existing = new SavingsContribution(
      user,
      goal,
      50,
      ContributionType.CONTRIBUTION,
      new Date('2024-01-01'),
    );
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-01T00:00:00.000Z');

    const em = createMockEm([existing], [goal]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_contrib',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        amount: 100,
      },
    ];

    const results = await pushSavingsContributions(
      user,
      records,
      em,
      tempIdMap,
    );

    expect(results[0].status).toBe('updated');
    expect(em.assign).toHaveBeenCalled();
  });

  it('marks contribution as deleted', async () => {
    const user = makeUser();
    const goal = new SavingsGoal(user, 'Vacation', 5000);
    const existing = new SavingsContribution(
      user,
      goal,
      100,
      ContributionType.CONTRIBUTION,
      new Date('2024-01-01'),
    );
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-01T00:00:00.000Z');

    const em = createMockEm([existing]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_contrib',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        isDeleted: true,
      },
    ];

    const results = await pushSavingsContributions(
      user,
      records,
      em,
      tempIdMap,
    );

    expect(results[0].status).toBe('deleted');
    expect(existing.deletedAt).toBeInstanceOf(Date);
  });

  it('handles delete-only payload', async () => {
    const user = makeUser();
    const em = createMockEm();
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_contrib',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        isDeleted: true,
      },
    ];

    const results = await pushSavingsContributions(
      user,
      records,
      em,
      tempIdMap,
    );

    expect(results[0].status).toBe('deleted');
    expect(em.persist).not.toHaveBeenCalled();
  });

  it('resolves savings goal from tempIdMap', async () => {
    const user = makeUser();
    const goal = new SavingsGoal(user, 'Vacation', 5000);
    goal.id = 'real_goal_id';

    const em = createMockEm([], [goal]);
    const tempIdMap = new Map<string, string>();
    tempIdMap.set('temp_goal_id', 'real_goal_id');

    const records = [
      {
        id: 'temp_contrib',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        amount: 100,
        date: '2024-01-02T00:00:00.000Z',
        savingsGoalId: 'temp_goal_id',
      },
    ];

    const results = await pushSavingsContributions(
      user,
      records,
      em,
      tempIdMap,
    );

    expect(results[0].status).toBe('created');
  });

  it('returns error when savings goal not found', async () => {
    const user = makeUser();
    const em = createMockEm([], []);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_contrib',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        amount: 100,
        date: '2024-01-02T00:00:00.000Z',
        savingsGoalId: 'nonexistent',
      },
    ];

    const results = await pushSavingsContributions(
      user,
      records,
      em,
      tempIdMap,
    );

    expect(results[0].status).toBe('error');
    expect(results[0].error).toContain('Savings goal not found');
  });

  it('validates amount is non-negative', async () => {
    const user = makeUser();
    const goal = new SavingsGoal(user, 'Vacation', 5000);
    goal.id = 'goal_id';

    const em = createMockEm([], [goal]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_contrib',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        amount: -100,
        date: '2024-01-02T00:00:00.000Z',
        savingsGoalId: 'goal_id',
      },
    ];

    const results = await pushSavingsContributions(
      user,
      records,
      em,
      tempIdMap,
    );

    expect(results[0].status).toBe('error');
  });

  it('returns conflict when server version is newer', async () => {
    const user = makeUser();
    const goal = new SavingsGoal(user, 'Vacation', 5000);
    const existing = new SavingsContribution(
      user,
      goal,
      100,
      ContributionType.CONTRIBUTION,
      new Date('2024-01-01'),
    );
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-03T00:00:00.000Z');

    const em = createMockEm([existing]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_contrib',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        amount: 200,
      },
    ];

    const results = await pushSavingsContributions(
      user,
      records,
      em,
      tempIdMap,
    );

    expect(results[0].status).toBe('conflict_server_wins');
  });

  describe('Data Integrity Edge Cases', () => {
    it('does not query uuid columns with temp ids', async () => {
      const user = makeUser();
      const em = {
        find: jest.fn().mockResolvedValue([]),
        persist: jest.fn(),
        assign: jest.fn((entity: any, data: any) =>
          Object.assign(entity, data),
        ),
      } as any;
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_contrib',
          serverId: 'temp_123',
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          amount: 100,
          date: '2024-01-02T00:00:00.000Z',
          savingsGoalId: 'temp_goal',
        },
      ];

      const results = await pushSavingsContributions(
        user,
        records,
        em,
        tempIdMap,
      );

      expect(results[0].status).toBe('error');
      expect(em.find).toHaveBeenNthCalledWith(
        1,
        SavingsContribution,
        expect.objectContaining({
          id: { $in: [] },
        }),
      );
      expect(em.find).toHaveBeenNthCalledWith(
        3,
        SavingsGoal,
        expect.objectContaining({
          id: { $in: [] },
        }),
      );
    });

    it('returns error when savingsGoalId references deleted goal', async () => {
      const user = makeUser();
      const goal = new SavingsGoal(user, 'Deleted Goal', 5000);
      goal.id = 'goal_id';
      goal.deletedAt = new Date();

      // Mock em.find to filter out deleted entities (simulating real DB behavior)
      const em = {
        find: jest.fn().mockImplementation((entity: any) => {
          if (entity === SavingsGoal) {
            // Don't return deleted goals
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
          id: 'temp_contrib',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          amount: 100,
          date: '2024-01-02T00:00:00.000Z',
          savingsGoalId: 'goal_id',
        },
      ];

      const results = await pushSavingsContributions(
        user,
        records,
        em,
        tempIdMap,
      );

      expect(results[0].status).toBe('error');
      expect(results[0].error).toContain('Savings goal not found');
    });

    it('handles missing required field: amount', async () => {
      const user = makeUser();
      const goal = new SavingsGoal(user, 'Vacation', 5000);
      goal.id = 'goal_id';

      const em = createMockEm([], [goal]);
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_contrib',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          date: '2024-01-02T00:00:00.000Z',
          savingsGoalId: 'goal_id',
        } as any,
      ];

      const results = await pushSavingsContributions(
        user,
        records,
        em,
        tempIdMap,
      );

      expect(results[0].status).toBe('error');
    });

    it('handles missing required field: date', async () => {
      const user = makeUser();
      const goal = new SavingsGoal(user, 'Vacation', 5000);
      goal.id = 'goal_id';

      const em = createMockEm([], [goal]);
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_contrib',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          amount: 100,
          savingsGoalId: 'goal_id',
        } as any,
      ];

      const results = await pushSavingsContributions(
        user,
        records,
        em,
        tempIdMap,
      );

      expect(results[0].status).toBe('error');
    });

    it('handles invalid date format', async () => {
      const user = makeUser();
      const goal = new SavingsGoal(user, 'Vacation', 5000);
      goal.id = 'goal_id';

      const em = createMockEm([], [goal]);
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_contrib',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          amount: 100,
          date: 'invalid-date',
          savingsGoalId: 'goal_id',
        },
      ];

      const results = await pushSavingsContributions(
        user,
        records,
        em,
        tempIdMap,
      );

      expect(results[0].status).toBe('error');
    });

    it('handles invalid contribution type enum', async () => {
      const user = makeUser();
      const goal = new SavingsGoal(user, 'Vacation', 5000);
      goal.id = 'goal_id';

      const em = createMockEm([], [goal]);
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_contrib',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          amount: 100,
          date: '2024-01-02T00:00:00.000Z',
          type: 'invalid_type' as any,
          savingsGoalId: 'goal_id',
        },
      ];

      const results = await pushSavingsContributions(
        user,
        records,
        em,
        tempIdMap,
      );

      expect(results[0].status).toBe('error');
    });

    it('handles zero amount', async () => {
      const user = makeUser();
      const goal = new SavingsGoal(user, 'Vacation', 5000);
      goal.id = 'goal_id';

      const em = createMockEm([], [goal]);
      const tempIdMap = new Map<string, string>();

      const records = [
        {
          id: 'temp_contrib',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          amount: 0,
          date: '2024-01-02T00:00:00.000Z',
          savingsGoalId: 'goal_id',
        },
      ];

      const results = await pushSavingsContributions(
        user,
        records,
        em,
        tempIdMap,
      );

      expect(results[0].status).toBe('created');
    });
  });
});
