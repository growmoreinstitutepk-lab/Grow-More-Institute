# Security Specification — Al Miftah Academy ERP

## Core Invariants
1. **Unauthenticated Deny**: No unauthenticated user (`request.auth == null`) may read, list, create, update, or delete any document in any collection.
2. **No Self-Privilege Escalation**: Regular users or teachers cannot create or modify `/admins/{uid}` or set `role: 'academy_owner'` in `/users/{uid}`. Only an existing Admin or the verified bootstrap owner (`growmoreinstitute.pk@gmail.com`) may grant Admin or Teacher roles.
3. **Admin vs Active Teacher Boundaries**:
   - Admins (`academy_owner` with active status, listed in `/admins/{uid}`, or verified bootstrap owner) have full authorized CRUD over academy data.
   - Inactive accounts (`status != 'active'`) are blocked from reading or writing operational collections.
   - Active Teachers are strictly scoped to their `assignedClassIds` for `students`, `attendance`, `feeLedger`, and `complaints`, AND gated by `settings/academy.teacherPermissions` (`canAddStudent`, `canEditStudent`, `canMarkAttendance`, `canViewFees`, `canReceiveFee`, `canSubmitComplaints`).
4. **Financial Integrity**:
   - Teachers CANNOT delete or reverse payments, apply arbitrary waivers/discounts, or add charges (only collect payments if `canReceiveFee == true`, with `amount > 0`).
   - Teachers CANNOT modify `/settings/academy`, `/teachers/*`, `/notices/*`, or `/users/*`.
   - `auditLogs` are append-only (`create` by active authenticated actor with matching `actorUid`, `read` by Admin only, no `update`/`delete`).
5. **No Passwords in Firestore**: `teachers` and `users` documents strictly forbid storing `loginPassword` or `password` fields.
6. **Input Validation & Bounds**: Document IDs match `^[a-zA-Z0-9_-]{1,128}$`, numeric amounts and roll numbers are bounded, strings have safe length limits, and `createdAt` is immutable on update.

## Dirty Dozen Adversarial Payloads
1. **Unauthenticated read of students**: `get /students/stu_1` with `auth: null` -> MUST DENY.
2. **Unauthenticated write to settings**: `set /settings/academy` with `auth: null` -> MUST DENY.
3. **Teacher escalates own role to academy_owner**: `update /users/teacherUid` changing `role` to `'academy_owner'` -> MUST DENY.
4. **Teacher adds self to admins collection**: `set /admins/teacherUid` -> MUST DENY.
5. **Teacher reads/writes student outside assigned classes**: `create /students/stu_other` with `classId: 'unassigned_cls'` -> MUST DENY.
6. **Teacher deletes a fee payment**: `delete /feeLedger/pay_1` as teacher -> MUST DENY.
7. **Teacher reverses a fee payment**: `update /feeLedger/pay_1` setting `isReversed: true` as teacher -> MUST DENY.
8. **Teacher receives fee when `canReceiveFee == false`**: `create /feeLedger/pay_2` as teacher while permission disabled -> MUST DENY.
9. **Negative payment amount injection**: `create /feeLedger/pay_3` with `amount: -5000` -> MUST DENY.
10. **Inactive teacher marks attendance**: `set /attendance/2026-11-25_stu_1` with user `status: 'inactive'` -> MUST DENY.
11. **Mutating immutable `createdAt` or forged `actorUid` on auditLog**: `create /auditLogs/log_1` with `actorUid != request.auth.uid` or updating `createdAt` -> MUST DENY.
12. **Storing `loginPassword` inside teacher document**: `create /teachers/t1` containing key `'loginPassword'` -> MUST DENY.
