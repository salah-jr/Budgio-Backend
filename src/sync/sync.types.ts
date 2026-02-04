export type TransactionType = 'expense' | 'income';
export type TransactionSource = 'manual' | 'voice' | 'receipt' | 'sms';
export type SavingsGoalStatus = 'active' | 'completed' | 'paused';
export type ContributionType = 'contribution' | 'withdrawal';

export type SyncResultStatus =
  | 'created'
  | 'updated'
  | 'conflict_server_wins'
  | 'deleted'
  | 'error';

export type SyncEntityType =
  | 'category'
  | 'transaction'
  | 'budget'
  | 'income'
  | 'savingsGoal'
  | 'savingsContribution'
  | 'monthlyReport'
  | 'chatSession'
  | 'chatMessage';

export interface SyncResult<TRecord = unknown> {
  entityType: SyncEntityType;
  clientId?: string;
  serverId?: string;
  status: SyncResultStatus;
  serverRecord?: TRecord;
  error?: string;
}

export type DateLike = string | number | Date;

export interface BaseSyncRecord {
  id: string;
  serverId?: string | null;
  createdAt: DateLike;
  updatedAt: DateLike;
  isDeleted?: boolean;
  deletedAt?: DateLike | null;
}

export interface CategorySyncRecord extends BaseSyncRecord {
  name?: string;
  icon?: string;
  color?: string;
  displayOrder?: number;
  isDefault?: boolean;
}

export interface TransactionSyncRecord extends BaseSyncRecord {
  title?: string;
  amount?: number;
  currency?: string;
  date?: DateLike;
  type?: TransactionType;
  source?: TransactionSource;
  description?: string;
  metadata?: unknown;
  categoryId?: string | null;
}

export interface MonthlyBudgetSyncRecord extends BaseSyncRecord {
  categoryId?: string | null;
  allocatedAmount?: number;
  currentSpending?: number;
  month?: DateLike;
}

export interface IncomeSyncRecord extends BaseSyncRecord {
  name?: string;
  amount?: number;
  currency?: string;
  month?: DateLike;
  notes?: string;
}

export interface SavingsGoalSyncRecord extends BaseSyncRecord {
  name?: string;
  targetAmount?: number;
  currentAmount?: number;
  deadline?: DateLike;
  isGeneralBox?: boolean;
  status?: SavingsGoalStatus;
}

export interface SavingsContributionSyncRecord extends BaseSyncRecord {
  savingsGoalId?: string | null;
  amount?: number;
  type?: ContributionType;
  date?: DateLike;
  notes?: string;
}

export interface MonthlyReportSyncRecord extends BaseSyncRecord {
  month?: DateLike;
  totalIncome?: number;
  totalSpent?: number;
  totalSaved?: number;
  spendingBudget?: number;
  categoryBreakdown?: unknown[];
  savingsBreakdown?: unknown[];
  exceededAmount?: number;
  unallocatedCash?: number;
  viewedAt?: DateLike | null;
}

export interface ChatSessionSyncRecord extends BaseSyncRecord {
  title?: string;
}

export type ChatRole = 'user' | 'assistant';

export interface ChatMessageSyncRecord extends BaseSyncRecord {
  role?: ChatRole;
  content?: string;
  tokensUsed?: number;
  sessionId?: string;
}

export type SyncServerRecord =
  | CategorySyncRecord
  | TransactionSyncRecord
  | MonthlyBudgetSyncRecord
  | IncomeSyncRecord
  | SavingsGoalSyncRecord
  | SavingsContributionSyncRecord
  | MonthlyReportSyncRecord
  | ChatSessionSyncRecord
  | ChatMessageSyncRecord;

export type SyncPushResult = SyncResult<SyncServerRecord>;

export interface SyncPullResponse {
  transactions: TransactionSyncRecord[];
  categories: CategorySyncRecord[];
  budgets: MonthlyBudgetSyncRecord[];
  income: IncomeSyncRecord[];
  savingsGoals: SavingsGoalSyncRecord[];
  savingsContributions: SavingsContributionSyncRecord[];
  monthlyReports: MonthlyReportSyncRecord[];
  chatSessions: ChatSessionSyncRecord[];
  chatMessages: ChatMessageSyncRecord[];
  pulledAt: Date;
}
