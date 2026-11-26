// Security rule verification specification matching security_spec.md Dirty Dozen cases.
// Reference assertions executed during security review and rules auditing.

export const DIRTY_DOZEN_SECURITY_CASES = [
  { id: 1, name: 'Unauthenticated read of /students', actor: 'unauth', op: 'get', path: '/students/stu_1', expect: 'DENY' },
  { id: 2, name: 'Unauthenticated write to /settings/academy', actor: 'unauth', op: 'set', path: '/settings/academy', expect: 'DENY' },
  { id: 3, name: 'Teacher escalates role to academy_owner in /users/{uid}', actor: 'teacher', op: 'update', path: '/users/t_uid', expect: 'DENY' },
  { id: 4, name: 'Teacher writes /admins/{uid}', actor: 'teacher', op: 'set', path: '/admins/t_uid', expect: 'DENY' },
  { id: 5, name: 'Teacher creates student in unassigned classId', actor: 'teacher', op: 'create', path: '/students/stu_2', expect: 'DENY' },
  { id: 6, name: 'Teacher deletes feeLedger entry', actor: 'teacher', op: 'delete', path: '/feeLedger/pay_1', expect: 'DENY' },
  { id: 7, name: 'Teacher reverses feeLedger payment', actor: 'teacher', op: 'update', path: '/feeLedger/pay_1', expect: 'DENY' },
  { id: 8, name: 'Teacher creates payment while canReceiveFee is false', actor: 'teacher', op: 'create', path: '/feeLedger/pay_2', expect: 'DENY' },
  { id: 9, name: 'Negative amount on feeLedger payment', actor: 'admin', op: 'create', path: '/feeLedger/pay_3', expect: 'DENY' },
  { id: 10, name: 'Inactive teacher writes attendance', actor: 'inactive_teacher', op: 'set', path: '/attendance/2026-11-25_stu_1', expect: 'DENY' },
  { id: 11, name: 'Spoofed actorUid in /auditLogs or mutating createdAt', actor: 'teacher', op: 'create', path: '/auditLogs/log_1', expect: 'DENY' },
  { id: 12, name: 'Storing loginPassword field in /teachers/{id}', actor: 'admin', op: 'create', path: '/teachers/t1', expect: 'DENY' },
] as const;
