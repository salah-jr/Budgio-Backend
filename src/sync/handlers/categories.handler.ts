import { EntityManager } from '@mikro-orm/postgresql';
import type { User } from '../../entities/user.entity';
import { Category } from '../../entities/category.entity';
import type { CategorySyncRecord, SyncResult } from '../sync.types';
import { parseClientDate, processRecords } from '../sync.utils';
import { assertRequiredString } from '../sync.validators';
import { serializeCategory } from '../sync.serializers';

export async function pushCategories(
  user: User,
  records: CategorySyncRecord[],
  em: EntityManager,
  tempIdMap: Map<string, string>,
): Promise<SyncResult[]> {
  const serverIds = records
    .map((record) => record.serverId)
    .filter((id): id is string => Boolean(id) && typeof id === 'string');

  const existingCategories = await em.find(Category, {
    id: { $in: serverIds },
    user: user.id,
  });
  const existingMap = new Map(existingCategories.map((c) => [c.id, c]));

  const allExistingWithIds = await em.find(Category, {
    id: { $in: serverIds },
  });
  const otherUserMap = new Map(
    allExistingWithIds
      .filter((c) => c.user.id !== user.id)
      .map((c) => [c.id, c]),
  );

  return processRecords('category', records, (record) => {
    const result = processCategoryRecord(
      user,
      record,
      em,
      existingMap,
      otherUserMap,
    );
    if (result.status === 'created' && result.serverId) {
      tempIdMap.set(record.id, result.serverId);
    }
    return Promise.resolve(result);
  });
}

function processCategoryRecord(
  user: User,
  record: CategorySyncRecord,
  em: EntityManager,
  existingMap: Map<string, Category>,
  otherUserMap: Map<string, Category>,
): SyncResult {
  const clientUpdatedAt = parseClientDate(record.updatedAt, 'updatedAt');
  if (!clientUpdatedAt) {
    throw new Error('Invalid updatedAt timestamp');
  }
  const clientCreatedAt =
    parseClientDate(record.createdAt ?? record.updatedAt, 'createdAt') ??
    clientUpdatedAt;

  if (!record.isDeleted) {
    assertRequiredString(record.name, 'Category.name');
    assertRequiredString(record.icon, 'Category.icon');
    assertRequiredString(record.color, 'Category.color');
  }

  if (!record.serverId && record.isDeleted) {
    return {
      entityType: 'category',
      clientId: record.id,
      status: 'deleted',
    };
  }

  if (!record.serverId) {
    const category = new Category(
      user,
      record.name as string,
      record.icon as string,
      record.color as string,
      record.displayOrder ?? 0,
    );
    if (record.isDefault !== undefined) category.isDefault = record.isDefault;
    category.createdAt = clientCreatedAt;
    category.updatedAt = clientUpdatedAt;
    em.persist(category);

    return {
      entityType: 'category',
      clientId: record.id,
      serverId: category.id,
      status: 'created',
      serverRecord: serializeCategory(category),
    };
  }

  if (otherUserMap.has(record.serverId)) {
    throw new Error('Category serverId belongs to another user');
  }

  const existing = existingMap.get(record.serverId);

  if (!existing) {
    if (record.isDeleted) {
      return {
        entityType: 'category',
        clientId: record.id,
        serverId: record.serverId,
        status: 'deleted',
      };
    }

    const category = new Category(
      user,
      record.name as string,
      record.icon as string,
      record.color as string,
      record.displayOrder ?? 0,
    );
    category.id = record.serverId;
    if (record.isDefault !== undefined) category.isDefault = record.isDefault;
    category.createdAt = clientCreatedAt;
    category.updatedAt = clientUpdatedAt;
    em.persist(category);

    return {
      entityType: 'category',
      clientId: record.id,
      serverId: category.id,
      status: 'created',
      serverRecord: serializeCategory(category),
    };
  }

  if (record.isDeleted) {
    existing.deletedAt = clientUpdatedAt;
    existing.updatedAt = clientUpdatedAt;
    return {
      entityType: 'category',
      clientId: record.id,
      serverId: existing.id,
      status: 'deleted',
      serverRecord: serializeCategory(existing),
    };
  }

  const shouldApplyUpdate =
    clientUpdatedAt > existing.updatedAt ||
    (existing.deletedAt && clientUpdatedAt > existing.deletedAt);

  if (shouldApplyUpdate) {
    em.assign(existing, {
      name: record.name,
      icon: record.icon,
      color: record.color,
      displayOrder: record.displayOrder ?? existing.displayOrder,
      isDefault: record.isDefault ?? existing.isDefault,
      updatedAt: clientUpdatedAt,
    });

    return {
      entityType: 'category',
      clientId: record.id,
      serverId: existing.id,
      status: 'updated',
      serverRecord: serializeCategory(existing),
    };
  }

  return {
    entityType: 'category',
    clientId: record.id,
    serverId: existing.id,
    status: 'conflict_server_wins',
    serverRecord: serializeCategory(existing),
  };
}
