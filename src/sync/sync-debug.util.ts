import { SyncPushDto } from './dto/sync-push.dto';

/**
 * Utility for debugging sync operations
 *
 * Usage in sync.service.ts:
 * import { SyncDebugger } from './sync-debug.util';
 * const debugger = new SyncDebugger();
 * debugger.logPushRequest(user, changes);
 */
export class SyncDebugger {
  private enabled = process.env.SYNC_DEBUG === 'true';

  /**
   * Log incoming push request with full details
   */
  logPushRequest(user: any, changes: SyncPushDto): void {
    if (!this.enabled) return;

    console.log('\n' + '='.repeat(80));
    console.log('🔍 [SYNC DEBUG] Push Request Details');
    console.log('='.repeat(80));
    console.log('\n📋 User Info:');
    console.log(JSON.stringify({
      id: user.id,
      email: user.email,
      defaultCurrency: user.defaultCurrency,
    }, null, 2));

    console.log('\n📦 Changes Summary:');
    console.log(JSON.stringify({
      categories: changes.categories?.length || 0,
      transactions: changes.transactions?.length || 0,
      budgets: changes.budgets?.length || 0,
      income: changes.income?.length || 0,
      savingsGoals: changes.savingsGoals?.length || 0,
      savingsContributions: changes.savingsContributions?.length || 0,
    }, null, 2));

    if (changes.categories?.length) {
      console.log('\n📁 Categories:');
      console.log(JSON.stringify(changes.categories, null, 2));
    }

    if (changes.transactions?.length) {
      console.log('\n💰 Transactions:');
      console.log(JSON.stringify(changes.transactions, null, 2));
    }

    if (changes.budgets?.length) {
      console.log('\n💵 Budgets:');
      console.log(JSON.stringify(changes.budgets, null, 2));
    }

    if (changes.income?.length) {
      console.log('\n💸 Income:');
      console.log(JSON.stringify(changes.income, null, 2));
    }

    if (changes.savingsGoals?.length) {
      console.log('\n🎯 Savings Goals:');
      console.log(JSON.stringify(changes.savingsGoals, null, 2));
    }

    if (changes.savingsContributions?.length) {
      console.log('\n🏦 Savings Contributions:');
      console.log(JSON.stringify(changes.savingsContributions, null, 2));
    }

    console.log('\n' + '='.repeat(80) + '\n');
  }

  /**
   * Log sync results
   */
  logPushResults(results: any[]): void {
    if (!this.enabled) return;

    console.log('\n' + '='.repeat(80));
    console.log('🔍 [SYNC DEBUG] Push Results');
    console.log('='.repeat(80));

    const summary = {
      total: results.length,
      created: results.filter(r => r.status === 'created').length,
      updated: results.filter(r => r.status === 'updated').length,
      deleted: results.filter(r => r.status === 'deleted').length,
      conflicts: results.filter(r => r.status === 'conflict_server_wins').length,
      errors: results.filter(r => r.status === 'error').length,
    };

    console.log('\n📊 Summary:');
    console.log(JSON.stringify(summary, null, 2));

    const errors = results.filter(r => r.status === 'error');
    if (errors.length > 0) {
      console.log('\n❌ Errors:');
      console.log(JSON.stringify(errors, null, 2));
    }

    const conflicts = results.filter(r => r.status === 'conflict_server_wins');
    if (conflicts.length > 0) {
      console.log('\n⚠️ Conflicts (Server Won):');
      console.log(JSON.stringify(conflicts, null, 2));
    }

    console.log('\n' + '='.repeat(80) + '\n');
  }

  /**
   * Validate sync data for common issues
   */
  validatePushData(changes: SyncPushDto): string[] {
    const issues: string[] = [];

    // Check for budgets without categories
    if (changes.budgets?.length) {
      changes.budgets.forEach((budget, index) => {
        if (!budget.categoryId) {
          issues.push(`Budget ${index} (id: ${budget.id}) has no categoryId`);
        }
        if (!budget.month) {
          issues.push(`Budget ${index} (id: ${budget.id}) has no month`);
        }
        if (budget.allocatedAmount === undefined || budget.allocatedAmount === null) {
          issues.push(`Budget ${index} (id: ${budget.id}) has no allocatedAmount`);
        }
      });
    }

    // Check for transactions without required fields
    if (changes.transactions?.length) {
      changes.transactions.forEach((txn, index) => {
        if (!txn.amount) {
          issues.push(`Transaction ${index} (id: ${txn.id}) has no amount`);
        }
        if (!txn.date) {
          issues.push(`Transaction ${index} (id: ${txn.id}) has no date`);
        }
        if (!txn.title) {
          issues.push(`Transaction ${index} (id: ${txn.id}) has no title`);
        }
      });
    }

    // Check for savings contributions without goals
    if (changes.savingsContributions?.length) {
      changes.savingsContributions.forEach((contrib, index) => {
        if (!contrib.savingsGoalId) {
          issues.push(`Contribution ${index} (id: ${contrib.id}) has no savingsGoalId`);
        }
      });
    }

    if (issues.length > 0) {
      console.warn('\n⚠️ [SYNC DEBUG] Validation Issues:');
      issues.forEach(issue => console.warn(`  - ${issue}`));
      console.warn('');
    }

    return issues;
  }
}

/**
 * Helper to create a curl command from sync data for manual testing
 */
export function generateCurlCommand(
  baseUrl: string,
  token: string,
  changes: SyncPushDto,
): string {
  const payload = JSON.stringify(changes);

  return `curl -X POST "${baseUrl}/api/sync/push" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${token}" \\
  -H "X-API-Version: 1.0" \\
  -H "ngrok-skip-browser-warning: true" \\
  -d '${payload}'`;
}

/**
 * Format sync data for easy inspection
 */
export function formatSyncData(changes: SyncPushDto): string {
  const lines: string[] = [];

  lines.push('Sync Push Data:');
  lines.push('===============\n');

  if (changes.categories?.length) {
    lines.push(`Categories (${changes.categories.length}):`);
    changes.categories.forEach((cat, i) => {
      lines.push(`  ${i + 1}. ${cat.name} (${cat.id}) - serverId: ${cat.serverId || 'none'}`);
    });
    lines.push('');
  }

  if (changes.transactions?.length) {
    lines.push(`Transactions (${changes.transactions.length}):`);
    changes.transactions.forEach((txn, i) => {
      lines.push(`  ${i + 1}. ${txn.title} - ${txn.amount} ${txn.currency} (${txn.id})`);
      lines.push(`      Category: ${txn.categoryId || 'none'}, Date: ${txn.date}`);
    });
    lines.push('');
  }

  if (changes.budgets?.length) {
    lines.push(`Budgets (${changes.budgets.length}):`);
    changes.budgets.forEach((budget, i) => {
      lines.push(`  ${i + 1}. ${budget.allocatedAmount} for category ${budget.categoryId} (${budget.id})`);
      lines.push(`      Month: ${budget.month}, Current: ${budget.currentSpending || 0}`);
      lines.push(`      serverId: ${budget.serverId || 'none'}`);
    });
    lines.push('');
  }

  if (changes.income?.length) {
    lines.push(`Income (${changes.income.length}):`);
    changes.income.forEach((inc, i) => {
      lines.push(`  ${i + 1}. ${inc.name} - ${inc.amount} ${inc.currency} (${inc.id})`);
    });
    lines.push('');
  }

  if (changes.savingsGoals?.length) {
    lines.push(`Savings Goals (${changes.savingsGoals.length}):`);
    changes.savingsGoals.forEach((goal, i) => {
      lines.push(`  ${i + 1}. ${goal.name} - ${goal.currentAmount}/${goal.targetAmount} (${goal.id})`);
    });
    lines.push('');
  }

  if (changes.savingsContributions?.length) {
    lines.push(`Savings Contributions (${changes.savingsContributions.length}):`);
    changes.savingsContributions.forEach((contrib, i) => {
      lines.push(`  ${i + 1}. ${contrib.amount} to goal ${contrib.savingsGoalId} (${contrib.id})`);
    });
    lines.push('');
  }

  return lines.join('\n');
}
