import { validate } from 'class-validator';
import { SyncService } from './sync.service';
import { SyncPullDto } from './dto/sync-pull.dto';
import { User, AuthProvider } from '../entities/user.entity';

const makeUser = () =>
  new User(
    'test@example.com',
    'Test User',
    AuthProvider.EMAIL,
    undefined,
    'hash',
  );

const createService = (emOverrides: Partial<any> = {}) => {
  const em = {
    findOne: jest.fn(),
    find: jest.fn().mockResolvedValue([]),
    persist: jest.fn(),
    assign: jest.fn((entity: any, data: any) => Object.assign(entity, data)),
    remove: jest.fn(),
    transactional: jest.fn((callback) => callback(em)),
    ...emOverrides,
  } as any;

  const repo = {
    find: jest.fn().mockResolvedValue([]),
  } as any;

  const service = new SyncService(
    em,
    repo,
    repo,
    repo,
    repo,
    repo,
    repo,
    repo,
    repo,
    repo,
  );

  return { service, em, repo };
};

describe('SyncService', () => {
  it('pullChanges respects lastPulledAt and applies 2-year window', async () => {
    const user = makeUser();

    const twoYearsAgo = new Date();
    twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);

    const { service, repo } = createService();

    const lastPulledAt = new Date('2024-01-02T00:00:00.000Z');

    await service.pullChanges(user, lastPulledAt);

    expect(repo.find).toHaveBeenCalled();
    const firstCall = repo.find.mock.calls[0][0];
    expect(firstCall.updatedAt).toBeDefined();
    expect(firstCall.updatedAt.$gte).toEqual(lastPulledAt);
    expect(firstCall.date || firstCall.month).toBeDefined();
  });

  it('pullChanges uses two-year window when lastPulledAt is null', async () => {
    const user = makeUser();

    const { service, repo } = createService();

    await service.pullChanges(user, null);

    expect(repo.find).toHaveBeenCalled();
    const firstCall = repo.find.mock.calls[0][0];
    expect(firstCall.updatedAt).toBeDefined();
    expect(firstCall.date || firstCall.month).toBeDefined();
  });

  it('SyncPullDto rejects invalid date', async () => {
    const dto = new SyncPullDto();
    dto.lastPulledAt = 'invalid';

    const errors = await validate(dto);

    expect(errors.length).toBeGreaterThan(0);
  });

  it('pushChanges processes each entity type in separate transactions', async () => {
    const user = makeUser();
    const { service, em } = createService();

    const transactionalSpy = jest.spyOn(em, 'transactional');

    const changes = {
      categories: [
        {
          id: 'temp_cat',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          isDeleted: false,
          name: 'Food',
          icon: 'food',
          color: '#FF0000',
        },
      ],
      transactions: [
        {
          id: 'temp_txn',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          isDeleted: false,
          amount: 100,
          currency: 'USD',
          date: '2024-01-02T00:00:00.000Z',
          title: 'Test',
          type: 'expense' as const,
          source: 'manual' as const,
        },
      ],
    };

    await service.pushChanges(user, changes);

    expect(transactionalSpy).toHaveBeenCalledTimes(2);
  });

  it('pushChanges returns results array', async () => {
    const user = makeUser();
    const { service } = createService();

    const changes = {
      categories: [
        {
          id: 'temp_cat',
          serverId: null,
          updatedAt: '2024-01-02T00:00:00.000Z',
          createdAt: '2024-01-02T00:00:00.000Z',
          isDeleted: false,
          name: 'Food',
          icon: 'food',
          color: '#FF0000',
        },
      ],
    };

    const result = await service.pushChanges(user, changes);

    expect(result).toHaveProperty('results');
    expect(Array.isArray(result.results)).toBe(true);
  });

  it('pushChanges handles empty changes object', async () => {
    const user = makeUser();
    const { service } = createService();

    const changes = {};

    const result = await service.pushChanges(user, changes);

    expect(result).toHaveProperty('results');
    expect(result.results).toEqual([]);
  });
});
