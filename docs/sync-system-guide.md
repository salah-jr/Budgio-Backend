# Backend Sync System Guide

This document explains the current sync implementation in `backend/src/sync` so you can safely maintain and extend it without depending on AI.

## 1. What the sync system does

The sync API is built for offline-first clients. Clients:

1. Push local changes (`POST /api/sync/push`)
2. Pull server changes (`GET /api/sync/pull`)
3. Store `pulledAt` and use it as next `lastPulledAt`

Current synced entity groups:

- `categories`
- `transactions`
- `budgets`
- `income`
- `savingsGoals`
- `monthlyReports` (pull only)
- `chatSessions` (pull only)
- `chatMessages` (pull only)

## 2. Where the code lives

- Controller: `backend/src/sync/sync.controller.ts`
- Service orchestration: `backend/src/sync/sync.service.ts`
- DTOs: `backend/src/sync/dto/*`
- Shared sync types: `backend/src/sync/sync.types.ts`
- Validation helpers: `backend/src/sync/sync.validators.ts`
- Generic utilities: `backend/src/sync/sync.utils.ts`
- Entity serializers: `backend/src/sync/sync.serializers.ts`
- Push handlers (per entity): `backend/src/sync/handlers/*.handler.ts`
- Tests: `backend/src/sync/**/*.spec.ts`

## 3. Auth + request requirements

All sync endpoints require auth guard:

- `@UseGuards(AuthGuard)` + `@ApiBearerAuth()` in `sync.controller.ts`
- Bearer token is validated in `backend/src/auth/auth.guard.ts`

Global API behavior from `backend/src/main.ts`:

- Global prefix: `api`
- Versioning via header `X-API-Version`
- ValidationPipe with `whitelist`, `forbidNonWhitelisted`, `transform`

So client requests should include:

- `Authorization: Bearer <jwt>`
- `X-API-Version: 1.0` (or your configured version)

## 4. API endpoints and payloads

## 4.1 Pull

`GET /api/sync/pull?lastPulledAt=<ISO_DATE>`

- `lastPulledAt` is optional (`SyncPullDto`)
- if missing, service uses 2-year default window

Response (`SyncPullResponse`) includes arrays + `pulledAt` timestamp.

## 4.2 Push

`POST /api/sync/push`

Body (`SyncPushDto`) can include any subset of:

- `categories`
- `transactions`
- `budgets`
- `income`
- `savingsGoals`

Response:

- `{ results: SyncPushResult[] }`
- one result per input record

Result statuses (`SyncResultStatus`):

- `created`
- `updated`
- `deleted`
- `conflict_server_wins`
- `error`

## 5. Core data contract

All sync records follow `BaseSyncRecord`:

- `id`: client record id (may be temporary local id)
- `serverId`: server UUID when known
- `createdAt`
- `updatedAt`
- `isDeleted`
- `deletedAt`

Rules:

1. For new local records, send `serverId: null` or omit.
2. For existing synced records, send `serverId`.
3. Deletion is soft delete (`isDeleted: true`).
4. Conflict resolution is timestamp based (`updatedAt`).

## 6. Pull flow in detail

Implemented in `SyncService.pullChanges`.

1. Compute `twoYearsAgo`
2. `sinceDate = lastPulledAt || twoYearsAgo`
3. Query each synced repository in parallel (`Promise.all`)
4. Filter by:
   - `updatedAt >= sinceDate`
   - plus date window for date-based entities (`date`/`month >= twoYearsAgo`)
5. Serialize entities via `sync.serializers.ts`
6. Return serialized arrays and `pulledAt: new Date()`

Important: `pullChanges` currently returns soft-deleted records too (they are serialized with `isDeleted` derived from `deletedAt`).

## 7. Push flow in detail

Implemented in `SyncService.pushChanges`.

Processing order:

1. `categories`
2. `savingsGoals`
3. `transactions`
4. `budgets`
5. `income`

Each entity group is processed in its own DB transaction:

- `this.em.transactional(async (em) => handler(...))`

Why order matters:

- Transactions may reference categories and savings goals.
- Earlier created records may still have temporary client IDs.
- `tempIdMap` maps local temp IDs -> real server IDs across handlers.

## 8. `tempIdMap` behavior

`tempIdMap` exists in `pushChanges` and is shared across handlers.

When a new category or savings goal is created, handlers do:

- `tempIdMap.set(record.id, createdServerId)`

Then transaction/budget handlers resolve references:

- `realId = tempIdMap.get(record.categoryId) || record.categoryId`
- same pattern for `savingsGoalId`

This allows a single push batch that creates related records in one request.

## 9. Conflict resolution logic

Pattern in all handlers:

1. Parse `clientUpdatedAt` from incoming `updatedAt`
2. Load existing server record (if `serverId` provided)
3. If server record exists, compare timestamps
4. Update only if client is newer:
   - `clientUpdatedAt > existing.updatedAt`
   - or existing was deleted and client update is newer than delete timestamp
5. Otherwise return `conflict_server_wins` with `serverRecord`

This is a last-write-wins policy using server/client timestamps.

## 10. Delete semantics

Soft delete only:

- handlers set `existing.deletedAt = clientUpdatedAt`
- also set `existing.updatedAt = clientUpdatedAt`

Special case:

- If payload is delete-only and no `serverId` (never synced), handler returns `deleted` without creating anything.

## 11. Ownership/security checks

Every handler prevents cross-user id injection:

1. Query matching `serverId`s for current user (`existingMap`)
2. Query same `serverId`s globally (`otherUserMap`)
3. If `serverId` exists but belongs to another user -> throw error

Error becomes `status: 'error'` result for that record.

## 12. Per-entity push behavior

## 12.1 Categories (`categories.handler.ts`)

Validations for non-deleted creates/updates:

- `name` required string
- `icon` required string
- `color` required string

Behavior:

- create when `serverId` missing
- create with exact `serverId` when provided but not found (orphan recovery)
- update if client newer
- soft-delete if `isDeleted`
- on stale update -> `conflict_server_wins`

## 12.2 Savings Goals (`savings-goals.handler.ts`)

Validations:

- `name` required on create/orphan create
- `targetAmount` non-negative
- optional `currentAmount` non-negative
- optional `deadline` valid date
- optional `status` normalized and validated against enum

Behavior mirrors categories for create/update/delete/conflict/orphan recovery.

## 12.3 Transactions (`transactions.handler.ts`)

Validations on create/orphan create:

- `title` required
- `amount` non-negative
- `date` valid
- optional enum checks for `type` and `source`

Defaults:

- `type` defaults to `expense`
- `source` defaults to `manual`
- `currency` defaults to `user.defaultCurrency`

Relations:

- `categoryId` resolved via `tempIdMap` then loaded from DB
- missing category -> error
- `savingsGoalId` also resolved via `tempIdMap`

Critical business rule:

- If existing transaction is linked to a savings goal (`existing.savingsGoal`), client edits/deletes are rejected as `conflict_server_wins`.

Category removal behavior:

- If `categoryId` is explicitly `null`, category relation is cleared.

## 12.4 Budgets (`budgets.handler.ts`)

Validations:

- `allocatedAmount` non-negative
- `currentSpending` non-negative if provided
- `month` valid date
- category must resolve and exist

Behavior:

- create/update/delete/conflict like others
- supports temp category ID resolution

Important special behavior:

- Reactivates soft-deleted budget for same `(category, YYYY-MM)` instead of creating duplicate.
- Uses `softDeletedMap` keyed by `<categoryId>-<YYYY-MM>`.

This aligns with the partial unique index on active budgets.

## 12.5 Income (`income.handler.ts`)

Validations:

- `name` required
- `amount` non-negative
- `month` valid date

Defaults:

- `currency` falls back to `user.defaultCurrency`

Behavior follows standard create/update/delete/conflict/orphan recovery pattern.

## 13. Serializer behavior and date normalization

Serializers are the server->client contract.

Highlights from `sync.serializers.ts`:

- `baseRecord` sets `serverId = id`
- `isDeleted` is derived from `deletedAt != null`
- required dates use `requiredIso(...)` and throw on invalid values
- optional dates use `toIso(...)`
- date-only values are normalized to full ISO (UTC) strings

Covered by tests in `sync.serializers.spec.ts`.

## 14. Error handling model

`processRecords(...)` wraps each record processing in `try/catch`.

If a record throws, the response still returns a result entry with:

- `status: 'error'`
- `clientId`
- `serverId` (if available)
- `error` message

So push is partially successful by design; one bad record does not fail the entire batch.

## 15. Practical client sync cycle

Recommended cycle:

1. Queue local changes with `updatedAt` set to local write time.
2. Push queued changes (`/sync/push`).
3. For each `created` result, replace local temp id with returned `serverId`.
4. For `conflict_server_wins`, overwrite local record with returned `serverRecord`.
5. Pull latest changes (`/sync/pull?lastPulledAt=<lastPulledAt>`).
6. Merge into local DB.
7. Store `pulledAt` as next `lastPulledAt`.

## 16. Example push payload

```json
{
  "categories": [
    {
      "id": "temp_cat_1",
      "serverId": null,
      "createdAt": "2026-02-22T10:00:00.000Z",
      "updatedAt": "2026-02-22T10:00:00.000Z",
      "isDeleted": false,
      "name": "Groceries",
      "icon": "shopping-cart",
      "color": "#22c55e",
      "displayOrder": 1,
      "isDefault": false
    }
  ],
  "transactions": [
    {
      "id": "temp_txn_1",
      "serverId": null,
      "createdAt": "2026-02-22T10:05:00.000Z",
      "updatedAt": "2026-02-22T10:05:00.000Z",
      "isDeleted": false,
      "title": "Walmart",
      "amount": 45.5,
      "currency": "USD",
      "date": "2026-02-22",
      "type": "expense",
      "source": "manual",
      "categoryId": "temp_cat_1"
    }
  ]
}
```

This works because category is created first and transaction resolves `temp_cat_1` through `tempIdMap`.

## 17. How to add a new synced entity

Use this checklist.

1. Add entity sync type in `sync.types.ts`.
2. Add array field to `SyncPushDto` and/or `SyncPullResponse`.
3. Add serializer in `sync.serializers.ts`.
4. Create `handlers/<entity>.handler.ts` with:
   - ownership checks
   - validations
   - delete handling
   - conflict handling
   - create/orphan-recreate behavior
5. Wire handler call into `SyncService.pushChanges` in correct order.
6. Add pull query in `SyncService.pullChanges`.
7. Add tests for create/update/delete/conflict/errors.
8. Add migration/indexes if uniqueness or lookup performance needs change.

## 18. When changing conflict behavior

If you change from timestamp-based LWW, update all of:

- handler logic in each `process*Record`
- client merge logic
- tests asserting `conflict_server_wins`

Do not mix strategies per entity unless you intentionally design that complexity.

## 19. High-risk areas to modify carefully

1. Handler execution order in `SyncService.pushChanges` (can break relation resolution).
2. `tempIdMap` mapping and usage.
3. Date parsing/normalization (timezone bugs).
4. Soft-delete reactivation in budgets (prevents duplicates).
5. Savings-linked transaction immutability rule.

## 20. Testing commands

From `backend` folder:

```bash
npm test -- --runInBand src/sync/sync.service.spec.ts
npm test -- --runInBand src/sync/sync.serializers.spec.ts
npm test -- --runInBand src/sync/handlers/categories.handler.spec.ts src/sync/handlers/savings-goals.handler.spec.ts src/sync/handlers/transactions.handler.spec.ts src/sync/handlers/budgets.handler.spec.ts src/sync/handlers/income.handler.spec.ts
```

If you change sync semantics, run all sync tests, not just one file.

## 21. Optional debug tooling

`backend/src/sync/sync-debug.util.ts` contains:

- request/result logging (`SYNC_DEBUG=true`)
- validation helper for push payloads
- curl command generator for manual testing

It is not currently wired into `SyncService` by default; you can import and use it during troubleshooting.

## 22. Current limitations / design notes

1. `monthlyReports`, `chatSessions`, `chatMessages` are pull-only in current implementation.
2. Push endpoint processes each record independently and allows partial success.
3. Timestamps are trusted from client; severe clock skew can cause unexpected conflicts.
4. Conflict strategy is simple and predictable, but not field-level merge.

---

If you maintain this guide, update it whenever you change:

- entity sync fields,
- processing order,
- conflict rules,
- or relation resolution behavior.
