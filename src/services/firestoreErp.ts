import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  sendPasswordResetEmail,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  enableNetwork,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  firebaseConfig,
  handleFirestoreError,
  isFirestoreOfflineError,
  OperationType,
} from '@/lib/firebase';
import {
  ASSETS,
  DEFAULT_ACADEMIC_YEARS,
  DEFAULT_CAMPUSES,
  DEFAULT_GROUPS,
  DEFAULT_SETTINGS,
  DEFAULT_SUBJECTS,
} from '@/data/defaults';
import {
  FIXED_CLASSES,
  FIXED_CLASS_IDS,
  FIXED_CLASS_ID_SET,
  FIXED_DEFAULT_SECTIONS,
  mergeFixedClassesWithFeeOverrides,
  normalizeClassIdList,
  resolveFixedClassId,
} from '@/data/fixedClasses';
import type {
  AcademicClass,
  AcademicGroup,
  AcademicYear,
  AcademySettings,
  AuditLog,
  AuthSession,
  Campus,
  ClassSection,
  DisciplineRecord,
  FeeLedgerEntry,
  NoticeMessage,
  StaffMember,
  Student,
  StudentAttendanceRecord,
  Subject,
} from '@/types/erp';

export const SUPER_ADMIN_EMAIL = 'growmoreinstitute.pk@gmail.com';
export const BOOTSTRAP_OWNER_EMAIL = SUPER_ADMIN_EMAIL;
export const DESIGNATED_TEACHER_EMAIL = 'arslanjatt0225@gmail.com';

export interface FirestoreUserRecord {
  uid: string;
  email: string;
  name: string;
  role: 'super_admin' | 'academy_owner' | 'teacher';
  status: 'active' | 'inactive';
  campusId: string;
  linkedTeacherId?: string;
  assignedClassIds?: string[];
  assignedSectionIds?: string[];
  classScopeRestricted?: boolean;
  inviteId?: string;
}

export function isSuperAdminEmail(email?: string | null): boolean {
  return (email ?? '').trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}

export function isSuperAdminRecord(userRecord?: FirestoreUserRecord | null): boolean {
  return Boolean(
    userRecord &&
      userRecord.status === 'active' &&
      isSuperAdminEmail(userRecord.email) &&
      (userRecord.role === 'super_admin' || userRecord.role === 'academy_owner')
  );
}

export interface SettingsDocument extends AcademySettings {
  campuses?: Campus[];
  classes?: AcademicClass[];
  sections?: ClassSection[];
  subjects?: Subject[];
  groups?: AcademicGroup[];
  academicYears?: AcademicYear[];
}

export interface PublicBrandingDocument {
  academyName: string;
  tagline?: string;
  logoUrl?: string;
  themeAccent?: 'royal' | 'cyan' | 'purple' | 'emerald';
  brandingCustomized?: boolean;
}

export function normalizeBrandingFields<
  T extends { academyName?: string; logoUrl?: string; brandingCustomized?: boolean }
>(docData: T): T {
  if (docData.brandingCustomized) return docData;
  const isLegacyName =
    !docData.academyName || docData.academyName.trim() === 'Al Miftah Academy';
  const isLegacyLogo =
    docData.logoUrl === '/src/assets/images/academy_emblem_1795597888689.jpg';
  return {
    ...docData,
    ...(isLegacyName ? { academyName: 'Growmore Academy' } : {}),
    ...(isLegacyLogo ? { logoUrl: ASSETS.emblem } : {}),
  };
}

export function sanitizeForFirestore<T>(input: T): T {
  if (input === null || input === undefined) return input;
  if (Array.isArray(input)) {
    return input
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (typeof input === 'object' && input.constructor === Object) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v === undefined || k === 'loginPassword' || k === 'password') continue;
      out[k] = sanitizeForFirestore(v);
    }
    return out as T;
  }
  return input;
}

export function emailToInviteId(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_');
}

async function getDocWithOfflineRetry(ref: ReturnType<typeof doc>) {
  const delays = [0, 500, 1200];
  let lastError: unknown;
  for (let i = 0; i < delays.length; i++) {
    if (delays[i] > 0) {
      await new Promise((resolve) => setTimeout(resolve, delays[i]));
      await enableNetwork(db).catch(() => undefined);
    }
    try {
      return await getDoc(ref);
    } catch (err) {
      lastError = err;
      if (!isFirestoreOfflineError(err) || i === delays.length - 1) {
        throw err;
      }
    }
  }
  throw lastError;
}

export async function resolveOrBootstrapUser(
  fbUser: User
): Promise<{ session: AuthSession; userRecord: FirestoreUserRecord } | null> {
  const email = (fbUser.email ?? '').trim().toLowerCase();
  const isOwnerEmail = isSuperAdminEmail(email);
  const isDesignatedTeacher = email === DESIGNATED_TEACHER_EMAIL;
  const userRef = doc(db, 'users', fbUser.uid);
  const adminRef = doc(db, 'admins', fbUser.uid);

  let userSnap;
  try {
    userSnap = await getDocWithOfflineRetry(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${fbUser.uid}`);
  }

  // 1. Strictly enforce single Super Admin account: growmoreinstitute.pk@gmail.com
  if (isOwnerEmail) {
    if (!fbUser.emailVerified) {
      throw new Error('EMAIL_NOT_VERIFIED');
    }

    const ownerName = fbUser.displayName?.trim() || 'Super Admin';
    if (!userSnap.exists()) {
      const newSuperAdmin: FirestoreUserRecord = {
        uid: fbUser.uid,
        email,
        name: ownerName,
        role: 'super_admin',
        status: 'active',
        campusId: 'all',
      };
      try {
        await setDoc(
          adminRef,
          {
            uid: fbUser.uid,
            email,
            name: ownerName,
            createdAt: serverTimestamp(),
          },
          { merge: true }
        );
        await setDoc(userRef, {
          ...newSuperAdmin,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        userSnap = await getDoc(userRef);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${fbUser.uid}`);
      }
    } else {
      const existingData = userSnap.data() as FirestoreUserRecord;
      if (existingData.status !== 'active') {
        throw new Error('ACCOUNT_INACTIVE');
      }
      if (existingData.role !== 'super_admin') {
        try {
          await setDoc(
            adminRef,
            {
              uid: fbUser.uid,
              email,
              name: existingData.name || ownerName,
              createdAt: serverTimestamp(),
            },
            { merge: true }
          );
          await updateDoc(userRef, {
            role: 'super_admin',
            updatedAt: serverTimestamp(),
          });
          userSnap = await getDoc(userRef);
        } catch {
          // Keep proceeding safely with in-memory super_admin elevation for verified owner
        }
      }
    }
  } else {
    // 2. Non-Super-Admin accounts: check active invite or designated teacher email
    if (!userSnap.exists() && email) {
      if (!fbUser.emailVerified) {
        if (isDesignatedTeacher) {
          throw new Error('EMAIL_NOT_VERIFIED');
        }
        return null;
      }

      const inviteId = emailToInviteId(email);
      const inviteRef = doc(db, 'teacherInvites', inviteId);
      let resolvedFromInvite = false;

      try {
        const inviteSnap = await getDocWithOfflineRetry(inviteRef);
        if (inviteSnap.exists()) {
          const inv = inviteSnap.data() as {
            email: string;
            name?: string;
            teacherId: string;
            campusId: string;
            status: 'active' | 'inactive';
            assignedClassIds: string[];
            assignedSectionIds?: string[];
          };
          if (inv.status === 'active') {
            const teacherUser: FirestoreUserRecord = {
              uid: fbUser.uid,
              email,
              name: inv.name || fbUser.displayName || 'Teacher',
              role: 'teacher',
              status: 'active',
              campusId: inv.campusId || 'camp_main',
              linkedTeacherId: inv.teacherId,
              assignedClassIds: inv.assignedClassIds ?? [],
              assignedSectionIds: inv.assignedSectionIds ?? [],
              inviteId,
            };
            await setDoc(userRef, {
              ...sanitizeForFirestore(teacherUser),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            userSnap = await getDoc(userRef);
            resolvedFromInvite = true;
          }
        }
      } catch (error) {
        console.warn('Teacher invite check did not resolve:', error);
      }

      // Designated Teacher bootstrap (arslanjatt0225@gmail.com) if no invite doc exists yet
      if (!resolvedFromInvite && isDesignatedTeacher) {
        const designatedTeacher: FirestoreUserRecord = {
          uid: fbUser.uid,
          email,
          name: fbUser.displayName?.trim() || 'Teacher',
          role: 'teacher',
          status: 'active',
          campusId: 'camp_main',
          assignedClassIds: [...FIXED_CLASS_IDS],
          assignedSectionIds: [],
        };
        try {
          await setDoc(userRef, {
            ...sanitizeForFirestore(designatedTeacher),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          userSnap = await getDoc(userRef);
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${fbUser.uid}`);
        }
      }
    }
  }

  if (!userSnap.exists()) {
    return null;
  }

  const rawData = userSnap.data() as FirestoreUserRecord;
  if (rawData.status !== 'active') {
    throw new Error('ACCOUNT_INACTIVE');
  }

  // Never allow any non-owner email to receive Super Admin privileges
  let resolvedRole: FirestoreUserRecord['role'] = isOwnerEmail
    ? 'super_admin'
    : 'teacher';
  if (!isOwnerEmail && rawData.role !== 'teacher') {
    if (!isDesignatedTeacher && !rawData.linkedTeacherId && !rawData.inviteId) {
      return null;
    }
    resolvedRole = 'teacher';
  }

  // Self-heal designated teacher if previous bootstrap left assignedClassIds empty & unrestricted
  let effectiveAssignedClasses = rawData.assignedClassIds ?? [];
  if (
    isDesignatedTeacher &&
    !isOwnerEmail &&
    effectiveAssignedClasses.length === 0 &&
    !rawData.classScopeRestricted &&
    !rawData.linkedTeacherId
  ) {
    effectiveAssignedClasses = [...FIXED_CLASS_IDS];
    try {
      await updateDoc(userRef, {
        assignedClassIds: FIXED_CLASS_IDS,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Keep running even if heal is deferred until next admin sync
    }
  }

  const data: FirestoreUserRecord = {
    ...rawData,
    email: rawData.email || email,
    role: resolvedRole,
    assignedClassIds: effectiveAssignedClasses,
  };

  // Ensure initial settings & public branding documents exist when Super Admin logs in
  if (isSuperAdminRecord(data)) {
    const settingsRef = doc(db, 'settings', 'academy');
    const brandingRef = doc(db, 'branding', 'public');
    try {
      const [settingsSnap, brandingSnap] = await Promise.all([
        getDoc(settingsRef),
        getDoc(brandingRef),
      ]);
      if (!settingsSnap.exists()) {
        await setDoc(settingsRef, {
          ...sanitizeForFirestore(DEFAULT_SETTINGS),
          campuses: DEFAULT_CAMPUSES,
          classes: FIXED_CLASSES,
          sections: FIXED_DEFAULT_SECTIONS,
          subjects: DEFAULT_SUBJECTS,
          groups: DEFAULT_GROUPS,
          academicYears: DEFAULT_ACADEMIC_YEARS,
          updatedAt: serverTimestamp(),
        });
      }
      if (!brandingSnap.exists()) {
        const source = settingsSnap.exists()
          ? normalizeBrandingFields(settingsSnap.data() as SettingsDocument)
          : DEFAULT_SETTINGS;
        await setDoc(brandingRef, {
          academyName: source.academyName || 'Growmore Academy',
          tagline: source.tagline ?? DEFAULT_SETTINGS.tagline,
          logoUrl: source.logoUrl ?? ASSETS.emblem,
          themeAccent: source.themeAccent ?? 'royal',
          brandingCustomized: Boolean(source.brandingCustomized),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/academy');
    }
  }

  const isAdminSession = isSuperAdminRecord(data);
  const session: AuthSession = {
    userId: fbUser.uid,
    name: data.name || fbUser.displayName || email,
    email: data.email || email,
    role: isAdminSession ? 'super_admin' : 'teacher',
    avatarUrl:
      fbUser.photoURL ||
      (isAdminSession ? ASSETS.principalAvatar : ASSETS.teacherFemaleAvatar),
    academyId: 'acad_almiftah',
    campusId: data.campusId || (isAdminSession ? 'all' : 'camp_main'),
    linkedTeacherId: data.linkedTeacherId,
  };

  return { session, userRecord: data };
}

export function subscribePublicBranding(
  onBranding: (docData: PublicBrandingDocument | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'branding', 'public'),
    (snap) => {
      if (!snap.exists()) {
        onBranding(null);
        return;
      }
      onBranding(normalizeBrandingFields(snap.data() as PublicBrandingDocument));
    },
    () => {
      // Unauthenticated fallback if branding doc hasn't been seeded yet
      onBranding(null);
    }
  );
}

export interface SubscriptionHandlers {
  onSettings: (docData: SettingsDocument | null) => void;
  onStudents: (items: Student[]) => void;
  onTeachers: (items: StaffMember[]) => void;
  onUsers?: (users: FirestoreUserRecord[]) => void;
  onUserRecordUpdate?: (userRecord: FirestoreUserRecord) => void;
  onAttendance: (items: StudentAttendanceRecord[]) => void;
  onFeeLedger: (items: FeeLedgerEntry[]) => void;
  onComplaints: (items: DisciplineRecord[]) => void;
  onNotices: (items: NoticeMessage[]) => void;
  onAuditLogs: (items: AuditLog[]) => void;
  onReady?: () => void;
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function subscribeChunkedByClassId<T extends { id: string }>(
  collectionName: string,
  classIds: string[],
  onItems: (items: T[]) => void,
  sortFn?: (a: T, b: T) => number
): Unsubscribe {
  const uniqueIds = Array.from(new Set(classIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    onItems([]);
    return () => undefined;
  }

  const chunks = chunkArray(uniqueIds, 10);
  const chunkResults = new Map<number, T[]>();
  const childUnsubs: Unsubscribe[] = [];

  const emitMerged = () => {
    const merged = new Map<string, T>();
    for (const list of chunkResults.values()) {
      for (const item of list) {
        merged.set(item.id, item);
      }
    }
    const out = Array.from(merged.values());
    if (sortFn) out.sort(sortFn);
    onItems(out);
  };

  chunks.forEach((chunk, idx) => {
    const q = query(collection(db, collectionName), where('classId', 'in', chunk));
    childUnsubs.push(
      onSnapshot(
        q,
        (snap) => {
          chunkResults.set(
            idx,
            snap.docs.map((d) => d.data() as T)
          );
          emitMerged();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, collectionName)
      )
    );
  });

  return () => {
    for (const u of childUnsubs) {
      try {
        u();
      } catch {
        // ignore cleanup error
      }
    }
  };
}

let lastReconcilePromise: Promise<void> | null = null;

/**
 * Safely normalizes legacy custom classIds and backfills missing classId on feeLedger/complaints
 * without deleting or overwriting any user records. Runs once per Super Admin sign-in.
 */
export async function reconcileLegacyRecordsInFirestore(): Promise<void> {
  if (lastReconcilePromise) return lastReconcilePromise;

  lastReconcilePromise = (async () => {
    try {
      const settingsRef = doc(db, 'settings', 'academy');
      const settingsSnap = await getDoc(settingsRef);
      const settingsData = settingsSnap.exists()
        ? (settingsSnap.data() as SettingsDocument)
        : null;
      const legacyClasses = settingsData?.classes ?? [];
      const canonicalClasses = mergeFixedClassesWithFeeOverrides(legacyClasses);

      const classesNeedNormalization =
        !settingsData ||
        !Array.isArray(settingsData.classes) ||
        settingsData.classes.length !== FIXED_CLASSES.length ||
        settingsData.classes.some((c, idx) => c.id !== FIXED_CLASSES[idx]?.id);

      if (settingsSnap.exists() && classesNeedNormalization) {
        await setDoc(
          settingsRef,
          {
            classes: sanitizeForFirestore(canonicalClasses),
            sections: sanitizeForFirestore(FIXED_DEFAULT_SECTIONS),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      const [studentsSnap, attendanceSnap, feeLedgerSnap, complaintsSnap, usersSnap, teachersSnap] =
        await Promise.all([
          getDocs(collection(db, 'students')),
          getDocs(collection(db, 'attendance')),
          getDocs(collection(db, 'feeLedger')),
          getDocs(collection(db, 'complaints')),
          getDocs(collection(db, 'users')),
          getDocs(collection(db, 'teachers')),
        ]);

      type PendingWrite = {
        ref: ReturnType<typeof doc>;
        data: Record<string, unknown>;
      };
      const pendingWrites: PendingWrite[] = [];
      const studentClassMap = new Map<string, string>();

      for (const sDoc of studentsSnap.docs) {
        const s = sDoc.data() as Student;
        const resolvedClassId = resolveFixedClassId(s.classId, legacyClasses);
        studentClassMap.set(s.id, resolvedClassId);
        if (s.classId !== resolvedClassId) {
          pendingWrites.push({
            ref: sDoc.ref,
            data: { classId: resolvedClassId, updatedAt: serverTimestamp() },
          });
        }
      }

      for (const aDoc of attendanceSnap.docs) {
        const a = aDoc.data() as StudentAttendanceRecord;
        const targetClassId =
          studentClassMap.get(a.studentId) ?? resolveFixedClassId(a.classId, legacyClasses);
        if (a.classId !== targetClassId) {
          pendingWrites.push({
            ref: aDoc.ref,
            data: { classId: targetClassId, updatedAt: serverTimestamp() },
          });
        }
      }

      for (const fDoc of feeLedgerSnap.docs) {
        const f = fDoc.data() as FeeLedgerEntry;
        const targetClassId =
          studentClassMap.get(f.studentId) ??
          (f.classId ? resolveFixedClassId(f.classId, legacyClasses) : '');
        if (targetClassId && f.classId !== targetClassId) {
          pendingWrites.push({
            ref: fDoc.ref,
            data: { classId: targetClassId },
          });
        }
      }

      for (const cDoc of complaintsSnap.docs) {
        const c = cDoc.data() as DisciplineRecord;
        const targetClassId =
          studentClassMap.get(c.studentId) ??
          (c.classId ? resolveFixedClassId(c.classId, legacyClasses) : '');
        if (targetClassId && c.classId !== targetClassId) {
          pendingWrites.push({
            ref: cDoc.ref,
            data: { classId: targetClassId, updatedAt: serverTimestamp() },
          });
        }
      }

      for (const uDoc of usersSnap.docs) {
        const u = uDoc.data() as FirestoreUserRecord;
        if (u.role !== 'teacher') continue;
        const existingIds = u.assignedClassIds ?? [];
        const isDesignated = u.email?.trim().toLowerCase() === DESIGNATED_TEACHER_EMAIL;
        let nextIds: string[] | null = null;
        if (existingIds.length === 0 && !u.classScopeRestricted && isDesignated) {
          nextIds = [...FIXED_CLASS_IDS];
        } else if (existingIds.some((id) => !FIXED_CLASS_ID_SET.has(id))) {
          nextIds = normalizeClassIdList(existingIds, legacyClasses);
        }
        if (nextIds) {
          pendingWrites.push({
            ref: uDoc.ref,
            data: { assignedClassIds: nextIds, updatedAt: serverTimestamp() },
          });
        }
      }

      for (const tDoc of teachersSnap.docs) {
        const t = tDoc.data() as StaffMember;
        const existingIds = t.assignedClassIds ?? [];
        if (existingIds.some((id) => !FIXED_CLASS_ID_SET.has(id))) {
          pendingWrites.push({
            ref: tDoc.ref,
            data: {
              assignedClassIds: normalizeClassIdList(existingIds, legacyClasses),
              updatedAt: serverTimestamp(),
            },
          });
        }
      }

      for (const chunk of chunkArray(pendingWrites, 400)) {
        const batch = writeBatch(db);
        for (const item of chunk) {
          batch.update(item.ref, item.data);
        }
        await batch.commit();
      }
    } catch (err) {
      console.warn('Non-blocking legacy record reconciliation note:', err);
    }
  })();

  return lastReconcilePromise;
}

export function subscribeErpCollections(
  userRecord: FirestoreUserRecord,
  handlers: SubscriptionHandlers
): () => void {
  const unsubs: Unsubscribe[] = [];
  let legacyClassesSnapshot: AcademicClass[] = [];

  // 1. Settings (Admins & active teachers read)
  unsubs.push(
    onSnapshot(
      doc(db, 'settings', 'academy'),
      (snap) => {
        const docData = snap.exists() ? (snap.data() as SettingsDocument) : null;
        if (docData?.classes) legacyClassesSnapshot = docData.classes;
        handlers.onSettings(docData);
        handlers.onReady?.();
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'settings/academy')
    )
  );

  // 2. Notices (Admins & active teachers read)
  unsubs.push(
    onSnapshot(
      collection(db, 'notices'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as NoticeMessage);
        list.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
        handlers.onNotices(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'notices')
    )
  );

  if (isSuperAdminRecord(userRecord)) {
    void reconcileLegacyRecordsInFirestore();

    unsubs.push(
      onSnapshot(
        collection(db, 'students'),
        (snap) => handlers.onStudents(snap.docs.map((d) => d.data() as Student)),
        (error) => handleFirestoreError(error, OperationType.LIST, 'students')
      ),
      onSnapshot(
        collection(db, 'teachers'),
        (snap) => handlers.onTeachers(snap.docs.map((d) => d.data() as StaffMember)),
        (error) => handleFirestoreError(error, OperationType.LIST, 'teachers')
      ),
      onSnapshot(
        collection(db, 'users'),
        (snap) => {
          handlers.onUsers?.(snap.docs.map((d) => d.data() as FirestoreUserRecord));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'users')
      ),
      onSnapshot(
        collection(db, 'attendance'),
        (snap) => handlers.onAttendance(snap.docs.map((d) => d.data() as StudentAttendanceRecord)),
        (error) => handleFirestoreError(error, OperationType.LIST, 'attendance')
      ),
      onSnapshot(
        collection(db, 'feeLedger'),
        (snap) => handlers.onFeeLedger(snap.docs.map((d) => d.data() as FeeLedgerEntry)),
        (error) => handleFirestoreError(error, OperationType.LIST, 'feeLedger')
      ),
      onSnapshot(
        collection(db, 'complaints'),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as DisciplineRecord);
          list.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
          handlers.onComplaints(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'complaints')
      ),
      onSnapshot(
        collection(db, 'auditLogs'),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as AuditLog);
          list.sort((a, b) => (b.timestamp ?? '').localeCompare(a.timestamp ?? ''));
          handlers.onAuditLogs(list.slice(0, 60));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'auditLogs')
      )
    );
  } else {
    // Active teacher: subscribe live to own user doc so Admin class-access edits apply instantly
    let scopedDataUnsubs: Unsubscribe[] = [];
    let currentScopeKey = '';

    const teardownScopedListeners = () => {
      for (const u of scopedDataUnsubs) {
        try {
          u();
        } catch {
          // ignore cleanup error
        }
      }
      scopedDataUnsubs = [];
    };

    const mountScopedListeners = (rawIds: string[]) => {
      const normalizedIds = normalizeClassIdList(rawIds, legacyClassesSnapshot);
      const nextKey = normalizedIds.join(',');
      if (nextKey === currentScopeKey && scopedDataUnsubs.length > 0) return;
      currentScopeKey = nextKey;
      teardownScopedListeners();

      if (normalizedIds.length === 0) {
        handlers.onStudents([]);
        handlers.onAttendance([]);
        handlers.onFeeLedger([]);
        handlers.onComplaints([]);
        return;
      }

      scopedDataUnsubs.push(
        subscribeChunkedByClassId<Student>('students', normalizedIds, handlers.onStudents),
        subscribeChunkedByClassId<StudentAttendanceRecord>(
          'attendance',
          normalizedIds,
          handlers.onAttendance
        ),
        subscribeChunkedByClassId<FeeLedgerEntry>(
          'feeLedger',
          normalizedIds,
          handlers.onFeeLedger
        ),
        subscribeChunkedByClassId<DisciplineRecord>(
          'complaints',
          normalizedIds,
          handlers.onComplaints,
          (a, b) => (b.date ?? '').localeCompare(a.date ?? '')
        )
      );
    };

    // Initial mount from resolved userRecord
    mountScopedListeners(userRecord.assignedClassIds ?? []);

    // Live listener on own /users/{uid} doc
    unsubs.push(
      onSnapshot(
        doc(db, 'users', userRecord.uid),
        (snap) => {
          if (!snap.exists()) return;
          const liveUser = snap.data() as FirestoreUserRecord;
          const normalizedAssigned = normalizeClassIdList(
            liveUser.assignedClassIds ?? userRecord.assignedClassIds ?? [],
            legacyClassesSnapshot
          );
          const mergedUser: FirestoreUserRecord = {
            ...userRecord,
            ...liveUser,
            role: 'teacher',
            assignedClassIds: normalizedAssigned,
          };
          handlers.onUserRecordUpdate?.(mergedUser);
          mountScopedListeners(normalizedAssigned);
        },
        (error) => handleFirestoreError(error, OperationType.GET, `users/${userRecord.uid}`)
      ),
      () => teardownScopedListeners()
    );

    // Own teacher profile
    if (userRecord.linkedTeacherId) {
      unsubs.push(
        onSnapshot(
          doc(db, 'teachers', userRecord.linkedTeacherId),
          (snap) => handlers.onTeachers(snap.exists() ? [snap.data() as StaffMember] : []),
          (error) => handleFirestoreError(error, OperationType.GET, `teachers/${userRecord.linkedTeacherId}`)
        )
      );
    } else if (userRecord.email) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'teachers'), where('email', '==', userRecord.email.toLowerCase())),
          (snap) => handlers.onTeachers(snap.docs.map((d) => d.data() as StaffMember)),
          (error) => handleFirestoreError(error, OperationType.LIST, 'teachers')
        )
      );
    } else {
      handlers.onTeachers([]);
    }

    handlers.onUsers?.([]);
    handlers.onAuditLogs([]);
  }

  return () => {
    for (const unsub of unsubs) {
      try {
        unsub();
      } catch {
        // ignore cleanup error
      }
    }
  };
}

export async function updateTeacherUserClassAccessInFirestore(
  uid: string,
  assignedClassIds: string[]
): Promise<string[]> {
  const normalized = normalizeClassIdList(assignedClassIds);
  const userRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      throw new Error('Teacher user account not found.');
    }
    const userData = snap.data() as FirestoreUserRecord;
    const batch = writeBatch(db);
    batch.update(userRef, {
      assignedClassIds: normalized,
      classScopeRestricted: true,
      updatedAt: serverTimestamp(),
    });
    if (userData.linkedTeacherId) {
      batch.set(
        doc(db, 'teachers', userData.linkedTeacherId),
        {
          assignedClassIds: normalized,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    if (userData.email) {
      const invId = emailToInviteId(userData.email);
      const invSnap = await getDoc(doc(db, 'teacherInvites', invId));
      if (invSnap.exists()) {
        batch.update(invSnap.ref, {
          assignedClassIds: normalized,
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
    return normalized;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

// ===============================================================
// Firestore Write Operations
// ===============================================================

export async function saveSettingsToFirestore(patch: Partial<SettingsDocument>): Promise<void> {
  const path = 'settings/academy';
  try {
    const cleanPatch = sanitizeForFirestore(patch);
    const hasBrandingFields =
      cleanPatch.academyName !== undefined ||
      cleanPatch.tagline !== undefined ||
      cleanPatch.logoUrl !== undefined ||
      cleanPatch.themeAccent !== undefined ||
      cleanPatch.brandingCustomized !== undefined;

    if (hasBrandingFields) {
      const batch = writeBatch(db);
      batch.set(
        doc(db, 'settings', 'academy'),
        {
          ...cleanPatch,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      const publicPayload: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (cleanPatch.academyName !== undefined) {
        publicPayload.academyName = cleanPatch.academyName || 'Growmore Academy';
      }
      if (cleanPatch.tagline !== undefined) publicPayload.tagline = cleanPatch.tagline;
      if (cleanPatch.logoUrl !== undefined) publicPayload.logoUrl = cleanPatch.logoUrl;
      if (cleanPatch.themeAccent !== undefined) publicPayload.themeAccent = cleanPatch.themeAccent;
      if (cleanPatch.brandingCustomized !== undefined) {
        publicPayload.brandingCustomized = cleanPatch.brandingCustomized;
      }
      batch.set(doc(db, 'branding', 'public'), publicPayload, { merge: true });
      await batch.commit();
    } else {
      await setDoc(
        doc(db, 'settings', 'academy'),
        {
          ...cleanPatch,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveStudentWithInitialEntriesToFirestore(
  student: Student,
  initialEntries: FeeLedgerEntry[]
): Promise<void> {
  const path = `students/${student.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'students', student.id), {
      ...sanitizeForFirestore(student),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    for (const entry of initialEntries) {
      batch.set(doc(db, 'feeLedger', entry.id), {
        ...sanitizeForFirestore({ ...entry, classId: student.classId }),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudentInFirestore(
  id: string,
  patch: Partial<Student>
): Promise<void> {
  const path = `students/${id}`;
  try {
    await updateDoc(doc(db, 'students', id), {
      ...sanitizeForFirestore(patch),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentInFirestore(id: string): Promise<void> {
  const path = `students/${id}`;
  try {
    await deleteDoc(doc(db, 'students', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveAttendanceBatchToFirestore(
  records: StudentAttendanceRecord[]
): Promise<void> {
  if (records.length === 0) return;
  const uid = auth.currentUser?.uid ?? '';
  try {
    const batch = writeBatch(db);
    for (const rec of records) {
      // Deterministic ID guarantees no duplicate records for same date + studentId
      const detId = `${rec.date}_${rec.studentId}`;
      batch.set(
        doc(db, 'attendance', detId),
        {
          ...sanitizeForFirestore({ ...rec, id: detId, markedByUid: uid }),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'attendance');
  }
}

export async function recordFeePaymentTransaction(params: {
  studentId: string;
  classId: string;
  entries: FeeLedgerEntry[];
  applyAdvanceAmount: number;
  addExcessToAdvance: number;
  activityEntry: Student['activityHistory'][number];
}): Promise<void> {
  const studentRef = doc(db, 'students', params.studentId);
  const uid = auth.currentUser?.uid ?? '';

  try {
    await runTransaction(db, async (tx) => {
      const stuSnap = await tx.get(studentRef);
      if (!stuSnap.exists()) {
        throw new Error('Student record no longer exists in Firestore.');
      }
      const stuData = stuSnap.data() as Student;
      const nextAdvance = Math.max(
        0,
        (stuData.advanceBalance ?? 0) - params.applyAdvanceAmount + params.addExcessToAdvance
      );
      const nextHistory = [params.activityEntry, ...(stuData.activityHistory ?? [])].slice(0, 40);

      tx.update(studentRef, {
        advanceBalance: nextAdvance,
        activityHistory: sanitizeForFirestore(nextHistory),
        updatedAt: serverTimestamp(),
      });

      for (const entry of params.entries) {
        const entryRef = doc(db, 'feeLedger', entry.id);
        tx.set(entryRef, {
          ...sanitizeForFirestore({
            ...entry,
            classId: params.classId,
            collectedByUid: uid,
          }),
          createdAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `feeLedger/${params.studentId}`);
  }
}

export async function createFeeLedgerEntryInFirestore(entry: FeeLedgerEntry): Promise<void> {
  const path = `feeLedger/${entry.id}`;
  try {
    await setDoc(doc(db, 'feeLedger', entry.id), {
      ...sanitizeForFirestore({
        ...entry,
        collectedByUid: auth.currentUser?.uid ?? '',
      }),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function reverseLedgerEntryTransaction(params: {
  targetEntryId: string;
  reversalEntry: FeeLedgerEntry;
}): Promise<void> {
  const targetRef = doc(db, 'feeLedger', params.targetEntryId);
  const reversalRef = doc(db, 'feeLedger', params.reversalEntry.id);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(targetRef);
      if (!snap.exists()) throw new Error('Receipt not found.');
      const data = snap.data() as FeeLedgerEntry;
      if (data.isReversed) throw new Error('This receipt has already been reversed.');

      tx.update(targetRef, { isReversed: true });
      tx.set(reversalRef, {
        ...sanitizeForFirestore({
          ...params.reversalEntry,
          classId: data.classId ?? '',
          collectedByUid: auth.currentUser?.uid ?? '',
        }),
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `feeLedger/${params.targetEntryId}`);
  }
}

export async function saveTeacherAndInviteToFirestore(params: {
  teacher: StaffMember;
  isNew: boolean;
  initialPassword?: string;
}): Promise<{ authCreated: boolean; authNote?: string }> {
  const normalizedEmail = params.teacher.email.trim().toLowerCase();
  if (isSuperAdminEmail(normalizedEmail)) {
    throw new Error('The Super Admin email cannot be added as a Teacher account.');
  }
  const cleanTeacher = sanitizeForFirestore({ ...params.teacher, email: normalizedEmail });
  const inviteId = emailToInviteId(normalizedEmail);
  let authCreated = false;
  let authNote: string | undefined;

  // Optionally provision Firebase Auth Email/Password user using an isolated secondary app
  // so the currently logged-in Super Admin stays signed in.
  let provisionedUid: string | undefined;
  if (params.isNew && params.initialPassword && params.initialPassword.length >= 6) {
    const secondaryName = `teacherProvision_${Date.now()}`;
    const secondaryApp = initializeApp(firebaseConfig, secondaryName);
    try {
      const secondaryAuth = getAuth(secondaryApp);
      const cred = await createUserWithEmailAndPassword(
        secondaryAuth,
        normalizedEmail,
        params.initialPassword
      );
      provisionedUid = cred.user.uid;
      authCreated = true;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/operation-not-allowed') {
        authNote =
          'Teacher profile saved. Enable Email/Password sign-in in Firebase Console Authentication to allow password logins, or let the teacher sign in with Google.';
      } else if (code === 'auth/email-already-in-use') {
        authNote = 'Email already exists in Firebase Auth; teacher invite linked cleanly.';
      } else {
        authNote =
          err instanceof Error
            ? `Teacher profile saved (Auth setup note: ${err.message})`
            : 'Teacher profile saved.';
      }
    } finally {
      await deleteApp(secondaryApp).catch(() => undefined);
    }
  }

  try {
    const existingByEmailSnap = !provisionedUid
      ? await getDocs(query(collection(db, 'users'), where('email', '==', normalizedEmail)))
      : null;

    const batch = writeBatch(db);
    batch.set(
      doc(db, 'teachers', cleanTeacher.id),
      {
        ...cleanTeacher,
        ...(params.isNew ? { createdAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    batch.set(
      doc(db, 'teacherInvites', inviteId),
      {
        id: inviteId,
        email: normalizedEmail,
        name: `${cleanTeacher.firstName} ${cleanTeacher.lastName}`.trim(),
        teacherId: cleanTeacher.id,
        campusId: cleanTeacher.campusId,
        status: cleanTeacher.status === 'active' ? 'active' : 'inactive',
        assignedClassIds: cleanTeacher.assignedClassIds,
        assignedSectionIds: cleanTeacher.assignedSectionIds ?? [],
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    if (provisionedUid) {
      batch.set(
        doc(db, 'users', provisionedUid),
        {
          uid: provisionedUid,
          email: normalizedEmail,
          name: `${cleanTeacher.firstName} ${cleanTeacher.lastName}`.trim(),
          role: 'teacher',
          status: cleanTeacher.status === 'active' ? 'active' : 'inactive',
          campusId: cleanTeacher.campusId,
          linkedTeacherId: cleanTeacher.id,
          assignedClassIds: cleanTeacher.assignedClassIds,
          assignedSectionIds: cleanTeacher.assignedSectionIds ?? [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else if (existingByEmailSnap && !existingByEmailSnap.empty) {
      for (const userDocSnap of existingByEmailSnap.docs) {
        batch.set(
          userDocSnap.ref,
          {
            name: `${cleanTeacher.firstName} ${cleanTeacher.lastName}`.trim(),
            role: 'teacher',
            status: cleanTeacher.status === 'active' ? 'active' : 'inactive',
            campusId: cleanTeacher.campusId,
            linkedTeacherId: cleanTeacher.id,
            assignedClassIds: cleanTeacher.assignedClassIds,
            assignedSectionIds: cleanTeacher.assignedSectionIds ?? [],
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `teachers/${cleanTeacher.id}`);
  }

  return { authCreated, authNote };
}

export async function syncTeacherStatusAndInviteInFirestore(teacher: StaffMember): Promise<void> {
  const normalizedEmail = teacher.email.trim().toLowerCase();
  const inviteId = emailToInviteId(normalizedEmail);
  try {
    const [linkedByIdSnap, linkedByEmailSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), where('linkedTeacherId', '==', teacher.id))),
      getDocs(query(collection(db, 'users'), where('email', '==', normalizedEmail))),
    ]);

    const userRefsMap = new Map<string, (typeof linkedByIdSnap.docs)[number]>();
    for (const docSnap of [...linkedByIdSnap.docs, ...linkedByEmailSnap.docs]) {
      if (!isSuperAdminEmail((docSnap.data() as { email?: string })?.email)) {
        userRefsMap.set(docSnap.id, docSnap);
      }
    }

    const batch = writeBatch(db);
    batch.set(
      doc(db, 'teachers', teacher.id),
      {
        ...sanitizeForFirestore({ ...teacher, email: normalizedEmail }),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    batch.set(
      doc(db, 'teacherInvites', inviteId),
      {
        id: inviteId,
        email: normalizedEmail,
        name: `${teacher.firstName} ${teacher.lastName}`.trim(),
        teacherId: teacher.id,
        campusId: teacher.campusId,
        status: teacher.status === 'active' ? 'active' : 'inactive',
        assignedClassIds: teacher.assignedClassIds,
        assignedSectionIds: teacher.assignedSectionIds ?? [],
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    for (const userDocSnap of userRefsMap.values()) {
      batch.set(
        userDocSnap.ref,
        {
          name: `${teacher.firstName} ${teacher.lastName}`.trim(),
          role: 'teacher',
          linkedTeacherId: teacher.id,
          campusId: teacher.campusId,
          status: teacher.status === 'active' ? 'active' : 'inactive',
          assignedClassIds: teacher.assignedClassIds,
          assignedSectionIds: teacher.assignedSectionIds ?? [],
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teachers/${teacher.id}`);
  }
}

export async function deleteTeacherAndInviteFromFirestore(teacher: StaffMember): Promise<void> {
  const inviteId = emailToInviteId(teacher.email);
  try {
    const linkedUsersSnap = await getDocs(
      query(collection(db, 'users'), where('linkedTeacherId', '==', teacher.id))
    );
    const batch = writeBatch(db);
    batch.delete(doc(db, 'teachers', teacher.id));
    batch.delete(doc(db, 'teacherInvites', inviteId));
    for (const userDocSnap of linkedUsersSnap.docs) {
      if (userDocSnap.id !== auth.currentUser?.uid) {
        batch.delete(userDocSnap.ref);
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `teachers/${teacher.id}`);
  }
}

export async function sendFirebasePasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function saveComplaintToFirestore(
  rec: DisciplineRecord,
  isNew: boolean
): Promise<void> {
  const path = `complaints/${rec.id}`;
  try {
    await setDoc(
      doc(db, 'complaints', rec.id),
      {
        ...sanitizeForFirestore({
          ...rec,
          recordedByUid: auth.currentUser?.uid ?? '',
        }),
        ...(isNew ? { createdAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveNoticeToFirestore(notice: NoticeMessage): Promise<void> {
  const path = `notices/${notice.id}`;
  try {
    await setDoc(doc(db, 'notices', notice.id), sanitizeForFirestore(notice));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteComplaintFromFirestore(id: string): Promise<void> {
  const path = `complaints/${id}`;
  try {
    await deleteDoc(doc(db, 'complaints', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteNoticeFromFirestore(id: string): Promise<void> {
  const path = `notices/${id}`;
  try {
    await deleteDoc(doc(db, 'notices', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function writeAuditLogToFirestore(log: AuditLog): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    await setDoc(doc(db, 'auditLogs', log.id), {
      ...sanitizeForFirestore(log),
      actorUid: uid,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit trail error should never break operational flow
  }
}

export async function migrateCustomRecordsToFirestore(payload: {
  students: Student[];
  staff: StaffMember[];
  studentAttendance: StudentAttendanceRecord[];
  feeLedger: FeeLedgerEntry[];
  disciplineRecords: DisciplineRecord[];
  notices: NoticeMessage[];
}): Promise<number> {
  let count = 0;
  const studentClassMap = new Map(payload.students.map((s) => [s.id, s.classId]));
  const batch = writeBatch(db);

  for (const s of payload.students) {
    batch.set(doc(db, 'students', s.id), {
      ...sanitizeForFirestore(s),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    count++;
  }
  for (const t of payload.staff) {
    batch.set(doc(db, 'teachers', t.id), {
      ...sanitizeForFirestore(t),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    count++;
  }
  for (const a of payload.studentAttendance) {
    const detId = `${a.date}_${a.studentId}`;
    batch.set(doc(db, 'attendance', detId), {
      ...sanitizeForFirestore({ ...a, id: detId }),
      updatedAt: serverTimestamp(),
    });
    count++;
  }
  for (const f of payload.feeLedger) {
    batch.set(doc(db, 'feeLedger', f.id), {
      ...sanitizeForFirestore({
        ...f,
        classId: f.classId || studentClassMap.get(f.studentId) || '',
      }),
      createdAt: serverTimestamp(),
    });
    count++;
  }
  for (const c of payload.disciplineRecords) {
    batch.set(doc(db, 'complaints', c.id), {
      ...sanitizeForFirestore({
        ...c,
        classId: c.classId || studentClassMap.get(c.studentId) || '',
      }),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    count++;
  }
  for (const n of payload.notices) {
    batch.set(doc(db, 'notices', n.id), sanitizeForFirestore(n));
    count++;
  }

  if (count > 0) {
    await batch.commit();
  }
  return count;
}
