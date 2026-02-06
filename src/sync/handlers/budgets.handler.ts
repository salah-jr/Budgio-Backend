import { EntityManager } from '@mikro-orm/postgresql';
import { User } from '../../entities/user.entity';
import { MonthlyBudget } from '../../entities/monthly-budget.entity';
import { Category } from '../../entities/category.entity';
import { MonthlyBudgetSyncRecord, SyncResult } from '../sync.types';
import { parseClientDate, processRecords } from '../sync.utils';
import { assertNonNegativeNumber, assertValidDate } from '../sync.validators';
import { serializeBudget } from '../sync.serializers';

export async function pushBudgets(
  user: User,
  records: MonthlyBudgetSyncRecord[],
  em: EntityManager,
  tempIdMap: Map<string, string>,
): Promise<SyncResult[]> {
  const serverIds = records
    .map((record) => record.serverId)
    .filter((id): id is string => Boolean(id) && typeof id === 'string');

  const existingBudgets = await em.find(MonthlyBudget, {
    id: { $in: serverIds },
    user: user.id,
  });
  const existingMap = new Map(existingBudgets.map((b) => [b.id, b]));

  const allExistingWithIds = await em.find(MonthlyBudget, {
    id: { $in: serverIds },
  });
  const otherUserMap = new Map(
    allExistingWithIds
      .filter((b) => b.user.id !== user.id)
      .map((b) => [b.id, b]),
  );

  const categoryIds = new Set<string>();
  const monthsToCheck: Date[] = [];
  for (const record of records) {
    if (record.categoryId) {
      const realId = tempIdMap.get(record.categoryId) || record.categoryId;
      categoryIds.add(realId);
    }
    if (record.month && !record.serverId) {
      monthsToCheck.push(new Date(record.month as string | number | Date));
    }
  }
  const categories = await em.find(Category, {
    id: { $in: [...categoryIds] },
    user: user.id,
  });
  const categoryMap = new Map(categories.map((c) => [c.id, c]));


  const softDeletedBudgets =
    categoryIds.size > 0 && monthsToCheck.length > 0
      ? await em.find(MonthlyBudget, {
        user: user.id,
        category: { $in: [...categoryIds] },
        deletedAt: { $ne: null },
      })
      : [];

  const softDeletedMap = new Map<string, MonthlyBudget>();
  for (const budget of softDeletedBudgets) {
    const monthKey = budget.month.toISOString().slice(0, 7); // "YYYY-MM"
    const key = `${budget.category.id}-${monthKey}`;
    softDeletedMap.set(key, budget);
  }

  return processRecords('budget', records, (record) =>
    Promise.resolve(
      processBudgetRecord(
        user,
        record,
        em,
        existingMap,
        otherUserMap,
        categoryMap,
        tempIdMap,
        softDeletedMap,
      ),
    ),
  );
}

function processBudgetRecord(
  user: User,
  record: MonthlyBudgetSyncRecord,
  em: EntityManager,
  existingMap: Map<string, MonthlyBudget>,
  otherUserMap: Map<string, MonthlyBudget>,
  categoryMap: Map<string, Category>,
  tempIdMap: Map<string, string>,
  softDeletedMap: Map<string, MonthlyBudget>,
): SyncResult {
  const clientUpdatedAt = parseClientDate(record.updatedAt, 'updatedAt');
  if (!clientUpdatedAt) {
    throw new Error('Invalid updatedAt timestamp');
  }
  const clientCreatedAt =
    parseClientDate(record.createdAt ?? record.updatedAt, 'createdAt') ??
    clientUpdatedAt;

  let category: Category | undefined;
  if (record.categoryId) {
    const realId = tempIdMap.get(record.categoryId) || record.categoryId;
    category = categoryMap.get(realId);
    if (!category) {
      throw new Error('Category not found');
    }
  }

  if (!record.serverId && record.isDeleted) {
    return {
      entityType: 'budget',
      clientId: record.id,
      status: 'deleted',
    };
  }

  if (!record.serverId) {
    assertNonNegativeNumber(
      record.allocatedAmount,
      'MonthlyBudget.allocatedAmount',
    );
    assertValidDate(record.month, 'MonthlyBudget.month');

    if (!category) {
      throw new Error('Category not found for budget');
    }


    const budgetMonth = new Date(record.month as string | number | Date);
    const monthKey = budgetMonth.toISOString().slice(0, 7); // "YYYY-MM"
    const softDeleteKey = `${category.id}-${monthKey}`;
    const softDeletedBudget = softDeletedMap.get(softDeleteKey);

    if (softDeletedBudget) {
      em.assign(softDeletedBudget, {
        allocatedAmount: record.allocatedAmount as number,
        currentSpending: record.currentSpending ?? 0,
        deletedAt: undefined,
        updatedAt: clientUpdatedAt,
      });

      return {
        entityType: 'budget',
        clientId: record.id,
        serverId: softDeletedBudget.id,
        status: 'created',
        serverRecord: serializeBudget(softDeletedBudget),
      };
    }

    const budget = new MonthlyBudget(
      user,
      category,
      budgetMonth,
      record.allocatedAmount as number,
    );
    if (record.currentSpending !== undefined) {
      budget.currentSpending = record.currentSpending;
    }
    budget.createdAt = clientCreatedAt;
    budget.updatedAt = clientUpdatedAt;
    em.persist(budget);

    return {
      entityType: 'budget',
      clientId: record.id,
      serverId: budget.id,
      status: 'created',
      serverRecord: serializeBudget(budget),
    };
  }

  if (otherUserMap.has(record.serverId)) {
    throw new Error('Budget serverId belongs to another user');
  }

  const existing = existingMap.get(record.serverId);

  if (!existing) {
    if (record.isDeleted) {
      return {
        entityType: 'budget',
        clientId: record.id,
        serverId: record.serverId,
        status: 'deleted',
      };
    }

    assertNonNegativeNumber(
      record.allocatedAmount,
      'MonthlyBudget.allocatedAmount',
    );
    assertValidDate(record.month, 'MonthlyBudget.month');

    if (!category) {
      throw new Error('Category not found for budget');
    }

    const budget = new MonthlyBudget(
      user,
      category,
      new Date(record.month as string | number | Date),
      record.allocatedAmount as number,
    );
    budget.id = record.serverId;
    if (record.currentSpending !== undefined) {
      budget.currentSpending = record.currentSpending;
    }
    budget.createdAt = clientCreatedAt;
    budget.updatedAt = clientUpdatedAt;
    em.persist(budget);

    return {
      entityType: 'budget',
      clientId: record.id,
      serverId: budget.id,
      status: 'created',
      serverRecord: serializeBudget(budget),
    };
  }

  if (record.isDeleted) {
    existing.deletedAt = clientUpdatedAt;
    existing.updatedAt = clientUpdatedAt;
    return {
      entityType: 'budget',
      clientId: record.id,
      serverId: existing.id,
      status: 'deleted',
      serverRecord: serializeBudget(existing),
    };
  }

  const shouldApplyUpdate =
    clientUpdatedAt > existing.updatedAt ||
    (existing.deletedAt && clientUpdatedAt > existing.deletedAt);

  if (shouldApplyUpdate) {
    if (record.allocatedAmount !== undefined) {
      assertNonNegativeNumber(
        record.allocatedAmount,
        'MonthlyBudget.allocatedAmount',
      );
    }
    if (record.currentSpending !== undefined) {
      assertNonNegativeNumber(
        record.currentSpending,
        'MonthlyBudget.currentSpending',
      );
    }
    if (record.month !== undefined) {
      assertValidDate(record.month, 'MonthlyBudget.month');
    }

    em.assign(existing, {
      allocatedAmount: record.allocatedAmount ?? existing.allocatedAmount,
      currentSpending: record.currentSpending ?? existing.currentSpending,
      month: record.month
        ? new Date(record.month as string | number | Date)
        : existing.month,
      updatedAt: clientUpdatedAt,
    });

    if (category) {
      existing.category = category;
    }

    return {
      entityType: 'budget',
      clientId: record.id,
      serverId: existing.id,
      status: 'updated',
      serverRecord: serializeBudget(existing),
    };
  }

  return {
    entityType: 'budget',
    clientId: record.id,
    serverId: existing.id,
    status: 'conflict_server_wins',
    serverRecord: serializeBudget(existing),
  };
}
