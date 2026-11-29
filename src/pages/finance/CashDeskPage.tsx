import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Printer, Receipt, RotateCcw, Search } from 'lucide-react';
import { useErpStore } from '@/store/useErpStore';
import type { FeeLedgerEntry, PaymentMethod } from '@/types/erp';
import { calculateStudentLedgerSummary } from '@/lib/accounting';
import { getEffectiveAssignedClassIds, isAdminRole } from '@/lib/permissions';
import { generateFeeReceiptPdf } from '@/lib/exportUtils';
import { getCurrentMonthIso, getMonthLabel, getRecentMonthOptions, getTodayIso } from '@/lib/dateUtils';
import { formatCurrency, formatDate } from '@/lib/utils';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { FeeReceipt } from '@/components/shared/FeeReceipt';
import { ConfirmationDialog } from '@/components/shared/ConfirmationDialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

const ALLOWED_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'Cash', label: 'Cash' },
  { value: 'JazzCash', label: 'JazzCash' },
  { value: 'Easypaisa', label: 'Easypaisa' },
];

export function CashDeskPage() {
  const [searchParams] = useSearchParams();
  const initialStudentId = searchParams.get('studentId');

  const students = useErpStore((s) => s.students);
  const classes = useErpStore((s) => s.classes);
  const campuses = useErpStore((s) => s.campuses);
  const staff = useErpStore((s) => s.staff);
  const feeLedger = useErpStore((s) => s.feeLedger);
  const settings = useErpStore((s) => s.settings);
  const session = useErpStore((s) => s.session);
  const userRecord = useErpStore((s) => s.userRecord);

  const recordFeePayment = useErpStore((s) => s.recordFeePayment);
  const recordWaiverOrDiscount = useErpStore((s) => s.recordWaiverOrDiscount);
  const reverseLedgerEntry = useErpStore((s) => s.reverseLedgerEntry);

  const adminMode = isAdminRole(session.role);
  const assignedClassSet = React.useMemo(
    () => new Set(getEffectiveAssignedClassIds(userRecord, staff, classes)),
    [userRecord, staff, classes]
  );

  const scopedStudents = React.useMemo(() => {
    return students.filter((s) => {
      if (s.status !== 'active') return false;
      if (!adminMode && !assignedClassSet.has(s.classId)) return false;
      return true;
    });
  }, [students, adminMode, assignedClassSet]);

  const [query, setQuery] = React.useState('');
  const [selectedStudentId, setSelectedStudentId] = React.useState(
    initialStudentId && scopedStudents.some((s) => s.id === initialStudentId)
      ? initialStudentId
      : scopedStudents[0]?.id ?? students[0]?.id ?? ''
  );

  React.useEffect(() => {
    if (initialStudentId && scopedStudents.some((s) => s.id === initialStudentId)) {
      setSelectedStudentId(initialStudentId);
      return;
    }
    if (scopedStudents.length > 0 && !scopedStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(scopedStudents[0].id);
    }
  }, [initialStudentId, scopedStudents, selectedStudentId]);

  const selectedStudent =
    scopedStudents.find((s) => s.id === selectedStudentId) ?? scopedStudents[0];

  const studentEntries = React.useMemo(
    () => feeLedger.filter((e) => e.studentId === selectedStudent?.id),
    [feeLedger, selectedStudent]
  );
  const currentMonthIso = getCurrentMonthIso();
  const monthOptions = React.useMemo(() => getRecentMonthOptions(6), []);

  const ledgerSummary = React.useMemo(
    () =>
      calculateStudentLedgerSummary(
        studentEntries,
        selectedStudent?.advanceBalance ?? 0,
        currentMonthIso
      ),
    [studentEntries, selectedStudent, currentMonthIso]
  );

  const [payAmount, setPayAmount] = React.useState<number>(ledgerSummary.remainingBalance);
  const [applyAdvance, setApplyAdvance] = React.useState<number>(0);
  const [payMethod, setPayMethod] = React.useState<PaymentMethod>('Cash');
  const [paymentDate, setPaymentDate] = React.useState<string>(getTodayIso);
  const [transactionRef, setTransactionRef] = React.useState('');
  const [feeMonth, setFeeMonth] = React.useState(currentMonthIso);
  const [payDesc, setPayDesc] = React.useState(() => `${getMonthLabel(currentMonthIso)} Fee Payment`);
  const [remarks, setRemarks] = React.useState('');

  // Admin-only Waiver / Discount quick inputs
  const [waiverAmount, setWaiverAmount] = React.useState<number>(0);
  const [waiverType, setWaiverType] = React.useState<'waiver' | 'discount'>('discount');
  const [waiverReason, setWaiverReason] = React.useState('Principal Fee Concession');

  const [lastReceipt, setLastReceipt] = React.useState<FeeLedgerEntry | null>(null);
  const [reverseTarget, setReverseTarget] = React.useState<FeeLedgerEntry | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    setPayAmount(ledgerSummary.remainingBalance);
    setApplyAdvance(0);
    setTransactionRef('');
    setRemarks('');
  }, [selectedStudentId, ledgerSummary.remainingBalance]);

  const matchingStudents = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return scopedStudents;
    return scopedStudents.filter(
      (s) =>
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
        s.admissionNo.toLowerCase().includes(q) ||
        String(s.rollNo) === q ||
        s.guardian.guardianPhone.includes(q)
    );
  }, [scopedStudents, query]);

  const isDigitalWallet = payMethod === 'JazzCash' || payMethod === 'Easypaisa';

  const handleReceivePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || isSubmitting) return;
    if (payAmount < 0 || applyAdvance < 0) {
      toast.error('Payment and advance amounts cannot be negative.');
      return;
    }
    if (applyAdvance > ledgerSummary.advanceCreditAvailable) {
      toast.error('Applied advance cannot exceed available advance credit.');
      return;
    }
    if (payAmount <= 0 && applyAdvance <= 0) {
      toast.error('Enter a payment amount or advance credit to apply.');
      return;
    }
    if (isDigitalWallet && !transactionRef.trim()) {
      toast.error(`Please enter the ${payMethod} Transaction / Reference ID.`);
      return;
    }

    const totalSettled = payAmount + applyAdvance;
    const excessToAdvance = Math.max(0, totalSettled - ledgerSummary.remainingBalance);

    setIsSubmitting(true);
    try {
      const receiptEntry = await recordFeePayment({
        studentId: selectedStudent.id,
        campusId: selectedStudent.campusId,
        amount: payAmount,
        method: payMethod,
        paymentDate,
        remarks: remarks.trim() || undefined,
        transactionRef: isDigitalWallet ? transactionRef.trim() : undefined,
        billingMonth: feeMonth,
        description: payDesc.trim() || `Fee Payment (${feeMonth})`,
        applyAdvanceAmount: applyAdvance,
        addExcessToAdvance: excessToAdvance,
      });

      setLastReceipt(receiptEntry);
      setTransactionRef('');
      setRemarks('');
      toast.success(`Payment received (${receiptEntry.receiptNo})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record fee payment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApplyWaiver = async () => {
    if (!selectedStudent || waiverAmount <= 0 || isSubmitting) {
      toast.error('Enter a positive waiver or discount amount.');
      return;
    }
    setIsSubmitting(true);
    try {
      await recordWaiverOrDiscount({
        studentId: selectedStudent.id,
        campusId: selectedStudent.campusId,
        type: waiverType,
        amount: waiverAmount,
        description: waiverReason,
      });
      toast.success(
        `Applied ${waiverType} of ${formatCurrency(waiverAmount, settings.currencySymbol)}`
      );
      setWaiverAmount(0);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to apply concession.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Daily collection summary scoped to visible students
  const scopedIds = React.useMemo(
    () => new Set(scopedStudents.map((s) => s.id)),
    [scopedStudents]
  );
  const recentPayments = React.useMemo(
    () =>
      feeLedger
        .filter((e) => e.type === 'payment' && scopedIds.has(e.studentId))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [feeLedger, scopedIds]
  );
  const activePayments = recentPayments.filter((p) => !p.isReversed);
  const totalCashInHand = activePayments
    .filter((p) => p.paymentMethod === 'Cash / In Hand' || p.paymentMethod === 'Cash')
    .reduce((acc, p) => acc + p.amount, 0);
  const totalJazzCash = activePayments
    .filter((p) => p.paymentMethod === 'JazzCash')
    .reduce((acc, p) => acc + p.amount, 0);
  const totalEasypaisa = activePayments
    .filter((p) => p.paymentMethod === 'Easypaisa')
    .reduce((acc, p) => acc + p.amount, 0);

  const selectedCampus = campuses.find((c) => c.id === selectedStudent?.campusId);
  const selectedClass = classes.find((c) => c.id === selectedStudent?.classId);

  const totalPendingAfterPay = Math.max(
    0,
    ledgerSummary.remainingBalance - (payAmount + applyAdvance)
  );
  const advanceGenerated = Math.max(
    0,
    payAmount + applyAdvance - ledgerSummary.remainingBalance
  );

  return (
    <div className="space-y-3.5 sm:space-y-4">
      <PageHeader
        title="Fee Collection &amp; Receipt Desk"
        description="Search students by Name, Roll #, or Admission #; accept Cash, JazzCash, or Easypaisa; and issue official receipts."
        breadcrumbs={[{ label: 'Fee Management' }, { label: 'Receive Fee' }]}
        actions={
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Print Receipt
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3.5 sm:gap-4 lg:grid-cols-12">
        {/* Left Column: Student Search & Selection */}
        <Card className="lg:col-span-4 no-print">
          <CardHeader>
            <CardTitle>1. Select Student</CardTitle>
            <CardDescription>Search by Name, Roll #, or Admission #</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name, Roll #, Adm #..."
                className="pl-9"
              />
            </div>
            <div className="max-h-[240px] lg:max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
              {matchingStudents.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#64748B]">
                  No active students available.
                </div>
              ) : null}
              {matchingStudents.map((stu) => {
                const sSum = calculateStudentLedgerSummary(
                  feeLedger.filter((e) => e.studentId === stu.id),
                  stu.advanceBalance
                );
                const active = stu.id === selectedStudent?.id;
                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => setSelectedStudentId(stu.id)}
                    className={`w-full rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[#4F46E5] bg-gradient-to-r from-[#EEF2FF] to-[#F0F9FF] shadow-xs'
                        : 'border-[#E2E8F0] bg-white hover:border-[#4F46E5]/35 hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0B1736]">
                        <span className="font-mono text-[#2563EB] mr-1">#{stu.rollNo}</span>
                        {stu.firstName} {stu.lastName}
                      </span>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          sSum.remainingBalance > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                        }`}
                      >
                        {formatCurrency(sSum.remainingBalance, settings.currencySymbol)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between text-[11px] text-[#64748B]">
                      <span className="font-mono">{stu.admissionNo}</span>
                      <span>{classes.find((c) => c.id === stu.classId)?.name}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Right Column: Payment Collection + Instant Receipt */}
        <div className="lg:col-span-8 space-y-3.5 sm:space-y-4">
          {selectedStudent && (
            <>
              <Card className="no-print">
                <CardHeader className="flex-row items-center justify-between space-y-0 gap-2">
                  <div className="min-w-0">
                    <CardTitle className="truncate">
                      {selectedStudent.firstName} {selectedStudent.lastName} · Roll #{selectedStudent.rollNo}
                    </CardTitle>
                    <CardDescription className="truncate">
                      {selectedClass?.name} · Adm #{selectedStudent.admissionNo} · Father: {selectedStudent.guardian.fatherName}
                    </CardDescription>
                  </div>
                  <StatusBadge label={ledgerSummary.displayFeeStatus} />
                </CardHeader>
                <CardContent className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#C7D2FE]/70 bg-gradient-to-r from-[#F0F9FF] via-[#F8FAFC] to-[#EEF2FF]/70 p-2.5 sm:p-3 sm:grid-cols-5 text-xs">
                    <div>
                      <div className="text-[#64748B]">Monthly Fee</div>
                      <div className="mt-0.5 font-mono font-bold tabular-nums">
                        {formatCurrency(ledgerSummary.currentMonthBilled, settings.currencySymbol)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#64748B]">Previous Dues</div>
                      <div className="mt-0.5 font-mono font-bold tabular-nums text-[#DC2626]">
                        {formatCurrency(ledgerSummary.previousOutstanding, settings.currencySymbol)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#64748B]">Discounts</div>
                      <div className="mt-0.5 font-mono font-bold tabular-nums text-[#16A34A]">
                        {formatCurrency(
                          ledgerSummary.discountsTotal + ledgerSummary.waiversTotal,
                          settings.currencySymbol
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#64748B]">Advance Credit</div>
                      <div className="mt-0.5 font-mono font-bold text-[#2563EB] tabular-nums">
                        {formatCurrency(ledgerSummary.advanceCreditAvailable, settings.currencySymbol)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#64748B]">Remaining Due</div>
                      <div className="mt-0.5 font-mono text-base font-bold text-[#DC2626] tabular-nums">
                        {formatCurrency(ledgerSummary.remainingBalance, settings.currencySymbol)}
                      </div>
                    </div>
                  </div>

                  {/* Collect Payment Form */}
                  <form onSubmit={handleReceivePayment} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Amount Received ({settings.currencySymbol})</Label>
                      <Input
                        type="number"
                        min={0}
                        className="font-mono font-semibold tabular-nums"
                        value={payAmount}
                        onChange={(e) => setPayAmount(Number(e.target.value))}
                      />
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setPayAmount(ledgerSummary.remainingBalance)}
                        >
                          Full Due
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setPayAmount(Math.round(ledgerSummary.remainingBalance / 2))}
                        >
                          50% Partial
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setPayAmount(
                              ledgerSummary.remainingBalance + (selectedClass?.monthlyFee ?? settings.defaultMonthlyFee)
                            )
                          }
                        >
                          +1 Month Advance
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Fee Month</Label>
                      <Select
                        value={feeMonth}
                        onChange={(e) => {
                          const nextMonth = e.target.value;
                          const prevDefault = `${getMonthLabel(feeMonth)} Fee Payment`;
                          setFeeMonth(nextMonth);
                          if (!payDesc.trim() || payDesc === prevDefault) {
                            setPayDesc(`${getMonthLabel(nextMonth)} Fee Payment`);
                          }
                        }}
                        options={monthOptions}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Payment Method</Label>
                      <Select
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                        options={ALLOWED_METHODS}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="cashdesk-paydate">Payment Date</Label>
                      <Input
                        id="cashdesk-paydate"
                        type="date"
                        value={paymentDate}
                        onChange={(e) => setPaymentDate(e.target.value)}
                        required
                      />
                    </div>

                    {isDigitalWallet && (
                      <div className="space-y-1.5">
                        <Label>{payMethod} Transaction / Reference ID *</Label>
                        <Input
                          placeholder={payMethod === 'JazzCash' ? 'e.g., JC-8829104' : 'e.g., EP-550192'}
                          value={transactionRef}
                          onChange={(e) => setTransactionRef(e.target.value)}
                          required
                        />
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <Label>Receipt Narration</Label>
                      <Input value={payDesc} onChange={(e) => setPayDesc(e.target.value)} />
                    </div>

                    <div className={`space-y-1.5 ${isDigitalWallet ? '' : 'sm:col-span-2'}`}>
                      <Label htmlFor="cashdesk-remarks">Optional Remarks</Label>
                      <Input
                        id="cashdesk-remarks"
                        placeholder="e.g., Received from father, partial installment note..."
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                      />
                    </div>

                    {ledgerSummary.advanceCreditAvailable > 0 && (
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label>
                          Apply Existing Advance Credit (Available:{' '}
                          {formatCurrency(ledgerSummary.advanceCreditAvailable, settings.currencySymbol)})
                        </Label>
                        <Input
                          type="number"
                          min={0}
                          max={ledgerSummary.advanceCreditAvailable}
                          value={applyAdvance}
                          onChange={(e) => setApplyAdvance(Number(e.target.value))}
                        />
                      </div>
                    )}

                    {/* Live payment classification banner */}
                    <div className="sm:col-span-2 rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                      <div>
                        {advanceGenerated > 0 ? (
                          <span className="font-semibold text-[#2563EB]">
                            Advance Payment: {formatCurrency(advanceGenerated, settings.currencySymbol)} will be credited to student advance balance.
                          </span>
                        ) : totalPendingAfterPay > 0 ? (
                          <span className="font-semibold text-[#D97706]">
                            Partial Payment: {formatCurrency(totalPendingAfterPay, settings.currencySymbol)} will remain pending.
                          </span>
                        ) : (
                          <span className="font-semibold text-[#16A34A]">
                            Full Clearance: Remaining balance becomes {formatCurrency(0, settings.currencySymbol)}.
                          </span>
                        )}
                      </div>
                      <span className="text-[#64748B]">
                        Collector: <strong>{session.name}</strong>
                      </span>
                    </div>

                    <div className="sm:col-span-2 flex justify-end">
                      <Button type="submit" variant="primary" disabled={isSubmitting}>
                        <Receipt className="h-4 w-4" />
                        {isSubmitting ? 'Saving Receipt...' : 'Confirm & Generate Receipt'}
                      </Button>
                    </div>
                  </form>

                  {/* Admin-Only Non-Cash Waiver / Discount Application */}
                  {adminMode && (
                    <div className="border-t border-[#E2E8F0] pt-4">
                      <div className="mb-2 text-xs font-semibold text-[#64748B]">
                        Admin Concession: Apply Fee Discount or Waiver
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                        <Select
                          value={waiverType}
                          onChange={(e) => setWaiverType(e.target.value as 'waiver' | 'discount')}
                          options={[
                            { value: 'discount', label: 'Discount' },
                            { value: 'waiver', label: 'Fee Waiver' },
                          ]}
                        />
                        <Input
                          type="number"
                          min={0}
                          placeholder="Amount"
                          value={waiverAmount || ''}
                          onChange={(e) => setWaiverAmount(Number(e.target.value))}
                        />
                        <Input
                          placeholder="Reason / Approval"
                          value={waiverReason}
                          onChange={(e) => setWaiverReason(e.target.value)}
                        />
                        <Button type="button" variant="outline" onClick={handleApplyWaiver}>
                          Apply Concession
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Printable Receipt Preview */}
              {lastReceipt && lastReceipt.studentId === selectedStudent.id && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between no-print">
                    <span className="text-xs font-semibold text-[#16A34A]">
                      Receipt Ready: {lastReceipt.receiptNo}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => window.print()}
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Print Receipt
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          generateFeeReceiptPdf({
                            academyName: settings.academyName,
                            campusName: selectedCampus?.name ?? '',
                            studentName: `${selectedStudent.firstName} ${selectedStudent.lastName}`,
                            fatherName: selectedStudent.guardian.fatherName,
                            rollNo: selectedStudent.rollNo,
                            admissionNo: selectedStudent.admissionNo,
                            className: selectedClass?.name ?? '',
                            feeMonth: lastReceipt.billingMonth,
                            receiptNo: lastReceipt.receiptNo ?? 'RCT',
                            date: lastReceipt.date,
                            amount: lastReceipt.amount,
                            method: lastReceipt.paymentMethod ?? 'Cash / In Hand',
                            transactionRef: lastReceipt.transactionRef,
                            monthlyFee: ledgerSummary.currentMonthBilled,
                            previousDues: ledgerSummary.previousOutstanding,
                            discountAmount:
                              ledgerSummary.discountsTotal + ledgerSummary.waiversTotal,
                            description: lastReceipt.description,
                            remainingBalance: ledgerSummary.remainingBalance,
                            collectedBy: lastReceipt.collectedBy ?? session.name,
                            currencySymbol: settings.currencySymbol,
                            footerNote: settings.receiptFooterNote,
                          })
                        }
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download Receipt PDF
                      </Button>
                    </div>
                  </div>
                  <FeeReceipt
                    academyName={settings.academyName}
                    logoUrl={settings.logoUrl}
                    campusName={selectedCampus?.name ?? ''}
                    address={selectedCampus?.address ?? settings.address}
                    phone={selectedCampus?.phone ?? settings.phone}
                    receiptNo={lastReceipt.receiptNo ?? 'RCT'}
                    date={lastReceipt.date}
                    studentName={`${selectedStudent.firstName} ${selectedStudent.lastName}`}
                    fatherName={selectedStudent.guardian.fatherName}
                    rollNo={selectedStudent.rollNo}
                    admissionNo={selectedStudent.admissionNo}
                    classNameLabel={selectedClass?.name ?? ''}
                    feeMonth={lastReceipt.billingMonth}
                    monthlyFee={ledgerSummary.currentMonthBilled}
                    previousDues={ledgerSummary.previousOutstanding}
                    discountAmount={ledgerSummary.discountsTotal + ledgerSummary.waiversTotal}
                    description={lastReceipt.description}
                    paymentMethod={lastReceipt.paymentMethod ?? 'Cash / In Hand'}
                    transactionRef={lastReceipt.transactionRef}
                    amount={lastReceipt.amount}
                    remainingBalance={ledgerSummary.remainingBalance}
                    collectedBy={lastReceipt.collectedBy ?? session.name}
                    currencySymbol={settings.currencySymbol}
                    footerNote={settings.receiptFooterNote}
                  />
                </div>
              )}
            </>
          )}
          {!selectedStudent && (
            <EmptyState
              icon={Receipt}
              title="No Student Selected"
              description="Enroll an active student first to collect fees and print official receipts."
            />
          )}
        </div>
      </div>

      {/* Collection History & Closing Summary */}
      <Card className="no-print">
        <CardHeader className="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Recent Receipts &amp; Method Summary</CardTitle>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1 rounded-md border border-[#6EE7B7]/60 bg-[#ECFDF5] px-2 py-0.5 text-[#047857] font-mono tabular-nums">
                Cash: {formatCurrency(totalCashInHand, settings.currencySymbol)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-[#FDA4AF]/60 bg-[#FFF1F2] px-2 py-0.5 text-[#BE123C] font-mono tabular-nums">
                JazzCash: {formatCurrency(totalJazzCash, settings.currencySymbol)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-[#7DD3FC]/60 bg-[#F0F9FF] px-2 py-0.5 text-[#0369A1] font-mono tabular-nums">
                Easypaisa: {formatCurrency(totalEasypaisa, settings.currencySymbol)}
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-[#E2E8F0] md:hidden">
            {recentPayments.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-[#64748B]">
                No fee receipts recorded yet. Confirm a payment above to generate an official receipt.
              </div>
            ) : (
              recentPayments.slice(0, 12).map((entry) => {
                const stu = students.find((s) => s.id === entry.studentId);
                return (
                  <div
                    key={entry.id}
                    className={`p-3 space-y-1.5 text-xs ${
                      entry.isReversed ? 'opacity-50 line-through' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#0B1736] truncate">
                        {stu ? `${stu.firstName} ${stu.lastName}` : entry.studentId}
                      </span>
                      <span className="font-mono font-bold text-[#16A34A] tabular-nums shrink-0">
                        {formatCurrency(entry.amount, settings.currencySymbol)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                      <span className="font-mono">
                        {entry.receiptNo} · {formatDate(entry.date)} · {entry.paymentMethod}
                      </span>
                      {adminMode && (
                        !entry.isReversed ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setReverseTarget(entry)}
                            className="h-7 px-2"
                          >
                            <RotateCcw className="h-3 w-3 text-[#DC2626]" />
                            Reverse
                          </Button>
                        ) : (
                          <span className="text-[#DC2626]">Reversed</span>
                        )
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Receipt #</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Method &amp; Ref</TableHead>
                  <TableHead>Collector</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  {adminMode && <TableHead className="text-right">Correction</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentPayments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={adminMode ? 7 : 6} className="py-8 text-center text-xs text-[#64748B]">
                      No fee receipts recorded yet. Confirm a payment above to generate an official receipt.
                    </TableCell>
                  </TableRow>
                ) : (
                  recentPayments.slice(0, 12).map((entry) => {
                    const stu = students.find((s) => s.id === entry.studentId);
                    return (
                      <TableRow
                        key={entry.id}
                        className={entry.isReversed ? 'opacity-50 line-through' : ''}
                      >
                        <TableCell className="font-mono text-xs font-semibold">
                          {entry.receiptNo}
                        </TableCell>
                        <TableCell className="font-mono text-xs tabular-nums">
                          {formatDate(entry.date)}
                        </TableCell>
                        <TableCell>
                          {stu ? `${stu.firstName} ${stu.lastName}` : entry.studentId}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div>{entry.paymentMethod}</div>
                          {entry.transactionRef && (
                            <div className="font-mono text-[11px] text-[#2563EB]">
                              {entry.transactionRef}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-[#64748B]">{entry.collectedBy}</TableCell>
                        <TableCell className="text-right font-mono font-bold text-[#16A34A] tabular-nums">
                          {formatCurrency(entry.amount, settings.currencySymbol)}
                        </TableCell>
                        {adminMode && (
                          <TableCell className="text-right">
                            {!entry.isReversed ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setReverseTarget(entry)}
                              >
                                <RotateCcw className="h-3.5 w-3.5 text-[#DC2626]" />
                                Reverse
                              </Button>
                            ) : (
                              <span className="text-xs text-[#DC2626]">Reversed</span>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <ConfirmationDialog
        open={Boolean(reverseTarget)}
        onOpenChange={(o) => !o && !isSubmitting && setReverseTarget(null)}
        title={`Reverse Receipt ${reverseTarget?.receiptNo ?? ''}?`}
        description="Reversing a payment restores the student's receivable balance and logs an audit reversal entry."
        confirmLabel={isSubmitting ? 'Reversing...' : 'Confirm Reversal'}
        destructive
        onConfirm={() => {
          if (!reverseTarget || isSubmitting) return;
          setIsSubmitting(true);
          void reverseLedgerEntry(reverseTarget.id, 'Cash desk correction')
            .then(() => {
              toast.warning(`Reversed receipt ${reverseTarget.receiptNo}`);
              setReverseTarget(null);
            })
            .catch((err) => {
              toast.error(err instanceof Error ? err.message : 'Failed to reverse receipt.');
            })
            .finally(() => setIsSubmitting(false));
        }}
      />
    </div>
  );
}
