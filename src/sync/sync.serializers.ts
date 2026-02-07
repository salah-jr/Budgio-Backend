import { Category } from '../entities/category.entity';
import { Transaction } from '../entities/transaction.entity';
import { MonthlyBudget } from '../entities/monthly-budget.entity';
import { Income } from '../entities/income.entity';
import { SavingsGoal } from '../entities/savings-goal.entity';
import { SavingsContribution } from '../entities/savings-contribution.entity';
import { MonthlyReport } from '../entities/monthly-report.entity';
import { ChatSession } from '../entities/chat-session.entity';
import { ChatMessage } from '../entities/chat-message.entity';
import {
  CategorySyncRecord,
  ChatMessageSyncRecord,
  ChatSessionSyncRecord,
  IncomeSyncRecord,
  MonthlyBudgetSyncRecord,
  MonthlyReportSyncRecord,
  SavingsContributionSyncRecord,
  SavingsGoalSyncRecord,
  TransactionSyncRecord,
} from './sync.types';

const toIso = (
  value: Date | string | null | undefined,
): string | null | undefined => {
  if (value == null) return value;
  if (value instanceof Date) return value.toISOString();

  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }

  return undefined;
};

const requiredIso = (field: string, value: Date | string): string => {
  const normalized = toIso(value);
  if (!normalized) {
    throw new Error(`Invalid ${field} while serializing sync payload`);
  }
  return normalized;
};

const toArray = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : [];

const baseRecord = (entity: {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}) => ({
  id: entity.id,
  serverId: entity.id,
  createdAt: requiredIso('BaseEntity.createdAt', entity.createdAt),
  updatedAt: requiredIso('BaseEntity.updatedAt', entity.updatedAt),
  isDeleted: entity.deletedAt != null,
  deletedAt: toIso(entity.deletedAt),
});

export const serializeCategory = (category: Category): CategorySyncRecord => ({
  ...baseRecord(category),
  name: category.name,
  icon: category.icon,
  color: category.color,
  displayOrder: category.displayOrder,
  isDefault: category.isDefault,
});

export const serializeTransaction = (
  transaction: Transaction,
): TransactionSyncRecord => ({
  ...baseRecord(transaction),
  title: transaction.title,
  amount: transaction.amount,
  currency: transaction.currency,
  date: requiredIso('Transaction.date', transaction.date as unknown as Date | string),
  type: transaction.type,
  source: transaction.source,
  description: transaction.description,
  categoryId: transaction.category?.id ?? null,
});

export const serializeBudget = (
  budget: MonthlyBudget,
): MonthlyBudgetSyncRecord => ({
  ...baseRecord(budget),
  categoryId: budget.category?.id ?? null,
  allocatedAmount: budget.allocatedAmount,
  currentSpending: budget.currentSpending,
  month: requiredIso('MonthlyBudget.month', budget.month as unknown as Date | string),
});

export const serializeIncome = (income: Income): IncomeSyncRecord => ({
  ...baseRecord(income),
  name: income.name,
  amount: income.amount,
  currency: income.currency,
  month: requiredIso('Income.month', income.month as unknown as Date | string),
  notes: income.notes,
});

export const serializeSavingsGoal = (
  goal: SavingsGoal,
): SavingsGoalSyncRecord => ({
  ...baseRecord(goal),
  name: goal.name,
  targetAmount: goal.targetAmount,
  currentAmount: goal.currentAmount,
  deadline: toIso(goal.deadline as unknown as Date | string | null | undefined) ?? undefined,
  status: goal.status,
  isGeneralBox: goal.isGeneralBox,
});

export const serializeSavingsContribution = (
  contribution: SavingsContribution,
): SavingsContributionSyncRecord => {
  return {
    ...baseRecord(contribution),
    amount: contribution.amount,
    type: contribution.type,
    date: requiredIso(
      'SavingsContribution.date',
      contribution.date as unknown as Date | string,
    ),
    notes: contribution.notes,
    savingsGoalId: contribution.savingsGoal?.id ?? null,
  };
};

export const serializeMonthlyReport = (
  report: MonthlyReport,
): MonthlyReportSyncRecord => ({
  ...baseRecord(report),
  month: requiredIso('MonthlyReport.month', report.month as unknown as Date | string),
  totalIncome: report.totalIncome,
  totalSpent: report.totalSpent,
  totalSaved: report.totalSaved,
  spendingBudget: report.spendingBudget,
  categoryBreakdown: toArray(report.categoryBreakdown),
  savingsBreakdown: toArray(report.savingsBreakdown),
  exceededAmount: report.exceededAmount,
  unallocatedCash: report.unallocatedCash,
  viewedAt: toIso(report.viewedAt as unknown as Date | string | null | undefined) ?? null,
});

export const serializeChatSession = (
  session: ChatSession,
): ChatSessionSyncRecord => ({
  ...baseRecord(session),
  title: session.title,
});

export const serializeChatMessage = (
  message: ChatMessage,
): ChatMessageSyncRecord => ({
  ...baseRecord(message),
  role: message.role,
  content: message.content,
  tokensUsed: message.tokensUsed ?? 0,
  sessionId: message.session?.id ?? '',
});
