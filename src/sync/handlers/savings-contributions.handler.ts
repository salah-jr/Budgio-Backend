import { EntityManager } from '@mikro-orm/postgresql';
import { User } from '../../entities/user.entity';
import {
  ContributionType,
  SavingsContribution,
} from '../../entities/savings-contribution.entity';
import { SavingsGoal } from '../../entities/savings-goal.entity';
import { SavingsContributionSyncRecord, SyncResult } from '../sync.types';
import { parseClientDate, processRecords } from '../sync.utils';
import {
  assertNonNegativeNumber,
  assertValidDate,
  normalizeEnum,
} from '../sync.validators';
import { serializeSavingsContribution } from '../sync.serializers';

const UUID_V4_OR_V1_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value: string): boolean {
  return UUID_V4_OR_V1_REGEX.test(value);
}

export async function pushSavingsContributions(
  user: User,
  records: SavingsContributionSyncRecord[],
  em: EntityManager,
  tempIdMap: Map<string, string>,
): Promise<SyncResult[]> {
  const serverIds = records
    .map((record) => record.serverId)
    .filter(
      (id): id is string =>
        Boolean(id) && typeof id === 'string' && isUuid(id),
    );

  const existingContributions = await em.find(SavingsContribution, {
    id: { $in: serverIds },
    savingsGoal: { user: user.id },
  });
  const existingMap = new Map(existingContributions.map((c) => [c.id, c]));

  const allExistingWithIds = await em.find(
    SavingsContribution,
    {
      id: { $in: serverIds },
    },
    { populate: ['savingsGoal'] },
  );
  const otherUserMap = new Map(
    allExistingWithIds
      .filter((c) => c.savingsGoal.user.id !== user.id)
      .map((c) => [c.id, c]),
  );

  const goalIds = new Set<string>();
  for (const record of records) {
    if (record.savingsGoalId) {
      const realId =
        tempIdMap.get(record.savingsGoalId) || record.savingsGoalId;
      if (isUuid(realId)) {
        goalIds.add(realId);
      }
    }
  }
  const goals = await em.find(SavingsGoal, {
    id: { $in: [...goalIds] },
    user: user.id,
  });
  const goalMap = new Map(goals.map((g) => [g.id, g]));

  return processRecords('savingsContribution', records, (record) =>
    Promise.resolve(
      processSavingsContributionRecord(
        user,
        record,
        em,
        existingMap,
        otherUserMap,
        goalMap,
        tempIdMap,
      ),
    ),
  );
}

function processSavingsContributionRecord(
  user: User,
  record: SavingsContributionSyncRecord,
  em: EntityManager,
  existingMap: Map<string, SavingsContribution>,
  otherUserMap: Map<string, SavingsContribution>,
  goalMap: Map<string, SavingsGoal>,
  tempIdMap: Map<string, string>,
): SyncResult {
  const clientUpdatedAt = parseClientDate(record.updatedAt, 'updatedAt');
  if (!clientUpdatedAt) {
    throw new Error('Invalid updatedAt timestamp');
  }
  const clientCreatedAt =
    parseClientDate(record.createdAt ?? record.updatedAt, 'createdAt') ??
    clientUpdatedAt;

  let savingsGoal: SavingsGoal | undefined;
  if (record.savingsGoalId) {
    const realId = tempIdMap.get(record.savingsGoalId) || record.savingsGoalId;
    savingsGoal = goalMap.get(realId);
  }

  if (!record.serverId && record.isDeleted) {
    return {
      entityType: 'savingsContribution',
      clientId: record.id,
      status: 'deleted',
    };
  }

  if (!record.serverId) {
    assertNonNegativeNumber(record.amount, 'SavingsContribution.amount');
    assertValidDate(record.date, 'SavingsContribution.date');

    if (!savingsGoal) {
      throw new Error('Savings goal not found for contribution');
    }

    const contribution = new SavingsContribution(
      user,
      savingsGoal,
      record.amount as number,
      (record.type
        ? normalizeEnum(
            record.type,
            Object.values(ContributionType),
            'SavingsContribution.type',
          )
        : ContributionType.CONTRIBUTION) as ContributionType,
      new Date(record.date as string | number | Date),
    );
    if (record.notes) contribution.notes = record.notes;
    contribution.createdAt = clientCreatedAt;
    contribution.updatedAt = clientUpdatedAt;
    em.persist(contribution);

    return {
      entityType: 'savingsContribution',
      clientId: record.id,
      serverId: contribution.id,
      status: 'created',
      serverRecord: serializeSavingsContribution(contribution),
    };
  }

  if (otherUserMap.has(record.serverId)) {
    throw new Error('SavingsContribution serverId belongs to another user');
  }

  const existing = existingMap.get(record.serverId);

  if (!existing) {
    if (record.isDeleted) {
      return {
        entityType: 'savingsContribution',
        clientId: record.id,
        serverId: record.serverId,
        status: 'deleted',
      };
    }

    assertNonNegativeNumber(record.amount, 'SavingsContribution.amount');
    assertValidDate(record.date, 'SavingsContribution.date');

    if (!savingsGoal) {
      throw new Error('Savings goal not found for contribution');
    }

    const contribution = new SavingsContribution(
      user,
      savingsGoal,
      record.amount as number,
      (record.type
        ? normalizeEnum(
            record.type,
            Object.values(ContributionType),
            'SavingsContribution.type',
          )
        : ContributionType.CONTRIBUTION) as ContributionType,
      new Date(record.date as string | number | Date),
    );
    contribution.id = record.serverId;
    if (record.notes) contribution.notes = record.notes;
    contribution.createdAt = clientCreatedAt;
    contribution.updatedAt = clientUpdatedAt;
    em.persist(contribution);

    return {
      entityType: 'savingsContribution',
      clientId: record.id,
      serverId: contribution.id,
      status: 'created',
      serverRecord: serializeSavingsContribution(contribution),
    };
  }

  if (record.isDeleted) {
    existing.deletedAt = clientUpdatedAt;
    existing.updatedAt = clientUpdatedAt;
    return {
      entityType: 'savingsContribution',
      clientId: record.id,
      serverId: existing.id,
      status: 'deleted',
      serverRecord: serializeSavingsContribution(existing),
    };
  }

  const shouldApplyUpdate =
    clientUpdatedAt > existing.updatedAt ||
    (existing.deletedAt && clientUpdatedAt > existing.deletedAt);

  if (shouldApplyUpdate) {
    if (record.amount !== undefined) {
      assertNonNegativeNumber(record.amount, 'SavingsContribution.amount');
    }
    if (record.date !== undefined) {
      assertValidDate(record.date, 'SavingsContribution.date');
    }
    if (record.type !== undefined) {
      normalizeEnum(
        record.type,
        Object.values(ContributionType),
        'SavingsContribution.type',
      );
    }

    em.assign(existing, {
      amount: record.amount ?? existing.amount,
      type: record.type
        ? (normalizeEnum(
            record.type,
            Object.values(ContributionType),
            'SavingsContribution.type',
          ) as ContributionType)
        : existing.type,
      date: record.date
        ? new Date(record.date as string | number | Date)
        : existing.date,
      notes: record.notes ?? existing.notes,
      updatedAt: clientUpdatedAt,
    });

    if (savingsGoal) {
      existing.savingsGoal = savingsGoal;
    }

    return {
      entityType: 'savingsContribution',
      clientId: record.id,
      serverId: existing.id,
      status: 'updated',
      serverRecord: serializeSavingsContribution(existing),
    };
  }

  return {
    entityType: 'savingsContribution',
    clientId: record.id,
    serverId: existing.id,
    status: 'conflict_server_wins',
    serverRecord: serializeSavingsContribution(existing),
  };
}
