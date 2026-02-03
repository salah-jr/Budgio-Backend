import { pushCategories } from './categories.handler';
import { User, AuthProvider } from '../../entities/user.entity';
import { Category } from '../../entities/category.entity';

const makeUser = () =>
  new User(
    'test@example.com',
    'Test User',
    AuthProvider.EMAIL,
    undefined,
    'hash',
  );

const createMockEm = (existingCategories: Category[] = []) => {
  return {
    find: jest.fn().mockResolvedValue(existingCategories),
    persist: jest.fn(),
    assign: jest.fn((entity: any, data: any) => Object.assign(entity, data)),
  } as any;
};

describe('pushCategories', () => {
  it('creates new category when serverId is null', async () => {
    const user = makeUser();
    const em = createMockEm();
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_cat',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        isDeleted: false,
        name: 'Food',
        icon: 'food',
        color: '#FF0000',
        displayOrder: 0,
        isDefault: false,
      },
    ];

    const results = await pushCategories(user, records, em, tempIdMap);

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('created');
    expect(results[0].clientId).toBe('temp_cat');
    expect(results[0].serverId).toBeTruthy();
    expect(em.persist).toHaveBeenCalled();
  });

  it('updates existing category when serverId matches', async () => {
    const user = makeUser();
    const existing = new Category(user, 'Old Name', 'old', '#000000', 0);
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-01T00:00:00.000Z');

    const em = createMockEm([existing]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_cat',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        isDeleted: false,
        name: 'New Name',
        icon: 'new',
        color: '#FF0000',
      },
    ];

    const results = await pushCategories(user, records, em, tempIdMap);

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('updated');
    expect(em.assign).toHaveBeenCalled();
  });

  it('marks category as deleted when isDeleted is true', async () => {
    const user = makeUser();
    const existing = new Category(user, 'To Delete', 'delete', '#000000', 0);
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-01T00:00:00.000Z');

    const em = createMockEm([existing]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_cat',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        isDeleted: true,
      },
    ];

    const results = await pushCategories(user, records, em, tempIdMap);

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('deleted');
    expect(existing.deletedAt).toBeInstanceOf(Date);
  });

  it('returns conflict when server version is newer', async () => {
    const user = makeUser();
    const existing = new Category(
      user,
      'Server Version',
      'server',
      '#000000',
      0,
    );
    existing.id = 'existing_id';
    existing.updatedAt = new Date('2024-01-03T00:00:00.000Z');

    const em = createMockEm([existing]);
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_cat',
        serverId: 'existing_id',
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-01T00:00:00.000Z',
        isDeleted: false,
        name: 'Client Version',
        icon: 'client',
        color: '#FF0000',
      },
    ];

    const results = await pushCategories(user, records, em, tempIdMap);

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('conflict_server_wins');
  });

  it('handles delete-only payload (no serverId, isDeleted true)', async () => {
    const user = makeUser();
    const em = createMockEm();
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_cat',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        isDeleted: true,
      },
    ];

    const results = await pushCategories(user, records, em, tempIdMap);

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('deleted');
    expect(em.persist).not.toHaveBeenCalled();
  });

  it('populates tempIdMap for created categories', async () => {
    const user = makeUser();
    const em = createMockEm();
    const tempIdMap = new Map<string, string>();

    const records = [
      {
        id: 'temp_cat',
        serverId: null,
        updatedAt: '2024-01-02T00:00:00.000Z',
        createdAt: '2024-01-02T00:00:00.000Z',
        name: 'Food',
        icon: 'food',
        color: '#FF0000',
      },
    ];

    await pushCategories(user, records, em, tempIdMap);

    expect(tempIdMap.has('temp_cat')).toBe(true);
    expect(tempIdMap.get('temp_cat')).toBeTruthy();
  });
});
