import {
  serializeBudget,
  serializeIncome,
  serializeMonthlyReport,
  serializeSavingsContribution,
  serializeTransaction,
} from './sync.serializers';

describe('sync.serializers date normalization', () => {
  const base = {
    id: 'rec_1',
    createdAt: new Date('2026-02-07T00:00:00.000Z'),
    updatedAt: new Date('2026-02-07T00:00:00.000Z'),
    deletedAt: undefined,
  };

  it('normalizes date-only transaction date to ISO datetime', () => {
    const serialized = serializeTransaction({
      ...base,
      title: 'Lunch',
      amount: 10,
      currency: 'USD',
      date: '2026-02-07',
      type: 'expense',
      source: 'manual',
      description: '',
      category: null,
    } as any);

    expect(serialized.date).toBe('2026-02-07T00:00:00.000Z');
  });

  it('normalizes date-only budget and income month fields', () => {
    const budget = serializeBudget({
      ...base,
      category: { id: 'cat_1' },
      allocatedAmount: 100,
      currentSpending: 0,
      month: '2026-02-01',
    } as any);

    const income = serializeIncome({
      ...base,
      name: 'Salary',
      amount: 1000,
      currency: 'USD',
      month: '2026-02-01',
      notes: '',
    } as any);

    expect(budget.month).toBe('2026-02-01T00:00:00.000Z');
    expect(income.month).toBe('2026-02-01T00:00:00.000Z');
  });

  it('normalizes date-only savings contribution and monthly report dates', () => {
    const contribution = serializeSavingsContribution({
      ...base,
      amount: 100,
      type: 'withdrawal',
      date: '2026-02-07',
      notes: '',
      savingsGoal: { id: 'goal_1' },
    } as any);

    const report = serializeMonthlyReport({
      ...base,
      month: '2026-02-01',
      totalIncome: 1000,
      totalSpent: 500,
      totalSaved: 500,
      spendingBudget: 700,
      categoryBreakdown: [],
      savingsBreakdown: [],
      exceededAmount: 0,
      unallocatedCash: 0,
      viewedAt: '2026-02-07',
    } as any);

    expect(contribution.date).toBe('2026-02-07T00:00:00.000Z');
    expect(report.month).toBe('2026-02-01T00:00:00.000Z');
    expect(report.viewedAt).toBe('2026-02-07T00:00:00.000Z');
  });

  it('throws for invalid required date fields', () => {
    expect(() =>
      serializeSavingsContribution({
        ...base,
        amount: 100,
        type: 'contribution',
        date: 'not-a-date',
        savingsGoal: { id: 'goal_1' },
      } as any),
    ).toThrow(/Invalid SavingsContribution\.date/);
  });
});
