import { EntityManager } from '@mikro-orm/postgresql';
import { User } from '../../entities/user.entity';
import { Income } from '../../entities/income.entity';
import { IncomeSyncRecord, SyncResult } from '../sync.types';
import { parseClientDate, processRecords } from '../sync.utils';
import {
  assertNonNegativeNumber,
  assertRequiredString,
  assertValidDate,
} from '../sync.validators';
import { serializeIncome } from '../sync.serializers';

export async function pushIncome(
  user: User,
  records: IncomeSyncRecord[],
  em: EntityManager,
): Promise<SyncResult[]> {
  const serverIds = records
    .map((record) => record.serverId)
    .filter((id): id is string => Boolean(id) && typeof id === 'string');

  const existingIncome = await em.find(Income, {
    id: { $in: serverIds },
    user: user.id,
  });
  const existingMap = new Map(existingIncome.map((i) => [i.id, i]));

  const allExistingWithIds = await em.find(Income, {
    id: { $in: serverIds },
  });
  const otherUserMap = new Map(
    allExistingWithIds
      .filter((i) => i.user.id !== user.id)
      .map((i) => [i.id, i]),
  );

  return processRecords('income', records, (record) =>
    Promise.resolve(
      processIncomeRecord(user, record, em, existingMap, otherUserMap),
    ),
  );
}

function processIncomeRecord(
  user: User,
  record: IncomeSyncRecord,
  em: EntityManager,
  existingMap: Map<string, Income>,
  otherUserMap: Map<string, Income>,
): SyncResult {
  const clientUpdatedAt = parseClientDate(record.updatedAt, 'updatedAt');
  if (!clientUpdatedAt) {
    throw new Error('Invalid updatedAt timestamp');
  }
  const clientCreatedAt =
    parseClientDate(record.createdAt ?? record.updatedAt, 'createdAt') ??
    clientUpdatedAt;

  if (!record.serverId && record.isDeleted) {
    return {
      entityType: 'income',
      clientId: record.id,
      status: 'deleted',
    };
  }

  if (!record.serverId) {
    assertRequiredString(record.name, 'Income.name');
    assertNonNegativeNumber(record.amount, 'Income.amount');
    assertValidDate(record.month, 'Income.month');

    const income = new Income(
      user,
      record.name as string,
      record.amount as number,
      record.currency || user.defaultCurrency,
      new Date(record.month as string | number | Date),
    );
    if (record.notes) income.notes = record.notes;
    income.createdAt = clientCreatedAt;
    income.updatedAt = clientUpdatedAt;
    em.persist(income);

    return {
      entityType: 'income',
      clientId: record.id,
      serverId: income.id,
      status: 'created',
      serverRecord: serializeIncome(income),
    };
  }

  if (otherUserMap.has(record.serverId)) {
    throw new Error('Income serverId belongs to another user');
  }

  const existing = existingMap.get(record.serverId);

  if (!existing) {
    if (record.isDeleted) {
      return {
        entityType: 'income',
        clientId: record.id,
        serverId: record.serverId,
        status: 'deleted',
      };
    }

    assertRequiredString(record.name, 'Income.name');
    assertNonNegativeNumber(record.amount, 'Income.amount');
    assertValidDate(record.month, 'Income.month');

    const income = new Income(
      user,
      record.name as string,
      record.amount as number,
      record.currency || user.defaultCurrency,
      new Date(record.month as string | number | Date),
    );
    income.id = record.serverId;
    if (record.notes) income.notes = record.notes;
    income.createdAt = clientCreatedAt;
    income.updatedAt = clientUpdatedAt;
    em.persist(income);

    return {
      entityType: 'income',
      clientId: record.id,
      serverId: income.id,
      status: 'created',
      serverRecord: serializeIncome(income),
    };
  }

  if (record.isDeleted) {
    existing.deletedAt = clientUpdatedAt;
    existing.updatedAt = clientUpdatedAt;
    return {
      entityType: 'income',
      clientId: record.id,
      serverId: existing.id,
      status: 'deleted',
      serverRecord: serializeIncome(existing),
    };
  }

  const shouldApplyUpdate =
    clientUpdatedAt > existing.updatedAt ||
    (existing.deletedAt && clientUpdatedAt > existing.deletedAt);

  if (shouldApplyUpdate) {
    if (record.amount !== undefined) {
      assertNonNegativeNumber(record.amount, 'Income.amount');
    }
    if (record.month !== undefined) {
      assertValidDate(record.month, 'Income.month');
    }

    em.assign(existing, {
      name: record.name ?? existing.name,
      amount: record.amount ?? existing.amount,
      currency: record.currency ?? existing.currency,
      month: record.month
        ? new Date(record.month as string | number | Date)
        : existing.month,
      notes: record.notes ?? existing.notes,
      updatedAt: clientUpdatedAt,
    });

    return {
      entityType: 'income',
      clientId: record.id,
      serverId: existing.id,
      status: 'updated',
      serverRecord: serializeIncome(existing),
    };
  }

  return {
    entityType: 'income',
    clientId: record.id,
    serverId: existing.id,
    status: 'conflict_server_wins',
    serverRecord: serializeIncome(existing),
  };
}
