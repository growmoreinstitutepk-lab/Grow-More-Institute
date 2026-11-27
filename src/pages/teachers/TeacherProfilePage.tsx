import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Mail, Printer, ShieldCheck, Users } from 'lucide-react';
import { useErpStore } from '@/store/useErpStore';
import { ASSETS } from '@/data/defaults';
import { getFixedClassOrder } from '@/data/fixedClasses';
import { isAdminRole, getEffectiveAssignedClassIds } from '@/lib/permissions';
import { formatDate } from '@/lib/utils';
import { EmptyState } from '@/components/shared/EmptyState';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

export function TeacherProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const session = useErpStore((s) => s.session);
  const userRecord = useErpStore((s) => s.userRecord);
  const rawStoredClasses = useErpStore((s) => s.rawStoredClasses);
  const staff = useErpStore((s) => s.staff);
  const campuses = useErpStore((s) => s.campuses);
  const subjects = useErpStore((s) => s.subjects);
  const classes = useErpStore((s) => s.classes);
  const sections = useErpStore((s) => s.sections);
  const students = useErpStore((s) => s.students);
  const sendTeacherPasswordResetEmail = useErpStore((s) => s.sendTeacherPasswordResetEmail);

  const adminMode = isAdminRole(session.role);
  const targetId = id ?? session.linkedTeacherId ?? '';
  const existingStaff =
    staff.find((m) => m.id === targetId) ??
    staff.find(
      (m) => m.email.trim().toLowerCase() === (session.email ?? '').trim().toLowerCase()
    );
  const effectiveAssignedIds = getEffectiveAssignedClassIds(userRecord, staff, rawStoredClasses);

  const member =
    existingStaff ??
    (!id && userRecord
      ? {
          id: userRecord.uid,
          campusId: campuses[0]?.id ?? 'camp_main',
          employeeNo: 'GMA-TCH',
          firstName: userRecord.name?.split(' ')[0] || session.name.split(' ')[0] || 'Teacher',
          lastName:
            userRecord.name?.split(' ').slice(1).join(' ') ||
            session.name.split(' ').slice(1).join(' ') ||
            '',
          roleType: 'teacher' as const,
          designation: 'Class Teacher',
          department: 'Academics',
          qualification: 'Faculty',
          phone: '',
          email: userRecord.email || session.email,
          joiningDate: new Date().toISOString().slice(0, 10),
          monthlySalary: 0,
          status: 'active' as const,
          assignedClassIds: effectiveAssignedIds,
          assignedSectionIds: [],
          assignedSubjectIds: [],
          photoUrl: ASSETS.principalAvatar,
          evaluations: [],
          documents: [],
        }
      : undefined);

  const [sendingReset, setSendingReset] = React.useState(false);

  if (!member) {
    return (
      <EmptyState
        title="Teacher Profile Not Found"
        description="The requested teacher profile is not available or has not been linked yet."
        actionLabel="Back to Dashboard"
        onAction={() => navigate(adminMode ? '/dashboard' : '/teacher-portal')}
      />
    );
  }

  const resolvedClassIds = adminMode
    ? member.assignedClassIds
    : effectiveAssignedIds.length > 0
    ? effectiveAssignedIds
    : member.assignedClassIds;

  const campus = campuses.find((c) => c.id === member.campusId);
  const assignedClasses = classes
    .filter((c) => resolvedClassIds.includes(c.id))
    .sort((a, b) => getFixedClassOrder(a.id) - getFixedClassOrder(b.id));
  const assignedSections = sections.filter((sec) =>
    (member.assignedSectionIds ?? []).includes(sec.id)
  );
  const assignedStudents = students.filter(
    (s) => s.status === 'active' && resolvedClassIds.includes(s.classId)
  );

  const handlePasswordReset = async () => {
    setSendingReset(true);
    try {
      await sendTeacherPasswordResetEmail(member.email);
      toast.success(`Password reset email sent to ${member.email}`);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Could not send reset email. Ensure Email/Password auth is enabled in Firebase.'
      );
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="space-y-3.5 sm:space-y-4">
      <div className="flex items-center justify-between no-print">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(adminMode ? '/dashboard' : '/teacher-portal')}
        >
          <ArrowLeft className="h-4 w-4" />
          {adminMode ? 'Back to Dashboard' : 'Back to Teacher Dashboard'}
        </Button>
        <Button variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="h-3.5 w-3.5" />
          Print Profile
        </Button>
      </div>

      {/* Navy-Purple Hero Card */}
      <Card className="overflow-hidden print-full-width">
        <div className="bg-gradient-to-r from-[#1E1E5A] via-[#3730A3] to-[#5B55F4] px-4 py-3.5 sm:px-5 sm:py-4 text-white flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <img
              src={member.photoUrl || ASSETS.principalAvatar}
              alt={`${member.firstName} ${member.lastName}`}
              referrerPolicy="no-referrer"
              className="h-14 w-14 rounded-xl border border-white/25 object-cover shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-lg sm:text-xl font-bold truncate">
                  {member.firstName} {member.lastName}
                </h1>
                <StatusBadge label={member.status} />
              </div>
              <div className="mt-0.5 text-[11px] sm:text-xs text-[#CBD5E1] truncate">
                <span className="font-mono text-[#67E8F9]">{member.employeeNo}</span> ·{' '}
                {member.designation} · {campus?.name}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 border-t border-white/15 pt-2 sm:border-t-0 sm:pt-0 text-left sm:text-right">
            <div>
              <div className="text-[10px] sm:text-[11px] text-[#CBD5E1]">Assigned Classes</div>
              <div className="font-mono text-base font-bold tabular-nums">
                {assignedClasses.length}
              </div>
            </div>
            <div>
              <div className="text-[10px] sm:text-[11px] text-[#CBD5E1]">Assigned Students</div>
              <div className="font-mono text-base font-bold text-[#67E8F9] tabular-nums">
                {assignedStudents.length}
              </div>
            </div>
          </div>
        </div>
      </Card>

      <Tabs defaultValue="overview">
        <TabsList className="w-full justify-start overflow-x-auto no-print">
          <TabsTrigger value="overview">Details &amp; Assigned Classes</TabsTrigger>
          <TabsTrigger value="students">My Students ({assignedStudents.length})</TabsTrigger>
          <TabsTrigger value="credentials">Portal Access &amp; Security</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Teacher Particulars</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-[#64748B]">Department</span>
                <p className="font-medium">{member.department}</p>
              </div>
              <div>
                <span className="text-xs text-[#64748B]">Qualification</span>
                <p className="font-medium">{member.qualification}</p>
              </div>
              <div>
                <span className="text-xs text-[#64748B]">Phone</span>
                <p className="font-mono text-xs">{member.phone || '—'}</p>
              </div>
              <div>
                <span className="text-xs text-[#64748B]">Login Email</span>
                <p className="text-xs break-all">{member.email}</p>
              </div>
              <div>
                <span className="text-xs text-[#64748B]">Joining Date</span>
                <p className="font-medium">{formatDate(member.joiningDate)}</p>
              </div>
              <div>
                <span className="text-xs text-[#64748B]">Campus</span>
                <p className="font-medium">{campus?.name}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Assigned Classes, Sections &amp; Subjects</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div>
                <div className="text-xs text-[#64748B]">Assigned Classes</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {assignedClasses.length === 0 ? (
                    <span className="text-xs text-[#94A3B8]">No classes assigned</span>
                  ) : (
                    assignedClasses.map((c) => (
                      <span
                        key={c.id}
                        className="rounded-md bg-[#DBEAFE] px-2.5 py-1 text-xs font-medium text-[#1D4ED8]"
                      >
                        {c.name}
                      </span>
                    ))
                  )}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#64748B]">Assigned Sections</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {assignedSections.length === 0 ? (
                    <span className="text-xs text-[#94A3B8]">All sections of assigned classes</span>
                  ) : (
                    assignedSections.map((sec) => {
                      const cls = classes.find((c) => c.id === sec.classId);
                      return (
                        <span
                          key={sec.id}
                          className="rounded-md bg-[#EDE9FE] px-2.5 py-1 text-xs font-medium text-[#6D28D9]"
                        >
                          {cls?.name} · Sec {sec.name}
                        </span>
                      );
                    })
                  )}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#64748B]">Subjects Taught</div>
                <div className="mt-1 font-medium">
                  {member.assignedSubjectIds
                    .map((sid) => subjects.find((s) => s.id === sid)?.name)
                    .filter(Boolean)
                    .join(' · ') || 'General Class Teacher'}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="students">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Assigned Students Roster</CardTitle>
                <CardDescription>Students currently enrolled in assigned classes</CardDescription>
              </div>
              <Users className="h-5 w-5 text-[#2563EB]" />
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-[#E2E8F0] md:hidden">
                {assignedStudents.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[#64748B]">
                    No active students in assigned classes yet.
                  </div>
                ) : (
                  assignedStudents.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => navigate(`/students/${st.id}`)}
                      className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#0B1736] truncate">
                          <span className="font-mono text-[#1E40AF] mr-1">#{st.rollNo}</span>
                          {st.firstName} {st.lastName}
                        </div>
                        <div className="text-[11px] text-[#64748B] truncate">
                          {classes.find((c) => c.id === st.classId)?.name} · S/O {st.guardian.fatherName}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-[#64748B] shrink-0">
                        {st.guardian.guardianPhone}
                      </span>
                    </button>
                  ))
                )}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Roll #</TableHead>
                      <TableHead>Adm No</TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead>Father Name</TableHead>
                      <TableHead>Contact</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {assignedStudents.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="py-8 text-center text-xs text-[#64748B]">
                          No active students in assigned classes yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      assignedStudents.map((st) => (
                        <TableRow key={st.id}>
                          <TableCell className="font-mono text-xs font-semibold tabular-nums">
                            #{st.rollNo}
                          </TableCell>
                          <TableCell className="font-mono text-xs">{st.admissionNo}</TableCell>
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => navigate(`/students/${st.id}`)}
                              className="font-semibold text-[#0B1736] hover:text-[#2563EB] cursor-pointer"
                            >
                              {st.firstName} {st.lastName}
                            </button>
                          </TableCell>
                          <TableCell className="text-xs">
                            {classes.find((c) => c.id === st.classId)?.name}
                          </TableCell>
                          <TableCell className="text-xs">{st.guardian.fatherName}</TableCell>
                          <TableCell className="font-mono text-xs">{st.guardian.guardianPhone}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="credentials">
          <Card className="max-w-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#5B55F4]" />
                Firebase Portal Authentication
              </CardTitle>
              <CardDescription>
                Passwords are managed securely by Firebase Authentication and are never stored in Firestore.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <Label>Authorized Login Email</Label>
                <Input value={member.email} disabled />
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
                This teacher can sign in via <strong className="text-[#17233B]">Google Sign-In</strong>{' '}
                using <span className="font-mono">{member.email}</span>, or use Email &amp; Password if
                configured.
              </div>
              <Button
                variant="primary"
                disabled={sendingReset}
                onClick={() => void handlePasswordReset()}
              >
                <Mail className="h-4 w-4" />
                {sendingReset ? 'Sending Reset Link...' : 'Send Password Reset Email'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
