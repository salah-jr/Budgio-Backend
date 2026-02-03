import { EntityManager } from '@mikro-orm/postgresql';
import { User } from '../../entities/user.entity';
import {
  SavingsGoal,
  SavingsGoalStatus,
} from '../../entities/savings-goal.entity';
import { SavingsGoalSyncRecord, SyncResult } from '../sync.types';
import { parseClientDate, processRecords } from '../sync.utils';
import {
  assertNonNegativeNumber,
  assertRequiredString,
  assertValidDate,
  normalizeEnum,
} from '../sync.validators';
import { serializeSavingsGoal } from '../sync.serializers';

export async function pushSavingsGoals(
  user: User,
  records: SavingsGoalSyncRecord[],
  em: EntityManager,
  tempIdMap: Map<string, string>,
): Promise<SyncResult[]> {
  const serverIds = records
    .map((record) => record.serverId)
    .filter((id): id is string => Boolean(id) && typeof id === 'string');

  const existingGoals = await em.find(SavingsGoal, {
    id: { $in: serverIds },
    user: user.id,
  });
  const existingMap = new Map(existingGoals.map((g) => [g.id, g]));

  const allExistingWithIds = await em.find(SavingsGoal, {
    id: { $in: serverIds },
  });
  const otherUserMap = new Map(
    allExistingWithIds
      .filter((g) => g.user.id !== user.id)
      .map((g) => [g.id, g]),
  );

  return processRecords('savingsGoal', records, (record) => {
    const result = processSavingsGoalRecord(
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

function processSavingsGoalRecord(
  user: User,
  record: SavingsGoalSyncRecord,
  em: EntityManager,
  existingMap: Map<string, SavingsGoal>,
  otherUserMap: Map<string, SavingsGoal>,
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
      entityType: 'savingsGoal',
      clientId: record.id,
      status: 'deleted',
    };
  }

  if (!record.serverId) {
    assertRequiredString(record.name, 'SavingsGoal.name');
    assertNonNegativeNumber(record.targetAmount, 'SavingsGoal.targetAmount');

    const savingsGoal = new SavingsGoal(
      user,
      record.name as string,
      record.targetAmount as number,
    );
    if (record.currentAmount !== undefined)
      savingsGoal.currentAmount = record.currentAmount;
    if (record.deadline)
      savingsGoal.deadline = new Date(
        record.deadline as string | number | Date,
      );
    if (record.isGeneralBox !== undefined)
      savingsGoal.isGeneralBox = record.isGeneralBox;
    if (record.status) {
      savingsGoal.status = normalizeEnum(
        record.status,
        Object.values(SavingsGoalStatus),
        'SavingsGoal.status',
      ) as SavingsGoalStatus;
    }
    savingsGoal.createdAt = clientCreatedAt;
    savingsGoal.updatedAt = clientUpdatedAt;
    em.persist(savingsGoal);

    return {
      entityType: 'savingsGoal',
      clientId: record.id,
      serverId: savingsGoal.id,
      status: 'created',
      serverRecord: serializeSavingsGoal(savingsGoal),
    };
  }

  if (otherUserMap.has(record.serverId)) {
    throw new Error('SavingsGoal serverId belongs to another user');
  }

  const existing = existingMap.get(record.serverId);

  if (!existing) {
    if (record.isDeleted) {
      return {
        entityType: 'savingsGoal',
        clientId: record.id,
        serverId: record.serverId,
        status: 'deleted',
      };
    }

    assertRequiredString(record.name, 'SavingsGoal.name');
    assertNonNegativeNumber(record.targetAmount, 'SavingsGoal.targetAmount');

    const savingsGoal = new SavingsGoal(
      user,
      record.name as string,
      record.targetAmount as number,
    );
    savingsGoal.id = record.serverId;
    if (record.currentAmount !== undefined)
      savingsGoal.currentAmount = record.currentAmount;
    if (record.deadline)
      savingsGoal.deadline = new Date(
        record.deadline as string | number | Date,
      );
    if (record.isGeneralBox !== undefined)
      savingsGoal.isGeneralBox = record.isGeneralBox;
    if (record.status) {
      savingsGoal.status = normalizeEnum(
        record.status,
        Object.values(SavingsGoalStatus),
        'SavingsGoal.status',
      ) as SavingsGoalStatus;
    }
    savingsGoal.createdAt = clientCreatedAt;
    savingsGoal.updatedAt = clientUpdatedAt;
    em.persist(savingsGoal);

    return {
      entityType: 'savingsGoal',
      clientId: record.id,
      serverId: savingsGoal.id,
      status: 'created',
      serverRecord: serializeSavingsGoal(savingsGoal),
    };
  }

  if (record.isDeleted) {
    existing.deletedAt = clientUpdatedAt;
    existing.updatedAt = clientUpdatedAt;
    return {
      entityType: 'savingsGoal',
      clientId: record.id,
      serverId: existing.id,
      status: 'deleted',
      serverRecord: serializeSavingsGoal(existing),
    };
  }

  const shouldApplyUpdate =
    clientUpdatedAt > existing.updatedAt ||
    (existing.deletedAt && clientUpdatedAt > existing.deletedAt);

  if (shouldApplyUpdate) {
    if (record.targetAmount !== undefined) {
      assertNonNegativeNumber(record.targetAmount, 'SavingsGoal.targetAmount');
    }
    if (record.currentAmount !== undefined) {
      assertNonNegativeNumber(
        record.currentAmount,
        'SavingsGoal.currentAmount',
      );
    }
    if (record.deadline !== undefined) {
      assertValidDate(record.deadline, 'SavingsGoal.deadline');
    }

    em.assign(existing, {
      name: record.name ?? existing.name,
      targetAmount: record.targetAmount ?? existing.targetAmount,
      currentAmount: record.currentAmount ?? existing.currentAmount,
      deadline: record.deadline
        ? new Date(record.deadline as string | number | Date)
        : existing.deadline,
      isGeneralBox: record.isGeneralBox ?? existing.isGeneralBox,
      status: record.status
        ? (normalizeEnum(
            record.status,
            Object.values(SavingsGoalStatus),
            'SavingsGoal.status',
          ) as SavingsGoalStatus)
        : existing.status,
      updatedAt: clientUpdatedAt,
    });

    return {
      entityType: 'savingsGoal',
      clientId: record.id,
      serverId: existing.id,
      status: 'updated',
      serverRecord: serializeSavingsGoal(existing),
    };
  }

  return {
    entityType: 'savingsGoal',
    clientId: record.id,
    serverId: existing.id,
    status: 'conflict_server_wins',
    serverRecord: serializeSavingsGoal(existing),
  };
}
