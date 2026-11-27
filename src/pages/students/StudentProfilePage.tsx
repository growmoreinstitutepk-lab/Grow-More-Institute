import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckSquare,
  CreditCard,
  Download,
  Edit3,
  MessageSquareWarning,
  Printer,
  Receipt,
  Users,
} from 'lucide-react';
import { useErpStore } from '@/store/useErpStore';
import { calculateStudentLedgerSummary } from '@/lib/accounting';
import { generateStudentIdCardPdf, generateStudentProfilePdf } from '@/lib/exportUtils';
import { isAdminRole } from '@/lib/permissions';
import { formatCurrency, formatDate } from '@/lib/utils';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

export function StudentProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const session = useErpStore((s) => s.session);
  const students = useErpStore((s) => s.students);
  const campuses = useErpStore((s) => s.campuses);
  const classes = useErpStore((s) => s.classes);
  const sections = useErpStore((s) => s.sections);
  const groups = useErpStore((s) => s.groups);
  const subjects = useErpStore((s) => s.subjects);
  const feeLedger = useErpStore((s) => s.feeLedger);
  const studentAttendance = useErpStore((s) => s.studentAttendance);
  const examMarks = useErpStore((s) => s.examMarks);
  const disciplineRecords = useErpStore((s) => s.disciplineRecords);
  const settings = useErpStore((s) => s.settings);
  const openEditStudentModal = useErpStore((s) => s.openEditStudentModal);

  const adminMode = isAdminRole(session.role);
  const perms = settings.teacherPermissions;
  const canEditStudent = adminMode || perms.canEditStudent;
  const canViewFees = adminMode || perms.canViewFees;
  const canReceiveFee = adminMode || perms.canReceiveFee;
  const canMarkAttendance = adminMode || perms.canMarkAttendance;
  const canSubmitComplaints = adminMode || perms.canSubmitComplaints;

  const student = students.find((s) => s.id === id);

  if (!student) {
    return (
      <EmptyState
        title="Student Record Not Found"
        description="The requested student profile could not be located in the active directory."
        actionLabel="Return to Directory"
        onAction={() => navigate('/students')}
      />
    );
  }

  const campus = campuses.find((c) => c.id === student.campusId);
  const cls = classes.find((c) => c.id === student.classId);
  const section = sections.find((s) => s.id === student.sectionId);
  const group = groups.find((g) => g.id === student.groupId);

  const ledgerEntries = feeLedger.filter((e) => e.studentId === student.id);
  const ledgerSummary = calculateStudentLedgerSummary(ledgerEntries, student.advanceBalance);
  const attendanceRecords = [...studentAttendance.filter((a) => a.studentId === student.id)].sort(
    (a, b) => b.date.localeCompare(a.date)
  );
  const marks = examMarks.filter((m) => m.studentId === student.id);
  const complaints = disciplineRecords.filter((d) => d.studentId === student.id);
  const siblings = students.filter((s) => student.siblingIds.includes(s.id));

  const presentCount = attendanceRecords.filter((a) => a.status === 'present').length;
  const absentCount = attendanceRecords.filter((a) => a.status === 'absent').length;
  const lateCount = attendanceRecords.filter((a) => a.status === 'late').length;
  const leaveCount = attendanceRecords.filter((a) => a.status === 'leave').length;
  const attendanceRate =
    attendanceRecords.length > 0
      ? Math.round(((presentCount + lateCount) / attendanceRecords.length) * 100)
      : 100;

  const monthlyFee =
    student.monthlyFeeOverride ?? cls?.monthlyFee ?? settings.defaultMonthlyFee;
  const subjectMap = Object.fromEntries(subjects.map((sub) => [sub.id, sub.name]));

  const handleDownloadProfilePdf = () => {
    generateStudentProfilePdf({
      student,
      className: cls?.name ?? '',
      sectionName: section?.name ?? '',
      campusName: campus?.name ?? '',
      groupName: group?.name ?? '',
      ledgerEntries,
      marks,
      subjectMap,
      academyName: settings.academyName,
      currencySymbol: settings.currencySymbol,
    });
    toast.success('Downloaded Student Profile PDF');
  };

  const handleDownloadIdCard = () => {
    generateStudentIdCardPdf({
      student,
      className: cls?.name ?? '',
      sectionName: section?.name ?? '',
      campusName: campus?.name ?? '',
      academyName: settings.academyName,
      validity: settings.idCardValidity,
    });
    toast.success('Downloaded Student ID Card PDF');
  };

  return (
    <div className="space-y-3.5 sm:space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <Button variant="ghost" size="sm" onClick={() => navigate('/students')}>
          <ArrowLeft className="h-4 w-4" />
          Back to Students
        </Button>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {canEditStudent && (
            <Button variant="outline" size="sm" onClick={() => openEditStudentModal(student)}>
              <Edit3 className="h-3.5 w-3.5 text-[#5B55F4]" />
              Edit
            </Button>
          )}
          {canMarkAttendance && (
            <Button variant="outline" size="sm" onClick={() => navigate('/attendance')}>
              <CheckSquare className="h-3.5 w-3.5 text-[#16A34A]" />
              Attendance
            </Button>
          )}
          {canSubmitComplaints && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/complaints?action=new&studentId=${student.id}`)}
            >
              <MessageSquareWarning className="h-3.5 w-3.5 text-[#F59E0B]" />
              Complaint
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={handleDownloadIdCard}>
            <CreditCard className="h-3.5 w-3.5" />
            ID Card
          </Button>
          <Button variant="outline" size="sm" onClick={handleDownloadProfilePdf}>
            <Download className="h-3.5 w-3.5" />
            PDF
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()} className="hidden sm:inline-flex">
            <Printer className="h-3.5 w-3.5" />
            Print
          </Button>
          {canReceiveFee && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate(`/cash-desk?studentId=${student.id}`)}
            >
              <Receipt className="h-3.5 w-3.5" />
              Receive Fee
            </Button>
          )}
        </div>
      </div>

      {/* Compact Student Profile Banner */}
      <Card className="overflow-hidden print-full-width">
        <div className="bg-gradient-to-r from-[#1E1E5A] via-[#3730A3] to-[#5B55F4] px-4 py-3.5 sm:px-5 sm:py-4 text-white">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <img
                src={student.photoUrl}
                alt={`${student.firstName} ${student.lastName}`}
                referrerPolicy="no-referrer"
                className="h-14 w-14 sm:h-16 sm:w-16 rounded-xl border border-white/25 object-cover bg-white shrink-0"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight truncate">
                    {student.firstName} {student.lastName}
                  </h1>
                  <StatusBadge label={student.status} />
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] sm:text-xs text-[#CBD5E1]">
                  <span className="font-mono text-[#67E8F9] font-semibold">
                    Roll #{student.rollNo}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{student.admissionNo}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {cls?.name} ({section?.name})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Father: {student.guardian.fatherName}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-white/15 pt-2.5 sm:border-t-0 sm:pt-0 text-left sm:text-right">
              <div>
                <div className="text-[10px] sm:text-[11px] text-[#CBD5E1]">Attendance</div>
                <div className="font-mono text-sm sm:text-base font-bold text-[#4ADE80] tabular-nums">
                  {attendanceRate}%
                </div>
              </div>
              <div>
                <div className="text-[10px] sm:text-[11px] text-[#CBD5E1]">Monthly Fee</div>
                <div className="font-mono text-sm sm:text-base font-bold text-white tabular-nums">
                  {formatCurrency(monthlyFee, settings.currencySymbol)}
                </div>
              </div>
              {canViewFees && (
                <div>
                  <div className="text-[10px] sm:text-[11px] text-[#CBD5E1]">Fee Balance</div>
                  <div className="font-mono text-sm sm:text-base font-bold text-[#67E8F9] tabular-nums">
                    {formatCurrency(ledgerSummary.remainingBalance, settings.currencySymbol)}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Clean Focused Tabs */}
      <Tabs defaultValue="info">
        <TabsList className="w-full justify-start overflow-x-auto no-print">
          <TabsTrigger value="info">Student &amp; Guardian Info</TabsTrigger>
          <TabsTrigger value="attendance">Attendance History ({attendanceRecords.length})</TabsTrigger>
          {canViewFees && <TabsTrigger value="fees">Fee &amp; Payment History</TabsTrigger>}
          <TabsTrigger value="complaints">Complaints History ({complaints.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="info" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Personal &amp; Guardian Particulars</CardTitle>
              <CardDescription>Complete admission and contact record</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-sm">
              <div>
                <span className="text-xs text-[#64748B]">Full Name</span>
                <p className="font-semibold">{student.firstName} {student.lastName}</p>
              </div>
              <div>
                <span className="text-xs text-[#64748B]">Father / Guardian</span>
                <p className="font-semibold">{student.guardian.fatherName}</p>
              </div>
              <div>
                <span className="text-xs text-[#64748B]">Guardian Phone</span>
                <p className="font-mono text-xs">{student.guardian.guardianPhone}</p>
              </div>
              <div>
                <span className="text-xs text-[#64748B]">Date of Birth</span>
                <p className="font-medium">{formatDate(student.dateOfBirth)}</p>
              </div>
              <div>
                <span className="text-xs text-[#64748B]">Gender / Blood</span>
                <p className="font-medium">{student.gender} · {student.bloodGroup}</p>
              </div>
              <div>
                <span className="text-xs text-[#64748B]">Admission Date</span>
                <p className="font-medium">{formatDate(student.admissionDate)}</p>
              </div>
              <div>
                <span className="text-xs text-[#64748B]">Class &amp; Section</span>
                <p className="font-medium">{cls?.name} · {section?.name}</p>
              </div>
              <div>
                <span className="text-xs text-[#64748B]">Campus</span>
                <p className="font-medium">{campus?.name}</p>
              </div>
              <div>
                <span className="text-xs text-[#64748B]">Student Phone</span>
                <p className="font-mono text-xs">{student.phone}</p>
              </div>
              <div className="sm:col-span-3">
                <span className="text-xs text-[#64748B]">Home Address</span>
                <p className="font-medium">{student.guardian.address}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Fee &amp; Family Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Monthly Fee</span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatCurrency(monthlyFee, settings.currencySymbol)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Discount</span>
                <span className="font-mono font-semibold tabular-nums">{student.discountPercent}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Advance Credit</span>
                <span className="font-mono font-semibold text-[#2563EB] tabular-nums">
                  {formatCurrency(ledgerSummary.advanceCreditAvailable, settings.currencySymbol)}
                </span>
              </div>
              {siblings.length > 0 && (
                <div className="border-t border-[#E2E8F0] pt-3 space-y-2">
                  <div className="text-xs font-semibold text-[#64748B]">Linked Siblings</div>
                  {siblings.map((sib) => (
                    <button
                      key={sib.id}
                      type="button"
                      onClick={() => navigate(`/students/${sib.id}`)}
                      className="flex w-full items-center justify-between rounded-xl border border-[#E2E8F0] p-2.5 text-left hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <span className="flex items-center gap-2 text-xs font-semibold">
                        <Users className="h-3.5 w-3.5 text-[#2563EB]" />
                        {sib.firstName} {sib.lastName}
                      </span>
                      <span className="text-[11px] text-[#64748B]">
                        {classes.find((c) => c.id === sib.classId)?.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance">
          <Card>
            <CardHeader>
              <CardTitle>Attendance History — {attendanceRate}% Overall</CardTitle>
              <CardDescription>
                Present: {presentCount} · Absent: {absentCount} · Late: {lateCount} · Leave: {leaveCount}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-[#E2E8F0] md:hidden">
                {attendanceRecords.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[#64748B]">
                    No attendance records marked for this student yet.
                  </div>
                ) : (
                  attendanceRecords.map((rec) => (
                    <div key={rec.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-[#17233B] tabular-nums">
                          {formatDate(rec.date)}
                        </div>
                        <div className="truncate text-[11px] text-[#64748B]">
                          {rec.remarks || `By ${rec.markedBy}`}
                        </div>
                      </div>
                      <StatusBadge label={rec.status} />
                    </div>
                  ))
                )}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Remarks</TableHead>
                      <TableHead>Marked By</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {attendanceRecords.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="py-8 text-center text-xs text-[#64748B]">
                          No attendance records marked for this student yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      attendanceRecords.map((rec) => (
                        <TableRow key={rec.id}>
                          <TableCell className="font-mono text-xs tabular-nums">
                            {formatDate(rec.date)}
                          </TableCell>
                          <TableCell>
                            <StatusBadge label={rec.status} />
                          </TableCell>
                          <TableCell className="text-xs text-[#64748B]">{rec.remarks ?? '—'}</TableCell>
                          <TableCell className="text-xs text-[#64748B]">{rec.markedBy}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {canViewFees && (
          <TabsContent value="fees">
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0 gap-2">
                <div className="min-w-0">
                  <CardTitle>Fee &amp; Payment History</CardTitle>
                  <CardDescription>
                    Billed: {formatCurrency(ledgerSummary.totalBilledFees, settings.currencySymbol)} · Paid: {formatCurrency(ledgerSummary.netCashCollected, settings.currencySymbol)} · Remaining: {formatCurrency(ledgerSummary.remainingBalance, settings.currencySymbol)}
                  </CardDescription>
                </div>
                {canReceiveFee && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => navigate(`/cash-desk?studentId=${student.id}`)}
                  >
                    Receive Fee
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-[#E2E8F0] md:hidden">
                  {ledgerEntries.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-[#64748B]">
                      No fee bills or receipts recorded yet.
                    </div>
                  ) : (
                    ledgerEntries.map((entry) => (
                      <div
                        key={entry.id}
                        className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs ${
                          entry.isReversed ? 'opacity-50 line-through' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#17233B] truncate">
                            {entry.description}
                          </div>
                          <div className="font-mono text-[11px] text-[#64748B]">
                            {formatDate(entry.date)} · {entry.paymentMethod || entry.type.replace(/_/g, ' ')}
                          </div>
                        </div>
                        <span className="font-mono font-bold text-[#17233B] tabular-nums shrink-0">
                          {formatCurrency(entry.amount, settings.currencySymbol)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Month</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Method / Ref</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {ledgerEntries.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="py-8 text-center text-xs text-[#64748B]">
                            No fee bills or receipts recorded yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        ledgerEntries.map((entry) => (
                          <TableRow key={entry.id} className={entry.isReversed ? 'opacity-50 line-through' : ''}>
                            <TableCell className="font-mono text-xs tabular-nums">{formatDate(entry.date)}</TableCell>
                            <TableCell className="font-mono text-xs">{entry.billingMonth}</TableCell>
                            <TableCell className="text-xs capitalize">{entry.type.replace(/_/g, ' ')}</TableCell>
                            <TableCell className="text-sm">{entry.description}</TableCell>
                            <TableCell className="font-mono text-xs text-[#64748B]">
                              {entry.receiptNo
                                ? `${entry.receiptNo} · ${entry.paymentMethod}${entry.transactionRef ? ` (${entry.transactionRef})` : ''}`
                                : '—'}
                            </TableCell>
                            <TableCell className="text-right font-mono font-semibold tabular-nums">
                              {formatCurrency(entry.amount, settings.currencySymbol)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        <TabsContent value="complaints">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>Complaints History</CardTitle>
              {canSubmitComplaints && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate(`/complaints?action=new&studentId=${student.id}`)}
                >
                  Add Complaint
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {complaints.length === 0 ? (
                <p className="text-sm text-[#64748B]">No complaints recorded for this student.</p>
              ) : (
                complaints.map((d) => (
                  <div key={d.id} className="rounded-xl border border-[#E2E8F0] p-4 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-[#0B1736]">{d.title}</span>
                      <div className="flex items-center gap-1.5">
                        {d.priority && <StatusBadge label={d.priority} />}
                        <StatusBadge
                          label={
                            d.status === 'in_progress'
                              ? 'In Progress'
                              : d.status === 'pending'
                              ? 'Pending'
                              : 'Resolved'
                          }
                        />
                      </div>
                    </div>
                    <p className="text-xs text-[#64748B]">
                      {formatDate(d.date)} · {d.complaintCategory ?? 'Complaint'} · By {d.recordedBy}
                    </p>
                    <p className="text-sm text-[#17233B]">{d.description}</p>
                    {d.staffNotes && (
                      <p className="rounded-lg bg-[#F8FAFC] p-2 text-xs text-[#64748B]">
                        Note: {d.staffNotes}
                      </p>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
