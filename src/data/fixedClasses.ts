import type { AcademicClass, ClassSection } from '@/types/erp';

export interface FixedClassDefinition {
  id: string;
  name: string;
  order: number;
  defaultMonthlyFee: number;
  aliases: string[];
}

export const FIXED_CLASS_DEFINITIONS: FixedClassDefinition[] = [
  { id: 'cls_kg', name: 'K.G', order: 1, defaultMonthlyFee: 4500, aliases: ['kg', 'k.g', 'k.g.', 'kindergarten'] },
  { id: 'cls_pg', name: 'P.G', order: 2, defaultMonthlyFee: 4500, aliases: ['pg', 'p.g', 'p.g.', 'playgroup', 'play group'] },
  { id: 'cls_nursery', name: 'Nursery', order: 3, defaultMonthlyFee: 5000, aliases: ['nursery', 'nur'] },
  { id: 'cls_prep', name: 'Prep', order: 4, defaultMonthlyFee: 5500, aliases: ['prep', 'kg2', 'kg-2', 'preparatory'] },
  { id: 'cls_1', name: '1', order: 5, defaultMonthlyFee: 6000, aliases: ['1', 'class 1', 'grade 1', 'one', '1st'] },
  { id: 'cls_2', name: '2', order: 6, defaultMonthlyFee: 6000, aliases: ['2', 'class 2', 'grade 2', 'two', '2nd'] },
  { id: 'cls_3', name: '3', order: 7, defaultMonthlyFee: 6500, aliases: ['3', 'class 3', 'grade 3', 'three', '3rd'] },
  { id: 'cls_4', name: '4', order: 8, defaultMonthlyFee: 6500, aliases: ['4', 'class 4', 'grade 4', 'four', '4th'] },
  { id: 'cls_5', name: '5', order: 9, defaultMonthlyFee: 7000, aliases: ['5', 'class 5', 'grade 5', 'five', '5th'] },
  { id: 'cls_6', name: '6', order: 10, defaultMonthlyFee: 7500, aliases: ['6', 'class 6', 'grade 6', 'six', '6th'] },
  { id: 'cls_7', name: '7', order: 11, defaultMonthlyFee: 8000, aliases: ['7', 'class 7', 'grade 7', 'seven', '7th'] },
  { id: 'cls_8', name: '8', order: 12, defaultMonthlyFee: 8500, aliases: ['8', 'class 8', 'grade 8', 'eight', '8th'] },
  { id: 'cls_9', name: '9', order: 13, defaultMonthlyFee: 9000, aliases: ['9', 'class 9', 'grade 9', 'nine', '9th'] },
  { id: 'cls_10', name: '10', order: 14, defaultMonthlyFee: 9500, aliases: ['10', 'class 10', 'grade 10', 'ten', '10th'] },
];

export const FIXED_CLASS_IDS: string[] = FIXED_CLASS_DEFINITIONS.map((c) => c.id);
export const FIXED_CLASS_ID_SET = new Set<string>(FIXED_CLASS_IDS);

export const FIXED_CLASSES: AcademicClass[] = FIXED_CLASS_DEFINITIONS.map((def) => ({
  id: def.id,
  campusId: 'camp_main',
  name: def.name,
  order: def.order,
  monthlyFee: def.defaultMonthlyFee,
  admissionFee: 5000,
  testSessionFee: 1500,
  capacity: 40,
  groupIds: ['grp_gen'],
}));

export const FIXED_DEFAULT_SECTIONS: ClassSection[] = FIXED_CLASS_DEFINITIONS.map((def) => ({
  id: `sec_${def.id.replace('cls_', '')}_a`,
  classId: def.id,
  campusId: 'camp_main',
  name: 'Section A',
  room: `Room ${100 + def.order}`,
  capacity: 40,
}));

export function isFixedClassId(classId?: string | null): boolean {
  return Boolean(classId && FIXED_CLASS_ID_SET.has(classId));
}

export function getFixedClassLabel(classId?: string | null): string {
  if (!classId) return '—';
  const def = FIXED_CLASS_DEFINITIONS.find((c) => c.id === classId);
  if (def) return def.name;
  return classId;
}

export function getFixedClassOrder(classId?: string | null): number {
  if (!classId) return 999;
  const def = FIXED_CLASS_DEFINITIONS.find((c) => c.id === classId);
  return def ? def.order : 999;
}

/**
 * Safely maps any legacy/custom classId or class name from existing Firestore records
 * onto one of the 14 canonical fixed classes without deleting any student data.
 */
export function resolveFixedClassId(
  rawClassId?: string | null,
  legacyClasses: AcademicClass[] = []
): string {
  const raw = (rawClassId ?? '').trim();
  if (!raw) return FIXED_CLASSES[0].id;
  if (FIXED_CLASS_ID_SET.has(raw)) return raw;

  // Check if raw matches a legacy class definition in settings.classes
  const legacyMatch = legacyClasses.find((c) => c.id === raw);
  const candidateText = (legacyMatch?.name || raw).trim().toLowerCase();

  // Direct alias match
  for (const def of FIXED_CLASS_DEFINITIONS) {
    if (def.aliases.some((alias) => candidateText === alias)) {
      return def.id;
    }
  }

  // Fuzzy prefix/word match for legacy labels like "Class 9 (Morning)" or "Junior Grade 7"
  if (/\bkg\b|k\.g|kindergarten/.test(candidateText)) return 'cls_kg';
  if (/\bpg\b|p\.g|play\s*group/.test(candidateText)) return 'cls_pg';
  if (/nursery/.test(candidateText)) return 'cls_nursery';
  if (/prep/.test(candidateText)) return 'cls_prep';

  const numMatch = candidateText.match(/\b(10|[1-9])\b/);
  if (numMatch) {
    const num = numMatch[1];
    const targetId = `cls_${num}`;
    if (FIXED_CLASS_ID_SET.has(targetId)) return targetId;
  }

  return FIXED_CLASSES[0].id;
}

/**
 * Merges persisted monthly/admission fee overrides onto the immutable 14 fixed classes.
 */
export function mergeFixedClassesWithFeeOverrides(
  storedClasses?: AcademicClass[]
): AcademicClass[] {
  if (!storedClasses || storedClasses.length === 0) {
    return FIXED_CLASSES;
  }
  const byResolvedId = new Map<string, AcademicClass>();
  for (const sc of storedClasses) {
    const resolvedId = resolveFixedClassId(sc.id, storedClasses);
    // Prefer exact canonical ID match if multiple legacy entries existed
    if (sc.id === resolvedId || !byResolvedId.has(resolvedId)) {
      byResolvedId.set(resolvedId, sc);
    }
  }

  return FIXED_CLASSES.map((base) => {
    const override = byResolvedId.get(base.id);
    if (!override) return base;
    return {
      ...base,
      monthlyFee:
        typeof override.monthlyFee === 'number' && override.monthlyFee >= 0
          ? override.monthlyFee
          : base.monthlyFee,
      admissionFee:
        typeof override.admissionFee === 'number' && override.admissionFee >= 0
          ? override.admissionFee
          : base.admissionFee,
      testSessionFee:
        typeof override.testSessionFee === 'number' && override.testSessionFee >= 0
          ? override.testSessionFee
          : base.testSessionFee,
    };
  });
}

export function normalizeClassIdList(
  ids: string[] | undefined,
  legacyClasses: AcademicClass[] = []
): string[] {
  if (!ids || ids.length === 0) return [];
  const out = new Set<string>();
  for (const id of ids) {
    const resolved = resolveFixedClassId(id, legacyClasses);
    if (FIXED_CLASS_ID_SET.has(resolved)) {
      out.add(resolved);
    }
  }
  return FIXED_CLASS_IDS.filter((id) => out.has(id));
}
