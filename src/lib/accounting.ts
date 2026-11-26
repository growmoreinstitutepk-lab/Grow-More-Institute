import type {
  ExpenseRecord,
  FeeLedgerEntry,
  FeeStatus,
  OtherIncomeRecord,
  Student,
} from '@/types/erp';
import { getCurrentMonthIso, getTodayIso } from '@/lib/dateUtils';

export interface StudentLedgerSummary {
  currentMonthBilled: number;
  totalBilledFees: number;
  previousOutstanding: number;
  discountsTotal: number;
  waiversTotal: number;
  grossPayments: number;
  refundsTotal: number;
  netCashCollected: number;
  advanceCreditAvailable: number;
  remainingBalance: number;
  feeStatus: FeeStatus;
  displayFeeStatus: 'Paid' | 'Partial Paid' | 'Unpaid' | 'Advance Payment';
  reconciliationDiff: number;
}

/**
 * Centralized student ledger calculation.
 * Total Outstanding = Previous Dues + Current Charges - Discounts - Waivers - Net Payments
 * - Waivers & Discounts reduce receivables ONLY and NEVER inflate collected cash.
 * - Previous outstanding balances are tracked separately and never double-counted.
 * - Reversed entries are excluded cleanly.
 */
export function calculateStudentLedgerSummary(
  entries: FeeLedgerEntry[],
  advanceBalance = 0,
  currentBillingMonth = getCurrentMonthIso()
): StudentLedgerSummary {
  const activeEntries = entries.filter((e) => !e.isReversed);

  let currentMonthBilled = 0;
  let totalBilledFees = 0;
  let previousOutstanding = 0;
  let discountsTotal = 0;
  let waiversTotal = 0;
  let grossPayments = 0;
  let refundsTotal = 0;

  for (const entry of activeEntries) {
    switch (entry.type) {
      case 'monthly_tuition':
      case 'admission_fee':
      case 'test_session_fee':
      case 'special_charge':
        totalBilledFees += entry.amount;
        if (entry.billingMonth === currentBillingMonth) {
          currentMonthBilled += entry.amount;
        }
        break;
      case 'previous_due':
        previousOutstanding += entry.amount;
        break;
      case 'discount':
        discountsTotal += entry.amount;
        break;
      case 'waiver':
        waiversTotal += entry.amount;
        break;
      case 'payment':
      case 'advance_applied':
        grossPayments += entry.amount;
        break;
      case 'refund':
        refundsTotal += entry.amount;
        break;
      default:
        break;
    }
  }

  const netCashCollected = Math.max(0, grossPayments - refundsTotal);
  const grossObligation = totalBilledFees + previousOutstanding;
  const totalCreditsApplied = discountsTotal + waiversTotal + netCashCollected;
  const remainingBalance = Math.max(0, grossObligation - totalCreditsApplied);

  let feeStatus: FeeStatus = 'paid';
  if (remainingBalance > 0) {
    if (previousOutstanding > 0 && netCashCollected === 0) {
      feeStatus = 'overdue';
    } else if (netCashCollected > 0 || discountsTotal + waiversTotal > 0) {
      feeStatus = 'partial';
    } else {
      feeStatus = 'pending';
    }
  }

  let displayFeeStatus: StudentLedgerSummary['displayFeeStatus'] = 'Paid';
  if (remainingBalance === 0 && advanceBalance > 0) {
    displayFeeStatus = 'Advance Payment';
  } else if (remainingBalance === 0) {
    displayFeeStatus = 'Paid';
  } else if (netCashCollected > 0) {
    displayFeeStatus = 'Partial Paid';
  } else {
    displayFeeStatus = 'Unpaid';
  }

  const reconciliationDiff = grossObligation - totalCreditsApplied - remainingBalance;

  return {
    currentMonthBilled,
    totalBilledFees,
    previousOutstanding,
    discountsTotal,
    waiversTotal,
    grossPayments,
    refundsTotal,
    netCashCollected,
    advanceCreditAvailable: Math.max(0, advanceBalance),
    remainingBalance,
    feeStatus,
    displayFeeStatus,
    reconciliationDiff,
  };
}

export interface AcademyFinancialSummary {
  expectedMonthlyIncome: number;
  totalBilledIncome: number;
  previousOutstandingBilled: number;
  actualCashCollected: number;
  todayCollected: number;
  pendingCurrentMonthFees: number;
  totalNetReceivables: number;
  totalDiscounts: number;
  totalWaivers: number;
  totalRefunds: number;
  totalAdvanceBalances: number;
  otherIncomeTotal: number;
  approvedExpensesTotal: number;
  pendingExpensesTotal: number;
  netCashMovement: number;
}

export function calculateAcademyFinanceSummary(
  students: Student[],
  ledgerEntries: FeeLedgerEntry[],
  expenses: ExpenseRecord[],
  otherIncome: OtherIncomeRecord[],
  campusFilter = 'all',
  currentBillingMonth = getCurrentMonthIso(),
  todayDate = getTodayIso()
): AcademyFinancialSummary {
  const scopedStudents =
    campusFilter === 'all' ? students : students.filter((s) => s.campusId === campusFilter);
  const studentIds = new Set(scopedStudents.map((s) => s.id));
  const scopedEntries = ledgerEntries.filter((e) => studentIds.has(e.studentId) && !e.isReversed);

  let expectedMonthlyIncome = 0;
  let totalBilledIncome = 0;
  let previousOutstandingBilled = 0;
  let actualCashCollected = 0;
  let todayCollected = 0;
  let pendingCurrentMonthFees = 0;
  let totalNetReceivables = 0;
  let totalDiscounts = 0;
  let totalWaivers = 0;
  let totalRefunds = 0;

  for (const entry of scopedEntries) {
    if (entry.type === 'payment' && entry.date === todayDate) {
      todayCollected += entry.amount;
    }
  }

  for (const student of scopedStudents) {
    const sEntries = scopedEntries.filter((e) => e.studentId === student.id);
    const summary = calculateStudentLedgerSummary(
      sEntries,
      student.advanceBalance,
      currentBillingMonth
    );
    expectedMonthlyIncome += summary.currentMonthBilled;
    totalBilledIncome += summary.totalBilledFees;
    previousOutstandingBilled += summary.previousOutstanding;
    actualCashCollected += summary.netCashCollected;
    totalNetReceivables += summary.remainingBalance;
    totalDiscounts += summary.discountsTotal;
    totalWaivers += summary.waiversTotal;
    totalRefunds += summary.refundsTotal;

    const currentBalanceEstimate = Math.max(
      0,
      summary.remainingBalance - Math.max(0, summary.previousOutstanding - summary.netCashCollected)
    );
    pendingCurrentMonthFees += currentBalanceEstimate;
  }

  const totalAdvanceBalances = scopedStudents.reduce((acc, s) => acc + s.advanceBalance, 0);
  const scopedOther =
    campusFilter === 'all'
      ? otherIncome
      : otherIncome.filter((o) => o.campusId === campusFilter);
  const otherIncomeTotal = scopedOther.reduce((acc, o) => acc + o.amount, 0);

  const scopedExpenses =
    campusFilter === 'all' ? expenses : expenses.filter((e) => e.campusId === campusFilter);
  const approvedExpensesTotal = scopedExpenses
    .filter((e) => e.status === 'approved')
    .reduce((acc, e) => acc + e.amount, 0);
  const pendingExpensesTotal = scopedExpenses
    .filter((e) => e.status === 'pending')
    .reduce((acc, e) => acc + e.amount, 0);

  const netCashMovement = actualCashCollected + otherIncomeTotal - approvedExpensesTotal;

  return {
    expectedMonthlyIncome,
    totalBilledIncome,
    previousOutstandingBilled,
    actualCashCollected,
    todayCollected,
    pendingCurrentMonthFees,
    totalNetReceivables,
    totalDiscounts,
    totalWaivers,
    totalRefunds,
    totalAdvanceBalances,
    otherIncomeTotal,
    approvedExpensesTotal,
    pendingExpensesTotal,
    netCashMovement,
  };
}
