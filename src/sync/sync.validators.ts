export function assertRequiredString(value: unknown, field: string) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Missing or invalid ${field}`);
  }
}

export function assertRequiredNumber(value: unknown, field: string) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new Error(`Missing or invalid ${field}`);
  }
}

export function assertNonNegativeNumber(value: unknown, field: string) {
  assertRequiredNumber(value, field);
  if ((value as number) < 0) {
    throw new Error(`Invalid ${field}`);
  }
}

export function assertValidDate(value: unknown, field: string) {
  const date = new Date(value as string | number | Date);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid ${field}`);
  }
}

export function normalizeEnum(
  value: unknown,
  allowed: string[],
  field: string,
): string {
  if (typeof value !== 'string') {
    throw new Error(`Invalid ${field}`);
  }
  const normalized = value.toLowerCase();
  if (!allowed.includes(normalized)) {
    throw new Error(`Invalid ${field}`);
  }
  return normalized;
}
