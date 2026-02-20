import { EntityManager } from '@mikro-orm/postgresql';
import { User } from '../../entities/user.entity';
import {
  Transaction,
  TransactionSource,
  TransactionType,
} from '../../entities/transaction.entity';
import { Category } from '../../entities/category.entity';
import { SavingsGoal } from '../../entities/savings-goal.entity';
import { SyncResult, TransactionSyncRecord } from '../sync.types';
import { parseClientDate, processRecords } from '../sync.utils';
import {
  assertNonNegativeNumber,
  assertRequiredString,
  assertValidDate,
  normalizeEnum,
} from '../sync.validators';
import { serializeTransaction } from '../sync.serializers';

export async function pushTransactions(
  user: User,
  records: TransactionSyncRecord[],
  em: EntityManager,
  tempIdMap: Map<string, string>,
): Promise<SyncResult[]> {
  const serverIds = records
    .map((record) => record.serverId)
    .filter((id): id is string => Boolean(id) && typeof id === 'string');

  const existingTransactions = await em.find(Transaction, {
    id: { $in: serverIds },
    user: user.id,
  });
  const existingMap = new Map(existingTransactions.map((t) => [t.id, t]));

  const allExistingWithIds = await em.find(Transaction, {
    id: { $in: serverIds },
  });
  const otherUserMap = new Map(
    allExistingWithIds
      .filter((t) => t.user.id !== user.id)
      .map((t) => [t.id, t]),
  );

  const categoryIds = new Set<string>();
  for (const record of records) {
    if (record.categoryId) {
      const realId = tempIdMap.get(record.categoryId) || record.categoryId;
      categoryIds.add(realId);
    }
  }

  const categories = await em.find(Category, {
    id: { $in: [...categoryIds] },
    user: user.id,
  });
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  // Resolve savingsGoal IDs
  const savingsGoalIds = new Set<string>();
  for (const record of records) {
    if (record.savingsGoalId) {
      const realId = tempIdMap.get(record.savingsGoalId) || record.savingsGoalId;
      savingsGoalIds.add(realId);
    }
  }

  const savingsGoals = savingsGoalIds.size
    ? await em.find(SavingsGoal, {
        id: { $in: [...savingsGoalIds] },
        user: user.id,
      })
    : [];
  const savingsGoalMap = new Map(savingsGoals.map((g) => [g.id, g]));

  return processRecords('transaction', records, (record) =>
    Promise.resolve(
      processTransactionRecord(
        user,
        record,
        em,
        existingMap,
        otherUserMap,
        categoryMap,
        savingsGoalMap,
        tempIdMap,
      ),
    ),
  );
}

function processTransactionRecord(
  user: User,
  record: TransactionSyncRecord,
  em: EntityManager,
  existingMap: Map<string, Transaction>,
  otherUserMap: Map<string, Transaction>,
  categoryMap: Map<string, Category>,
  savingsGoalMap: Map<string, SavingsGoal>,
  tempIdMap: Map<string, string>,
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
      entityType: 'transaction',
      clientId: record.id,
      status: 'deleted',
    };
  }

  let category: Category | undefined;
  if (record.categoryId) {
    const realCategoryId =
      tempIdMap.get(record.categoryId) || record.categoryId;
    category = categoryMap.get(realCategoryId);
    if (!category) {
      throw new Error('Category not found');
    }
  }

  let savingsGoal: SavingsGoal | undefined;
  if (record.savingsGoalId) {
    const realGoalId = tempIdMap.get(record.savingsGoalId) || record.savingsGoalId;
    savingsGoal = savingsGoalMap.get(realGoalId);
  }

  if (!record.serverId) {
    assertRequiredString(record.title, 'Transaction.title');
    assertNonNegativeNumber(record.amount, 'Transaction.amount');
    assertValidDate(record.date, 'Transaction.date');

    const normalizedType = record.type
      ? normalizeEnum(
          record.type,
          Object.values(TransactionType),
          'Transaction.type',
        )
      : TransactionType.EXPENSE;
    const normalizedSource = record.source
      ? normalizeEnum(
          record.source,
          Object.values(TransactionSource),
          'Transaction.source',
        )
      : TransactionSource.MANUAL;

    const transaction = new Transaction(
      user,
      normalizedType as TransactionType,
      record.title as string,
      record.amount as number,
      record.currency || user.defaultCurrency,
      new Date(record.date as string | number | Date),
      normalizedSource as TransactionSource,
    );
    if (record.description) transaction.description = record.description;
    if (record.metadata) transaction.metadata = record.metadata;
    if (category) transaction.category = category;
    if (savingsGoal) transaction.savingsGoal = savingsGoal;
    transaction.createdAt = clientCreatedAt;
    transaction.updatedAt = clientUpdatedAt;

    em.persist(transaction);

    return {
      entityType: 'transaction',
      clientId: record.id,
      serverId: transaction.id,
      status: 'created',
      serverRecord: serializeTransaction(transaction),
    };
  }

  if (otherUserMap.has(record.serverId)) {
    throw new Error('Transaction serverId belongs to another user');
  }

  const existing = existingMap.get(record.serverId);

  if (!existing) {
    if (record.isDeleted) {
      return {
        entityType: 'transaction',
        clientId: record.id,
        serverId: record.serverId,
        status: 'deleted',
      };
    }

    assertRequiredString(record.title, 'Transaction.title');
    assertNonNegativeNumber(record.amount, 'Transaction.amount');
    assertValidDate(record.date, 'Transaction.date');

    const normalizedType = record.type
      ? normalizeEnum(
          record.type,
          Object.values(TransactionType),
          'Transaction.type',
        )
      : TransactionType.EXPENSE;
    const normalizedSource = record.source
      ? normalizeEnum(
          record.source,
          Object.values(TransactionSource),
          'Transaction.source',
        )
      : TransactionSource.MANUAL;

    const transaction = new Transaction(
      user,
      normalizedType as TransactionType,
      record.title as string,
      record.amount as number,
      record.currency || user.defaultCurrency,
      new Date(record.date as string | number | Date),
      normalizedSource as TransactionSource,
    );
    transaction.id = record.serverId;
    if (record.description) transaction.description = record.description;
    if (record.metadata) transaction.metadata = record.metadata;
    if (category) transaction.category = category;
    if (savingsGoal) transaction.savingsGoal = savingsGoal;
    transaction.createdAt = clientCreatedAt;
    transaction.updatedAt = clientUpdatedAt;

    em.persist(transaction);

    return {
      entityType: 'transaction',
      clientId: record.id,
      serverId: transaction.id,
      status: 'created',
      serverRecord: serializeTransaction(transaction),
    };
  }

  // Savings-linked transactions are immutable from regular edit/delete flows
  if (existing.savingsGoal) {
    if (record.isDeleted) {
      // Allow soft-delete from goal deletion cascade (server-side), but reject
      // client-initiated deletes of savings-linked transactions
      return {
        entityType: 'transaction',
        clientId: record.id,
        serverId: existing.id,
        status: 'conflict_server_wins',
        serverRecord: serializeTransaction(existing),
      };
    }

    return {
      entityType: 'transaction',
      clientId: record.id,
      serverId: existing.id,
      status: 'conflict_server_wins',
      serverRecord: serializeTransaction(existing),
    };
  }

  if (record.isDeleted) {
    existing.deletedAt = clientUpdatedAt;
    existing.updatedAt = clientUpdatedAt;
    return {
      entityType: 'transaction',
      clientId: record.id,
      serverId: existing.id,
      status: 'deleted',
      serverRecord: serializeTransaction(existing),
    };
  }

  const shouldApplyUpdate =
    clientUpdatedAt > existing.updatedAt ||
    (existing.deletedAt && clientUpdatedAt > existing.deletedAt);

  if (shouldApplyUpdate) {
    if (record.amount !== undefined) {
      assertNonNegativeNumber(record.amount, 'Transaction.amount');
    }
    if (record.date !== undefined) {
      assertValidDate(record.date, 'Transaction.date');
    }
    if (record.type !== undefined) {
      normalizeEnum(
        record.type,
        Object.values(TransactionType),
        'Transaction.type',
      );
    }
    if (record.source !== undefined) {
      normalizeEnum(
        record.source,
        Object.values(TransactionSource),
        'Transaction.source',
      );
    }

    const updateData: Partial<Transaction> = {
      type: record.type
        ? (normalizeEnum(
            record.type,
            Object.values(TransactionType),
            'Transaction.type',
          ) as TransactionType)
        : existing.type,
      title: record.title ?? existing.title,
      amount: record.amount ?? existing.amount,
      currency: record.currency ?? existing.currency,
      date: record.date
        ? new Date(record.date as string | number | Date)
        : existing.date,
      source: record.source
        ? (normalizeEnum(
            record.source,
            Object.values(TransactionSource),
            'Transaction.source',
          ) as TransactionSource)
        : existing.source,
      description: record.description ?? existing.description,
      metadata: record.metadata ?? existing.metadata,
      updatedAt: clientUpdatedAt,
    };

    em.assign(existing, updateData);

    if (record.categoryId !== undefined) {
      if (category) {
        existing.category = category;
      } else if (record.categoryId === null) {
        existing.category = undefined;
      }
    }

    return {
      entityType: 'transaction',
      clientId: record.id,
      serverId: existing.id,
      status: 'updated',
      serverRecord: serializeTransaction(existing),
    };
  }

  return {
    entityType: 'transaction',
    clientId: record.id,
    serverId: existing.id,
    status: 'conflict_server_wins',
    serverRecord: serializeTransaction(existing),
  };
}
