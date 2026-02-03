import {
  BaseSyncRecord,
  DateLike,
  SyncEntityType,
  SyncResult,
} from './sync.types';

export async function processRecords<TRecord extends BaseSyncRecord>(
  entityType: SyncEntityType,
  records: TRecord[],
  processor: (record: TRecord) => Promise<SyncResult>,
): Promise<SyncResult[]> {
  const results: SyncResult[] = [];

  for (const record of records) {
    try {
      results.push(await processor(record));
    } catch (error) {
      results.push({
        entityType,
        clientId: record.id,
        serverId: record.serverId ?? undefined,
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  return results;
}

export function parseClientDate(
  value: DateLike | null | undefined,
  fieldName: string,
): Date | null {
  if (value == null) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid ${fieldName} timestamp`);
  }
  return date;
}
