import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Mail, Printer, ShieldCheck, Users } from 'lucide-react';
import { useErpStore } from '@/store/useErpStore';
import { ASSETS } from '@/data/defaults';
import { isAdminRole } from '@/lib/permissions';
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
  const staff = useErpStore((s) => s.staff);
  const campuses = useErpStore((s) => s.campuses);
  const subjects = useErpStore((s) => s.subjects);
  const classes = useErpStore((s) => s.classes);
  const sections = useErpStore((s) => s.sections);
  const students = useErpStore((s) => s.students);
  const sendTeacherPasswordResetEmail = useErpStore((s) => s.sendTeacherPasswordResetEmail);

  const adminMode = isAdminRole(session.role);
  const targetId = id ?? session.linkedTeacherId ?? '';
  const member = staff.find((m) => m.id === targetId);
  const [sendingReset, setSendingReset] = React.useState(false);

  if (!member) {
    return (
      <EmptyState
        title="Teacher Profile Not Found"
        description="The requested teacher profile is not available or has not been linked yet."
        actionLabel={adminMode ? 'Back to Teachers' : 'Back to Dashboard'}
        onAction={() => navigate(adminMode ? '/teachers' : '/teacher-portal')}
      />
    );
  }

  const campus = campuses.find((c) => c.id === member.campusId);
  const assignedClasses = classes.filter((c) => member.assignedClassIds.includes(c.id));
  const assignedSections = sections.filter((sec) =>
    (member.assignedSectionIds ?? []).includes(sec.id)
  );
  const assignedStudents = students.filter(
    (s) => s.status === 'active' && member.assignedClassIds.includes(s.classId)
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
    <div className="space-y-5">
      <div className="flex items-center justify-between no-print">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(adminMode ? '/teachers' : '/teacher-portal')}
        >
          <ArrowLeft className="h-4 w-4" />
          {adminMode ? 'Back to Teachers' : 'Back to Teacher Dashboard'}
        </Button>
        <Button variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          Print Profile
        </Button>
      </div>

      {/* Navy-Purple Hero Card */}
      <Card className="overflow-hidden print-full-width">
        <div className="bg-gradient-to-r from-[#1E1E5A] via-[#3730A3] to-[#5B55F4] px-6 py-5 text-white flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <img
              src={member.photoUrl || ASSETS.principalAvatar}
              alt={`${member.firstName} ${member.lastName}`}
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-xl border-2 border-white/20 object-cover"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-xl font-bold">
                  {member.firstName} {member.lastName}
                </h1>
                <StatusBadge label={member.status} />
              </div>
              <div className="mt-1 text-xs text-[#CBD5E1]">
                <span className="font-mono text-[#06B6D4]">{member.employeeNo}</span> ·{' '}
                {member.designation} · {campus?.name}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-5 text-right">
            <div>
              <div className="text-[11px] text-[#94A3B8]">Assigned Classes</div>
              <div className="font-mono text-lg font-bold tabular-nums">
                {assignedClasses.length}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#94A3B8]">Assigned Students</div>
              <div className="font-mono text-lg font-bold text-[#06B6D4] tabular-nums">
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
            <CardContent className="p-0 overflow-x-auto">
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
