import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Banknote,
  CalendarCheck,
  Clock,
  Download,
  Percent,
  Plus,
  Printer,
  Receipt,
  Search,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useErpStore } from '@/store/useErpStore';
import { calculateAcademyFinanceSummary, calculateStudentLedgerSummary } from '@/lib/accounting';
import { isAdminRole, getEffectiveAssignedClassIds } from '@/lib/permissions';
import { getFixedClassOrder } from '@/data/fixedClasses';
import { exportToCsv, generateTableReportPdf } from '@/lib/exportUtils';
import { getCurrentMonthIso, getMonthLabel, getTodayIso } from '@/lib/dateUtils';
import { formatCurrency, formatDate } from '@/lib/utils';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { FormDrawer } from '@/components/shared/FormDrawer';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

const METHOD_COLORS = ['#16A34A', '#DC2626', '#06B6D4', '#2563EB', '#8B5CF6'];

export function FinanceDashboardPage() {
  const navigate = useNavigate();
  const session = useErpStore((s) => s.session);
  const selectedCampusId = useErpStore((s) => s.selectedCampusId);
  const students = useErpStore((s) => s.students);
  const classes = useErpStore((s) => s.classes);
  const campuses = useErpStore((s) => s.campuses);
  const staff = useErpStore((s) => s.staff);
  const feeLedger = useErpStore((s) => s.feeLedger);
  const expenses = useErpStore((s) => s.expenses);
  const otherIncome = useErpStore((s) => s.otherIncome);
  const settings = useErpStore((s) => s.settings);

  const userRecord = useErpStore((s) => s.userRecord);
  const rawStoredClasses = useErpStore((s) => s.rawStoredClasses);

  const updateClass = useErpStore((s) => s.updateClass);
  const addFeeCharge = useErpStore((s) => s.addFeeCharge);
  const recordWaiverOrDiscount = useErpStore((s) => s.recordWaiverOrDiscount);

  const adminMode = isAdminRole(session.role);
  const canReceiveFee = adminMode || settings.teacherPermissions.canReceiveFee;
  const assignedClassSet = React.useMemo(
    () => new Set(getEffectiveAssignedClassIds(userRecord, staff, rawStoredClasses)),
    [userRecord, staff, rawStoredClasses]
  );
  const sortedClasses = React.useMemo(
    () => [...classes].sort((a, b) => getFixedClassOrder(a.id) - getFixedClassOrder(b.id)),
    [classes]
  );

  const [searchQuery, setSearchQuery] = React.useState('');
  const [classFilter, setClassFilter] = React.useState('all');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'Paid' | 'Partial Paid' | 'Unpaid' | 'Advance Payment'>('all');
  const [methodFilter, setMethodFilter] = React.useState('all');

  const [chargeDrawer, setChargeDrawer] = React.useState(false);
  const [discountDrawer, setDiscountDrawer] = React.useState(false);

  const currentMonthIso = getCurrentMonthIso();
  const todayIso = getTodayIso();
  const currentMonthLabel = getMonthLabel(currentMonthIso);
  const [postingAction, setPostingAction] = React.useState(false);

  const scopedStudents = React.useMemo(() => {
    return students.filter((s) => {
      if (s.status !== 'active') return false;
      if (adminMode) {
        if (selectedCampusId !== 'all' && s.campusId !== selectedCampusId) return false;
      } else {
        if (!assignedClassSet.has(s.classId)) return false;
      }
      return true;
    });
  }, [students, adminMode, selectedCampusId, assignedClassSet]);

  const [chargeForm, setChargeForm] = React.useState({
    studentId: scopedStudents[0]?.id ?? students[0]?.id ?? '',
    type: 'previous_due' as 'monthly_tuition' | 'special_charge' | 'previous_due',
    amount: 2000,
    billingMonth: currentMonthIso,
    description: 'Previous Outstanding Balance Adjustment',
  });

  const [discountForm, setDiscountForm] = React.useState({
    studentId: scopedStudents[0]?.id ?? students[0]?.id ?? '',
    type: 'discount' as 'discount' | 'waiver',
    amount: 1000,
    description: 'Merit / Sibling Fee Concession',
  });

  const [classFeeDrafts, setClassFeeDrafts] = React.useState<
    Record<string, { monthlyFee: string; admissionFee: string }>
  >({});
  const [savingClassId, setSavingClassId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const next: Record<string, { monthlyFee: string; admissionFee: string }> = {};
    for (const cls of classes) {
      next[cls.id] = {
        monthlyFee: String(cls.monthlyFee),
        admissionFee: String(cls.admissionFee),
      };
    }
    setClassFeeDrafts(next);
  }, [classes]);

  const openChargeDrawer = () => {
    setChargeForm((f) => ({
      ...f,
      studentId:
        f.studentId && scopedStudents.some((s) => s.id === f.studentId)
          ? f.studentId
          : scopedStudents[0]?.id ?? '',
    }));
    setChargeDrawer(true);
  };

  const openDiscountDrawer = () => {
    setDiscountForm((f) => ({
      ...f,
      studentId:
        f.studentId && scopedStudents.some((s) => s.id === f.studentId)
          ? f.studentId
          : scopedStudents[0]?.id ?? '',
    }));
    setDiscountDrawer(true);
  };

  const finance = React.useMemo(
    () =>
      calculateAcademyFinanceSummary(
        scopedStudents,
        feeLedger,
        expenses,
        otherIncome,
        'all',
        currentMonthIso,
        todayIso
      ),
    [scopedStudents, feeLedger, expenses, otherIncome, currentMonthIso, todayIso]
  );

  const studentRows = React.useMemo(() => {
    return scopedStudents.map((s) => {
      const entries = feeLedger.filter((e) => e.studentId === s.id);
      const summary = calculateStudentLedgerSummary(entries, s.advanceBalance, currentMonthIso);
      const latestPayment = entries
        .filter((e) => e.type === 'payment' && !e.isReversed)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      const cls = classes.find((c) => c.id === s.classId);
      return {
        student: s,
        className: cls?.name ?? '—',
        summary,
        latestMethod: latestPayment?.paymentMethod ?? '—',
        latestRef: latestPayment?.transactionRef ?? '',
        latestDate: latestPayment?.date ?? '—',
      };
    });
  }, [scopedStudents, feeLedger, classes, currentMonthIso]);

  const partialCount = studentRows.filter((r) => r.summary.displayFeeStatus === 'Partial Paid').length;
  const unpaidCount = studentRows.filter((r) => r.summary.displayFeeStatus === 'Unpaid').length;

  const filteredRows = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return studentRows.filter((row) => {
      if (classFilter !== 'all' && row.student.classId !== classFilter) return false;
      if (statusFilter !== 'all' && row.summary.displayFeeStatus !== statusFilter) return false;
      if (methodFilter !== 'all') {
        if (methodFilter === 'Cash') {
          if (row.latestMethod !== 'Cash' && row.latestMethod !== 'Cash / In Hand') return false;
        } else if (row.latestMethod !== methodFilter) {
          return false;
        }
      }
      if (q) {
        const fullName = `${row.student.firstName} ${row.student.lastName}`.toLowerCase();
        const match =
          fullName.includes(q) ||
          row.student.admissionNo.toLowerCase().includes(q) ||
          String(row.student.rollNo) === q ||
          row.latestRef.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [studentRows, classFilter, statusFilter, methodFilter, searchQuery]);

  // Payment method chart data
  const methodChartData = React.useMemo(() => {
    const map = new Map<string, number>();
    const scopedIds = new Set(scopedStudents.map((s) => s.id));
    feeLedger
      .filter((e) => e.type === 'payment' && !e.isReversed && scopedIds.has(e.studentId))
      .forEach((e) => {
        const rawMethod = e.paymentMethod ?? 'Cash';
        const method = rawMethod === 'Cash / In Hand' ? 'Cash' : rawMethod;
        map.set(method, (map.get(method) ?? 0) + e.amount);
      });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [feeLedger, scopedStudents]);

  // Class-wise fee summary chart data
  const classChartData = React.useMemo(() => {
    const availableClasses = adminMode
      ? sortedClasses.filter((c) => selectedCampusId === 'all' || c.campusId === selectedCampusId)
      : sortedClasses.filter((c) => assignedClassSet.has(c.id));

    return availableClasses.map((cls) => {
      const clsRows = studentRows.filter((r) => r.student.classId === cls.id);
      const collected = clsRows.reduce((acc, r) => acc + r.summary.netCashCollected, 0);
      const pending = clsRows.reduce((acc, r) => acc + r.summary.remainingBalance, 0);
      return {
        name: cls.name.replace(' (Main)', '').replace(' (North)', ' N'),
        Collected: collected,
        Pending: pending,
      };
    });
  }, [sortedClasses, studentRows, adminMode, selectedCampusId, assignedClassSet]);

  const handleExportCsv = () => {
    exportToCsv(
      `growmore_fee_ledger_${currentMonthIso}`,
      ['Roll #', 'Adm No', 'Student', 'Class', 'Month', 'Monthly Fee', 'Prev Dues', 'Discount/Waiver', 'Paid', 'Balance', 'Status', 'Method', 'Txn Ref', 'Date'],
      filteredRows.map((r) => [
        r.student.rollNo,
        r.student.admissionNo,
        `${r.student.firstName} ${r.student.lastName}`,
        r.className,
        currentMonthIso,
        r.summary.currentMonthBilled,
        r.summary.previousOutstanding,
        r.summary.discountsTotal + r.summary.waiversTotal,
        r.summary.netCashCollected,
        r.summary.remainingBalance,
        r.summary.displayFeeStatus,
        r.latestMethod,
        r.latestRef,
        r.latestDate,
      ])
    );
    toast.success('Exported Fee Ledger CSV');
  };

  const handleExportPdf = () => {
    generateTableReportPdf({
      title: 'Fee Management & Student Ledger Report',
      subtitle: `${currentMonthLabel} Cycle · ${filteredRows.length} student records`,
      academyName: settings.academyName,
      headers: ['Roll', 'Student', 'Class', 'Monthly', 'Prev Due', 'Disc/Waiv', 'Paid', 'Balance', 'Status', 'Method'],
      rows: filteredRows.map((r) => [
        r.student.rollNo,
        `${r.student.firstName} ${r.student.lastName}`,
        r.className,
        formatCurrency(r.summary.currentMonthBilled, settings.currencySymbol),
        formatCurrency(r.summary.previousOutstanding, settings.currencySymbol),
        formatCurrency(r.summary.discountsTotal + r.summary.waiversTotal, settings.currencySymbol),
        formatCurrency(r.summary.netCashCollected, settings.currencySymbol),
        formatCurrency(r.summary.remainingBalance, settings.currencySymbol),
        r.summary.displayFeeStatus,
        r.latestMethod,
      ]),
      filename: `Growmore_Fee_Ledger_${currentMonthIso}.pdf`,
    });
    toast.success('Downloaded Fee Report PDF');
  };

  return (
    <div className="space-y-3.5 sm:space-y-4">
      <PageHeader
        title="Fee Management &amp; Student Ledger"
        description={
          adminMode
            ? 'Track monthly expected fees, Cash/JazzCash/Easypaisa collections, partial payments, previous dues, and class fee structures.'
            : 'Fee status and receivable balances for your assigned classes.'
        }
        breadcrumbs={[
          { label: settings.academyName?.trim() || 'Growmore Academy' },
          { label: 'Fee Management' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {adminMode && (
              <>
                <Button size="sm" variant="outline" onClick={openDiscountDrawer}>
                  <Percent className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Apply Discount / Waiver</span>
                  <span className="sm:hidden">Discount</span>
                </Button>
                <Button size="sm" variant="outline" onClick={openChargeDrawer}>
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Add Fee / Previous Due</span>
                  <span className="sm:hidden">Add Fee</span>
                </Button>
              </>
            )}
            {canReceiveFee && (
              <Button size="sm" variant="primary" onClick={() => navigate('/cash-desk')}>
                <Receipt className="h-3.5 w-3.5" />
                Receive Fee
              </Button>
            )}
          </div>
        }
      />

      {/* Primary Colorful KPIs */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4 xl:grid-cols-7">
        <StatCard
          label="Monthly Expected"
          value={formatCurrency(finance.expectedMonthlyIncome, settings.currencySymbol)}
          subtext={`${currentMonthLabel} tuition`}
          icon={Wallet}
          tone="blue"
        />
        <StatCard
          label="Collected Fees"
          value={formatCurrency(finance.actualCashCollected, settings.currencySymbol)}
          subtext="Verified receipts"
          icon={Banknote}
          tone="green"
          progress={
            finance.expectedMonthlyIncome > 0
              ? Math.min(100, Math.round((finance.actualCashCollected / finance.expectedMonthlyIncome) * 100))
              : 0
          }
        />
        <StatCard
          label="Pending Fees"
          value={formatCurrency(finance.totalNetReceivables, settings.currencySymbol)}
          subtext="Remaining receivable"
          icon={AlertTriangle}
          tone="orange"
        />
        <StatCard
          label="Previous Dues"
          value={formatCurrency(finance.previousOutstandingBilled, settings.currencySymbol)}
          subtext="Prior arrears"
          icon={Clock}
          tone="red"
        />
        <StatCard
          label="Today's Collection"
          value={formatCurrency(finance.todayCollected, settings.currencySymbol)}
          subtext={formatDate(todayIso)}
          icon={CalendarCheck}
          tone="cyan"
        />
        <StatCard
          label="Partial Payments"
          value={partialCount}
          subtext="Students partial paid"
          icon={Receipt}
          tone="purple"
          onClick={() => setStatusFilter('Partial Paid')}
        />
        <StatCard
          label="Unpaid Students"
          value={unpaidCount}
          subtext="Zero payment so far"
          icon={AlertTriangle}
          tone="pink"
          className="col-span-2 sm:col-span-1"
          onClick={() => setStatusFilter('Unpaid')}
        />
      </div>

      {/* Formula Bar */}
      <Card className="border-[#C7D2FE]/70 bg-gradient-to-r from-[#EEF2FF]/65 via-white to-[#F0F9FF]/65">
        <CardContent className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 text-xs">
          <div className="font-medium text-[#17233B]">
            Receivable Formula:{' '}
            <span className="font-mono text-[#2563EB]">
              Prev Dues ({formatCurrency(finance.previousOutstandingBilled, settings.currencySymbol)}) +
              Charges ({formatCurrency(finance.totalBilledIncome, settings.currencySymbol)}) −
              Disc ({formatCurrency(finance.totalDiscounts + finance.totalWaivers, settings.currencySymbol)}) −
              Paid ({formatCurrency(finance.actualCashCollected, settings.currencySymbol)}) ={' '}
              {formatCurrency(finance.totalNetReceivables, settings.currencySymbol)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 no-print">
            <Button variant="outline" size="sm" onClick={handleExportCsv}>
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportPdf}>
              <Download className="h-3.5 w-3.5" />
              PDF
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()} className="hidden sm:inline-flex">
              <Printer className="h-3.5 w-3.5" />
              Print
            </Button>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="ledger">
        <TabsList className="w-full justify-start overflow-x-auto no-print">
          <TabsTrigger value="ledger">Student Ledger ({filteredRows.length})</TabsTrigger>
          <TabsTrigger value="analytics">Charts &amp; Methods</TabsTrigger>
          {adminMode && <TabsTrigger value="structure">Class Fees</TabsTrigger>}
        </TabsList>

        <TabsContent value="ledger" className="space-y-3">
          {/* Search & Filters */}
          <Card className="no-print">
            <CardContent className="grid grid-cols-2 gap-2 p-2.5 sm:p-3.5 sm:grid-cols-4">
              <div className="relative col-span-2 sm:col-span-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search student, roll #, ref..."
                  className="pl-9"
                />
              </div>
              <Select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Classes' },
                  ...sortedClasses
                    .filter((c) => (adminMode ? selectedCampusId === 'all' || c.campusId === selectedCampusId : assignedClassSet.has(c.id)))
                    .map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                options={[
                  { value: 'all', label: 'All Fee Statuses' },
                  { value: 'Paid', label: 'Paid' },
                  { value: 'Partial Paid', label: 'Partial Paid' },
                  { value: 'Unpaid', label: 'Unpaid' },
                  { value: 'Advance Payment', label: 'Advance Payment' },
                ]}
              />
              <Select
                className="col-span-2 sm:col-span-1"
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Methods' },
                  { value: 'Cash', label: 'Cash' },
                  { value: 'JazzCash', label: 'JazzCash' },
                  { value: 'Easypaisa', label: 'Easypaisa' },
                ]}
              />
            </CardContent>
          </Card>

          {/* Mobile Student Fee Cards */}
          <div className="space-y-2 md:hidden">
            {filteredRows.length === 0 ? (
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center text-xs text-[#64748B]">
                No student fee ledger records yet. Add students to generate fee ledgers automatically.
              </div>
            ) : (
              filteredRows.map((row) => (
                <div
                  key={row.student.id}
                  className="rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-xs hover:border-[#4F46E5]/40 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate(`/students/${row.student.id}`)}
                        className="text-left text-[13px] font-bold text-[#0F172A] hover:text-[#4F46E5] truncate block cursor-pointer"
                      >
                        {row.student.firstName} {row.student.lastName}
                      </button>
                      <div className="text-[11px] text-[#64748B]">
                        <span className="font-mono font-semibold text-[#0369A1]">#{row.student.rollNo}</span>
                        {' · '}
                        <span>{row.className}</span>
                      </div>
                    </div>
                    <StatusBadge label={row.summary.displayFeeStatus} />
                  </div>
                  <div className="grid grid-cols-3 gap-2 rounded-lg border border-[#E0E7FF]/70 bg-gradient-to-r from-[#F0F9FF] via-[#F8FAFC] to-[#EEF2FF]/70 p-2 text-[11px]">
                    <div>
                      <div className="text-[10px] text-[#64748B]">Monthly</div>
                      <div className="font-mono font-semibold tabular-nums">
                        {formatCurrency(row.summary.currentMonthBilled, settings.currencySymbol)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#64748B]">Paid</div>
                      <div className="font-mono font-semibold text-[#16A34A] tabular-nums">
                        {formatCurrency(row.summary.netCashCollected, settings.currencySymbol)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#64748B]">Balance</div>
                      <div
                        className={`font-mono font-bold tabular-nums ${
                          row.summary.remainingBalance > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                        }`}
                      >
                        {formatCurrency(row.summary.remainingBalance, settings.currencySymbol)}
                      </div>
                    </div>
                  </div>
                  {canReceiveFee && (
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[11px] text-[#64748B] truncate">
                        {row.latestMethod !== '—' ? `${row.latestMethod}${row.latestRef ? ` (${row.latestRef})` : ''}` : 'No payments yet'}
                      </span>
                      <Button
                        size="sm"
                        variant={row.summary.remainingBalance > 0 ? 'primary' : 'outline'}
                        onClick={() => navigate(`/cash-desk?studentId=${row.student.id}`)}
                      >
                        Receive Fee
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <Card className="hidden md:block print-full-width">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Roll #</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>Month</TableHead>
                    <TableHead className="text-right">Monthly Fee</TableHead>
                    <TableHead className="text-right">Prev Dues</TableHead>
                    <TableHead className="text-right">Discount</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Method / Ref</TableHead>
                    <TableHead>Date</TableHead>
                    {canReceiveFee && <TableHead className="text-right no-print">Action</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={canReceiveFee ? 13 : 12}
                        className="py-10 text-center text-xs text-[#64748B]"
                      >
                        No student fee ledger records yet. Add students to generate fee ledgers automatically.
                      </TableCell>
                    </TableRow>
                  ) : null}
                  {filteredRows.map((row) => (
                    <TableRow key={row.student.id}>
                      <TableCell className="font-mono text-xs font-semibold tabular-nums">
                        #{row.student.rollNo}
                      </TableCell>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => navigate(`/students/${row.student.id}`)}
                          className="text-left font-semibold text-[#0B1736] hover:text-[#2563EB] cursor-pointer"
                        >
                          {row.student.firstName} {row.student.lastName}
                        </button>
                        <div className="font-mono text-[11px] text-[#64748B]">
                          {row.student.admissionNo}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">{row.className}</TableCell>
                      <TableCell className="font-mono text-xs tabular-nums">{currentMonthIso}</TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {formatCurrency(row.summary.currentMonthBilled, settings.currencySymbol)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {row.summary.previousOutstanding > 0 ? (
                          <span className="text-[#DC2626] font-semibold">
                            {formatCurrency(row.summary.previousOutstanding, settings.currencySymbol)}
                          </span>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums text-[#64748B]">
                        {row.summary.discountsTotal + row.summary.waiversTotal > 0
                          ? formatCurrency(
                              row.summary.discountsTotal + row.summary.waiversTotal,
                              settings.currencySymbol
                            )
                          : '—'}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold text-[#16A34A] tabular-nums">
                        {formatCurrency(row.summary.netCashCollected, settings.currencySymbol)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-bold tabular-nums">
                        {row.summary.remainingBalance > 0 ? (
                          <span className="text-[#DC2626]">
                            {formatCurrency(row.summary.remainingBalance, settings.currencySymbol)}
                          </span>
                        ) : (
                          <span className="text-[#16A34A]">
                            {formatCurrency(0, settings.currencySymbol)}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge label={row.summary.displayFeeStatus} />
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="font-medium text-[#17233B]">{row.latestMethod}</div>
                        {row.latestRef && (
                          <div className="font-mono text-[11px] text-[#2563EB]">{row.latestRef}</div>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-[#64748B] tabular-nums">
                        {row.latestDate !== '—' ? formatDate(row.latestDate) : '—'}
                      </TableCell>
                      {canReceiveFee && (
                        <TableCell className="text-right no-print">
                          <Button
                            size="sm"
                            variant={row.summary.remainingBalance > 0 ? 'primary' : 'outline'}
                            onClick={() => navigate(`/cash-desk?studentId=${row.student.id}`)}
                          >
                            Receive Fee
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Class-Wise Fee Collection vs Pending</CardTitle>
              <CardDescription>Real-time ledger comparison across academy classes</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              {classChartData.length === 0 || scopedStudents.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-xs text-[#64748B]">
                  <p className="font-medium text-[#25205B]">No class fee chart data yet</p>
                  <p className="mt-1">Enroll active students to visualize class-wise collection vs pending fees.</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={classChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip formatter={(v) => formatCurrency(Number(v ?? 0), settings.currencySymbol)} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="Collected" fill="#16A34A" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Pending" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Collections by Payment Method</CardTitle>
              <CardDescription>Breakdown across Cash, JazzCash, and Easypaisa</CardDescription>
            </CardHeader>
            <CardContent className="h-72 flex flex-col sm:flex-row items-center gap-4">
              {methodChartData.length === 0 ? (
                <div className="flex h-full w-full flex-col items-center justify-center text-center text-xs text-[#64748B]">
                  <p className="font-medium text-[#25205B]">No fee payments recorded yet</p>
                  <p className="mt-1">Receive fees in Cash, JazzCash, or Easypaisa to see method totals.</p>
                </div>
              ) : (
                <>
                  <div className="h-56 w-full sm:w-1/2">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={methodChartData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={45}
                          outerRadius={78}
                          paddingAngle={3}
                        >
                          {methodChartData.map((_, idx) => (
                            <Cell key={idx} fill={METHOD_COLORS[idx % METHOD_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v) => formatCurrency(Number(v ?? 0), settings.currencySymbol)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="w-full sm:w-1/2 space-y-2.5">
                    {methodChartData.map((item, idx) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: METHOD_COLORS[idx % METHOD_COLORS.length] }}
                          />
                          <span className="font-medium text-[#17233B]">{item.name}</span>
                        </div>
                        <span className="font-mono font-bold text-[#16A34A] tabular-nums">
                          {formatCurrency(item.value, settings.currencySymbol)}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {adminMode && (
          <TabsContent value="structure">
            <Card>
              <CardHeader>
                <CardTitle>Class-Wise Monthly Fee Structure</CardTitle>
                <CardDescription>
                  Update default monthly tuition and admission fee per class (Super Admin only). Click Save to persist changes to Firebase.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-[#E2E8F0] md:hidden">
                  {sortedClasses.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-[#64748B]">
                      No classes configured yet. Check Settings → Fixed Classes &amp; Fees.
                    </div>
                  ) : (
                    sortedClasses.map((cls) => {
                      const draft = classFeeDrafts[cls.id] ?? {
                        monthlyFee: String(cls.monthlyFee),
                        admissionFee: String(cls.admissionFee),
                      };
                      const monthlyNum = Math.max(0, Number(draft.monthlyFee) || 0);
                      const admissionNum = Math.max(0, Number(draft.admissionFee) || 0);
                      const isDirty =
                        monthlyNum !== cls.monthlyFee || admissionNum !== cls.admissionFee;
                      return (
                        <div key={cls.id} className="p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold text-[#0B1736]">{cls.name}</div>
                              <div className="text-[11px] text-[#64748B]">
                                {campuses.find((c) => c.id === cls.campusId)?.name}
                              </div>
                            </div>
                            <Button
                              size="sm"
                              variant={isDirty ? 'primary' : 'outline'}
                              disabled={!isDirty || savingClassId === cls.id}
                              onClick={async () => {
                                setSavingClassId(cls.id);
                                try {
                                  await updateClass(cls.id, {
                                    monthlyFee: monthlyNum,
                                    admissionFee: admissionNum,
                                  });
                                  toast.success(`Saved fee structure for ${cls.name}`);
                                } catch (err) {
                                  toast.error(
                                    err instanceof Error ? err.message : 'Failed to save fee structure'
                                  );
                                } finally {
                                  setSavingClassId(null);
                                }
                              }}
                            >
                              {savingClassId === cls.id ? 'Saving...' : isDirty ? 'Save' : 'Saved'}
                            </Button>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <Label className="text-[11px]">Monthly Tuition</Label>
                              <Input
                                type="number"
                                min={0}
                                className="font-mono tabular-nums"
                                value={draft.monthlyFee}
                                onChange={(e) =>
                                  setClassFeeDrafts((prev) => ({
                                    ...prev,
                                    [cls.id]: { ...draft, monthlyFee: e.target.value },
                                  }))
                                }
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[11px]">Admission Fee</Label>
                              <Input
                                type="number"
                                min={0}
                                className="font-mono tabular-nums"
                                value={draft.admissionFee}
                                onChange={(e) =>
                                  setClassFeeDrafts((prev) => ({
                                    ...prev,
                                    [cls.id]: { ...draft, admissionFee: e.target.value },
                                  }))
                                }
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Class</TableHead>
                        <TableHead>Campus</TableHead>
                        <TableHead>Monthly Tuition</TableHead>
                        <TableHead>Admission Fee</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedClasses.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="py-8 text-center text-xs text-[#64748B]">
                            No classes configured yet. Check Settings → Fixed Classes &amp; Fees.
                          </TableCell>
                        </TableRow>
                      ) : (
                        sortedClasses.map((cls) => {
                          const draft = classFeeDrafts[cls.id] ?? {
                            monthlyFee: String(cls.monthlyFee),
                            admissionFee: String(cls.admissionFee),
                          };
                          const monthlyNum = Math.max(0, Number(draft.monthlyFee) || 0);
                          const admissionNum = Math.max(0, Number(draft.admissionFee) || 0);
                          const isDirty =
                            monthlyNum !== cls.monthlyFee || admissionNum !== cls.admissionFee;
                          return (
                            <TableRow key={cls.id}>
                              <TableCell className="font-semibold text-[#0B1736]">{cls.name}</TableCell>
                              <TableCell className="text-xs text-[#64748B]">
                                {campuses.find((c) => c.id === cls.campusId)?.name}
                              </TableCell>
                              <TableCell className="w-40">
                                <Input
                                  type="number"
                                  min={0}
                                  className="font-mono tabular-nums"
                                  value={draft.monthlyFee}
                                  onChange={(e) =>
                                    setClassFeeDrafts((prev) => ({
                                      ...prev,
                                      [cls.id]: { ...draft, monthlyFee: e.target.value },
                                    }))
                                  }
                                />
                              </TableCell>
                              <TableCell className="w-40">
                                <Input
                                  type="number"
                                  min={0}
                                  className="font-mono tabular-nums"
                                  value={draft.admissionFee}
                                  onChange={(e) =>
                                    setClassFeeDrafts((prev) => ({
                                      ...prev,
                                      [cls.id]: { ...draft, admissionFee: e.target.value },
                                    }))
                                  }
                                />
                              </TableCell>
                              <TableCell className="text-right">
                                <Button
                                  size="sm"
                                  variant={isDirty ? 'primary' : 'outline'}
                                  disabled={!isDirty || savingClassId === cls.id}
                                  onClick={async () => {
                                    setSavingClassId(cls.id);
                                    try {
                                      await updateClass(cls.id, {
                                        monthlyFee: monthlyNum,
                                        admissionFee: admissionNum,
                                      });
                                      toast.success(`Saved fee structure for ${cls.name}`);
                                    } catch (err) {
                                      toast.error(
                                        err instanceof Error ? err.message : 'Failed to save fee structure'
                                      );
                                    } finally {
                                      setSavingClassId(null);
                                    }
                                  }}
                                >
                                  {savingClassId === cls.id ? 'Saving...' : isDirty ? 'Save' : 'Saved'}
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {/* Admin-only Add Fee / Previous Due Drawer */}
      {adminMode && (
        <FormDrawer
          open={chargeDrawer}
          onOpenChange={setChargeDrawer}
          title="Add Fee Charge or Previous Dues"
          footer={
            <>
              <Button variant="outline" onClick={() => setChargeDrawer(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={postingAction}
                onClick={() => {
                  const stu = students.find((s) => s.id === chargeForm.studentId);
                  if (!stu || chargeForm.amount <= 0) {
                    toast.error('Select a valid student and positive amount.');
                    return;
                  }
                  setPostingAction(true);
                  void addFeeCharge({
                    studentId: stu.id,
                    campusId: stu.campusId,
                    type: chargeForm.type,
                    amount: chargeForm.amount,
                    billingMonth: chargeForm.billingMonth,
                    description: chargeForm.description,
                  })
                    .then(() => {
                      toast.success(
                        `Posted ${formatCurrency(chargeForm.amount, settings.currencySymbol)} to ${stu.firstName}'s ledger`
                      );
                      setChargeDrawer(false);
                    })
                    .catch((err) => {
                      toast.error(err instanceof Error ? err.message : 'Failed to post charge.');
                    })
                    .finally(() => setPostingAction(false));
                }}
              >
                {postingAction ? 'Posting...' : 'Post Charge'}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Student</Label>
              <Select
                value={chargeForm.studentId}
                onChange={(e) => setChargeForm((f) => ({ ...f, studentId: e.target.value }))}
                options={scopedStudents.map((s) => ({
                  value: s.id,
                  label: `Roll #${s.rollNo} — ${s.firstName} ${s.lastName} (${s.admissionNo})`,
                }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Charge Type</Label>
              <Select
                value={chargeForm.type}
                onChange={(e) =>
                  setChargeForm((f) => ({ ...f, type: e.target.value as typeof chargeForm.type }))
                }
                options={[
                  { value: 'previous_due', label: 'Previous Dues / Arrears' },
                  { value: 'monthly_tuition', label: 'Monthly Tuition Charge' },
                  { value: 'special_charge', label: 'Special Charge / Fine' },
                ]}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Amount ({settings.currencySymbol})</Label>
                <Input
                  type="number"
                  min={1}
                  value={chargeForm.amount}
                  onChange={(e) => setChargeForm((f) => ({ ...f, amount: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Fee Month</Label>
                <Input
                  type="month"
                  value={chargeForm.billingMonth}
                  onChange={(e) => setChargeForm((f) => ({ ...f, billingMonth: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input
                value={chargeForm.description}
                onChange={(e) => setChargeForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
          </div>
        </FormDrawer>
      )}

      {/* Admin-only Discount / Waiver Drawer */}
      {adminMode && (
        <FormDrawer
          open={discountDrawer}
          onOpenChange={setDiscountDrawer}
          title="Apply Fee Discount or Waiver"
          footer={
            <>
              <Button variant="outline" onClick={() => setDiscountDrawer(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={postingAction}
                onClick={() => {
                  const stu = students.find((s) => s.id === discountForm.studentId);
                  if (!stu || discountForm.amount <= 0) {
                    toast.error('Select a student and enter a positive amount.');
                    return;
                  }
                  setPostingAction(true);
                  void recordWaiverOrDiscount({
                    studentId: stu.id,
                    campusId: stu.campusId,
                    type: discountForm.type,
                    amount: discountForm.amount,
                    description: discountForm.description,
                  })
                    .then(() => {
                      toast.success(`Applied ${discountForm.type} to ${stu.firstName} ${stu.lastName}`);
                      setDiscountDrawer(false);
                    })
                    .catch((err) => {
                      toast.error(err instanceof Error ? err.message : 'Failed to apply concession.');
                    })
                    .finally(() => setPostingAction(false));
                }}
              >
                {postingAction ? 'Applying...' : 'Apply Concession'}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Student</Label>
              <Select
                value={discountForm.studentId}
                onChange={(e) => setDiscountForm((f) => ({ ...f, studentId: e.target.value }))}
                options={scopedStudents.map((s) => ({
                  value: s.id,
                  label: `Roll #${s.rollNo} — ${s.firstName} ${s.lastName}`,
                }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Concession Type</Label>
              <Select
                value={discountForm.type}
                onChange={(e) =>
                  setDiscountForm((f) => ({ ...f, type: e.target.value as 'discount' | 'waiver' }))
                }
                options={[
                  { value: 'discount', label: 'Fee Discount' },
                  { value: 'waiver', label: 'Principal Fee Waiver' },
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Amount ({settings.currencySymbol})</Label>
              <Input
                type="number"
                min={1}
                value={discountForm.amount}
                onChange={(e) => setDiscountForm((f) => ({ ...f, amount: Number(e.target.value) }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Approval Reason</Label>
              <Input
                value={discountForm.description}
                onChange={(e) => setDiscountForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
          </div>
        </FormDrawer>
      )}
    </div>
  );
}
