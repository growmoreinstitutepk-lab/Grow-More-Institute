import * as React from 'react';
import {
  BookOpen,
  Building2,
  CheckCircle2,
  CheckSquare,
  CloudUpload,
  Download,
  ImagePlus,
  Loader2,
  Megaphone,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { useErpStore } from '@/store/useErpStore';
import { ASSETS } from '@/data/defaults';
import { getFixedClassOrder, FIXED_CLASSES, normalizeClassIdList } from '@/data/fixedClasses';
import {
  processAcademyLogoFile,
  uploadAcademyLogoToCloud,
  type ProcessedLogoAsset,
} from '@/lib/brandingStorage';
import {
  downloadLocalBackupJson,
  inspectLocalStorageForDemoData,
} from '@/lib/demoCleanup';
import { migrateCustomRecordsToFirestore } from '@/services/firestoreErp';
import { formatCurrency, formatDate } from '@/lib/utils';
import { AcademyLogoMark } from '@/components/shared/AcademyLogoMark';
import { PageHeader } from '@/components/shared/PageHeader';
import { PWAInstallButton } from '@/components/shared/PWAInstallButton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Checkbox, Switch, Textarea } from '@/components/ui/controls';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

const TEACHER_PERMISSION_ITEMS: {
  key: keyof ReturnType<typeof useErpStore.getState>['settings']['teacherPermissions'];
  label: string;
  description: string;
}[] = [
  {
    key: 'canAddStudent',
    label: 'Teachers Can Add New Students',
    description: 'Allows teachers to enroll students into their assigned classes.',
  },
  {
    key: 'canEditStudent',
    label: 'Teachers Can Edit Student Records',
    description: 'Allows teachers to update student details & guardian contacts.',
  },
  {
    key: 'canMarkAttendance',
    label: 'Teachers Can Mark Attendance',
    description: 'Enables daily attendance marking for assigned classes.',
  },
  {
    key: 'canViewFees',
    label: 'Teachers Can View Fee Status',
    description: 'Displays student fee status & balances on Teacher Portal.',
  },
  {
    key: 'canReceiveFee',
    label: 'Teachers Can Receive Fee Payments',
    description: 'Enables the Receive Fee / Receipt Desk for teachers.',
  },
  {
    key: 'canSubmitComplaints',
    label: 'Teachers Can Submit Complaints',
    description: 'Allows logging and updating student complaints.',
  },
];

export function SettingsPage() {
  const settings = useErpStore((s) => s.settings);
  const session = useErpStore((s) => s.session);
  const campuses = useErpStore((s) => s.campuses);
  const classes = useErpStore((s) => s.classes);
  const allUsers = useErpStore((s) => s.allUsers);
  const academicYears = useErpStore((s) => s.academicYears);
  const auditLogs = useErpStore((s) => s.auditLogs);
  const notices = useErpStore((s) => s.notices);

  const updateSettings = useErpStore((s) => s.updateSettings);
  const updateTeacherPermissions = useErpStore((s) => s.updateTeacherPermissions);
  const updateTeacherClassAccess = useErpStore((s) => s.updateTeacherClassAccess);
  const addCampus = useErpStore((s) => s.addCampus);
  const updateCampus = useErpStore((s) => s.updateCampus);
  const setCurrentAcademicYear = useErpStore((s) => s.setCurrentAcademicYear);
  const updateClass = useErpStore((s) => s.updateClass);
  const addNotice = useErpStore((s) => s.addNotice);
  const deleteNotice = useErpStore((s) => s.deleteNotice);

  const [form, setForm] = React.useState(settings);
  const [saving, setSaving] = React.useState(false);
  const [migrating, setMigrating] = React.useState(false);

  // Dedicated Academy Branding draft state (previewed live locally before committing to Firebase)
  const logoInputRef = React.useRef<HTMLInputElement>(null);
  const [brandingName, setBrandingName] = React.useState(
    settings.academyName?.trim() || 'Growmore Academy'
  );
  const [brandingTagline, setBrandingTagline] = React.useState(
    settings.tagline || 'Inspiring Excellence, Shaping Futures'
  );
  const [pendingLogoUrl, setPendingLogoUrl] = React.useState(settings.logoUrl ?? '');
  const [stagedLogoAsset, setStagedLogoAsset] = React.useState<ProcessedLogoAsset | null>(null);
  const [processingLogo, setProcessingLogo] = React.useState(false);
  const [savingBranding, setSavingBranding] = React.useState(false);

  // Fixed classes fee & teacher class access state
  const sortedClasses = React.useMemo(
    () => [...classes].sort((a, b) => getFixedClassOrder(a.id) - getFixedClassOrder(b.id)),
    [classes]
  );
  const [classFeeDrafts, setClassFeeDrafts] = React.useState<Record<string, string>>({});
  const [savingFeeClassId, setSavingFeeClassId] = React.useState<string | null>(null);
  const [teacherClassDrafts, setTeacherClassDrafts] = React.useState<Record<string, string[]>>({});
  const [savingTeacherUid, setSavingTeacherUid] = React.useState<string | null>(null);

  // Campus management state
  const [newCampusName, setNewCampusName] = React.useState('');
  const [newCampusCode, setNewCampusCode] = React.useState('');
  const [newCampusPhone, setNewCampusPhone] = React.useState('');
  const [newCampusAddress, setNewCampusAddress] = React.useState('');
  const [campusDrafts, setCampusDrafts] = React.useState<
    Record<string, { name: string; phone: string; address: string }>
  >({});
  const [savingCampusId, setSavingCampusId] = React.useState<string | null>(null);

  // Academy Notice state
  const [noticeTitle, setNoticeTitle] = React.useState('');
  const [noticeBody, setNoticeBody] = React.useState('');
  const [noticeAudience, setNoticeAudience] = React.useState<'all' | 'teachers' | 'parents'>('all');
  const [postingNotice, setPostingNotice] = React.useState(false);

  const localInspection = React.useMemo(() => inspectLocalStorageForDemoData(), []);
  const customTotal =
    localInspection.customCounts.students +
    localInspection.customCounts.staff +
    localInspection.customCounts.attendance +
    localInspection.customCounts.feeLedger +
    localInspection.customCounts.complaints +
    localInspection.customCounts.notices;

  React.useEffect(() => {
    setForm(settings);
    setBrandingName(settings.academyName?.trim() || 'Growmore Academy');
    setBrandingTagline(settings.tagline || 'Inspiring Excellence, Shaping Futures');
    if (!stagedLogoAsset) {
      setPendingLogoUrl(settings.logoUrl ?? '');
    }
  }, [settings, stagedLogoAsset]);

  React.useEffect(() => {
    const next: Record<string, string> = {};
    for (const c of classes) next[c.id] = String(c.monthlyFee);
    setClassFeeDrafts(next);
  }, [classes]);

  const teacherUsers = React.useMemo(
    () => allUsers.filter((u) => u.role === 'teacher'),
    [allUsers]
  );

  React.useEffect(() => {
    const next: Record<string, string[]> = {};
    for (const u of teacherUsers) {
      next[u.uid] = normalizeClassIdList(u.assignedClassIds);
    }
    setTeacherClassDrafts(next);
  }, [teacherUsers]);

  React.useEffect(() => {
    const next: Record<string, { name: string; phone: string; address: string }> = {};
    for (const cp of campuses) {
      next[cp.id] = { name: cp.name, phone: cp.phone, address: cp.address };
    }
    setCampusDrafts(next);
  }, [campuses]);

  const brandingDirty =
    brandingName.trim() !== (settings.academyName?.trim() || 'Growmore Academy') ||
    brandingTagline.trim() !== (settings.tagline?.trim() || '') ||
    pendingLogoUrl !== (settings.logoUrl ?? '') ||
    Boolean(stagedLogoAsset);

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProcessingLogo(true);
    try {
      const processed = await processAcademyLogoFile(file);
      setStagedLogoAsset(processed);
      setPendingLogoUrl(processed.dataUrl);
      toast.info('Logo preview ready — click "Save Branding" to apply across all devices.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to process selected logo file.');
    } finally {
      setProcessingLogo(false);
    }
  };

  const handleRemoveLogo = () => {
    setStagedLogoAsset(null);
    setPendingLogoUrl('');
  };

  const handleResetDefaultEmblem = () => {
    setStagedLogoAsset(null);
    setPendingLogoUrl(ASSETS.emblem);
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = brandingName.trim();
    if (!cleanName) {
      toast.error('Academy Name cannot be empty.');
      return;
    }
    setSavingBranding(true);
    try {
      let nextLogoUrl = pendingLogoUrl.trim();
      if (stagedLogoAsset) {
        const uploaded = await uploadAcademyLogoToCloud(stagedLogoAsset);
        nextLogoUrl = uploaded.url;
      }
      await updateSettings({
        academyName: cleanName,
        tagline: brandingTagline.trim(),
        logoUrl: nextLogoUrl,
        brandingCustomized: true,
      });
      setStagedLogoAsset(null);
      setPendingLogoUrl(nextLogoUrl);
      toast.success('Academy branding saved to Firebase');
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Failed to save branding to Firebase. Changes remain in draft.'
      );
    } finally {
      setSavingBranding(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings(form);
      toast.success('Academy settings saved to Firebase');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) {
      toast.error('Enter both notice title and message.');
      return;
    }
    setPostingNotice(true);
    try {
      await addNotice({
        campusId: campuses[0]?.id ?? 'camp_main',
        title: noticeTitle.trim(),
        body: noticeBody.trim(),
        audience: noticeAudience,
        channel: 'Portal Notice',
        author: session.name,
        category: 'General',
      });
      toast.success('Notice published to dashboard');
      setNoticeTitle('');
      setNoticeBody('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to publish notice');
    } finally {
      setPostingNotice(false);
    }
  };

  const handleExportJson = () => {
    const state = useErpStore.getState();
    const payload = {
      exportedAt: new Date().toISOString(),
      students: state.students,
      classes: state.classes,
      sections: state.sections,
      feeLedger: state.feeLedger,
      staff: state.staff,
      studentAttendance: state.studentAttendance,
      disciplineRecords: state.disciplineRecords,
      notices: state.notices,
      settings: state.settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `growmore_firebase_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported live Firebase JSON backup');
  };

  const handleMigrateCustomLocalRecords = async () => {
    if (customTotal === 0) {
      toast.info('No custom browser-local records remain to migrate.');
      return;
    }
    setMigrating(true);
    try {
      const count = await migrateCustomRecordsToFirestore(localInspection.customRecords);
      toast.success(`Migrated ${count} custom record(s) to Cloud Firestore`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Migration failed');
    } finally {
      setMigrating(false);
    }
  };

  return (
    <div className="space-y-3.5 sm:space-y-4">
      <PageHeader
        title="Academy Settings"
        description="Configure academy branding, logo, classes & sections, default monthly fees, teacher portal permissions, notices, and Firebase backups."
        breadcrumbs={[
          { label: settings.academyName?.trim() || 'Growmore Academy' },
          { label: 'Settings' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <PWAInstallButton variant="card" />
            <Button size="sm" variant="outline" onClick={handleExportJson}>
              <Download className="h-3.5 w-3.5" />
              Export Backup
            </Button>
          </div>
        }
      />

      <Tabs defaultValue="academy">
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="academy">Academy &amp; Branding</TabsTrigger>
          <TabsTrigger value="classes">Fixed Classes &amp; Fees</TabsTrigger>
          <TabsTrigger value="fees">Fee &amp; Attendance Rules</TabsTrigger>
          <TabsTrigger value="permissions">Teacher Permissions</TabsTrigger>
          <TabsTrigger value="notices">Notices ({notices.length})</TabsTrigger>
          <TabsTrigger value="data">Backup &amp; Activity Logs</TabsTrigger>
        </TabsList>

        {/* Academy Branding, Profile & Theme */}
        <TabsContent value="academy" className="space-y-4">
          {/* Dedicated Academy Branding Card */}
          <Card className="overflow-hidden border-[#E0E7FF]">
            <CardHeader className="border-b border-[#E0E7FF]/80 bg-gradient-to-r from-[#EEF2FF]/75 via-[#F0F9FF]/60 to-white">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-[#1E1B4B]">
                    <ImagePlus className="h-5 w-5 text-[#4F46E5]" />
                    Academy Branding &amp; Logo
                  </CardTitle>
                  <CardDescription>
                    Customize your academy name, tagline, and official logo across the sidebar, login page, dashboards, and printed reports.
                  </CardDescription>
                </div>
                {brandingDirty ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/40 bg-[#FEF3C7] px-2.5 py-1 text-xs font-semibold text-[#92400E]">
                    Unsaved changes
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/30 bg-[#ECFDF5] px-2.5 py-1 text-xs font-semibold text-[#047857]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Synced with Firebase
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={handleSaveBranding} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Left: Logo Upload & Preview */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-4">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      Live Brand Preview
                    </div>

                    {/* Simulated Sidebar / Login Lockup Preview */}
                    <div className="flex items-center gap-3.5 rounded-xl bg-gradient-to-r from-[#312E81] via-[#4F46E5] to-[#0EA5E9] p-3.5 text-white shadow-sm">
                      <AcademyLogoMark
                        logoUrl={pendingLogoUrl}
                        academyName={brandingName.trim() || 'Growmore Academy'}
                        className="h-14 w-14 rounded-xl p-1 shadow-md ring-1 ring-white/20"
                        imgClassName="rounded-lg"
                        fallbackClassName="rounded-lg"
                      />
                      <div className="min-w-0">
                        <div className="truncate font-display text-base font-bold text-white">
                          {brandingName.trim() || 'Growmore Academy'}
                        </div>
                        <div className="truncate text-xs text-[#C7D2FE]">
                          {brandingTagline.trim() || 'Inspiring Excellence, Shaping Futures'}
                        </div>
                      </div>
                    </div>

                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleLogoFileChange}
                      className="sr-only"
                      aria-label="Upload Academy Logo"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={processingLogo || savingBranding}
                        onClick={() => logoInputRef.current?.click()}
                      >
                        {processingLogo ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : pendingLogoUrl ? (
                          <RefreshCw className="h-4 w-4 text-[#4F46E5]" />
                        ) : (
                          <ImagePlus className="h-4 w-4 text-[#4F46E5]" />
                        )}
                        {processingLogo
                          ? 'Processing...'
                          : pendingLogoUrl
                          ? 'Replace Logo'
                          : 'Upload Logo'}
                      </Button>

                      {pendingLogoUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={savingBranding}
                          onClick={handleRemoveLogo}
                          className="text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="h-4 w-4" />
                          Remove Logo
                        </Button>
                      )}

                      {pendingLogoUrl !== ASSETS.emblem && (
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={savingBranding}
                          onClick={handleResetDefaultEmblem}
                        >
                          <RotateCcw className="h-4 w-4" />
                          Default Emblem
                        </Button>
                      )}
                    </div>

                    <p className="text-[11px] leading-relaxed text-[#64748B]">
                      Supports PNG, JPG, JPEG, or WebP up to 5 MB. Large logos are automatically
                      optimized for crisp rendering across mobile, tablet, and desktop.
                    </p>
                  </div>
                </div>

                {/* Right: Academy Name, Tagline, Theme & Save */}
                <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="branding-academy-name">Academy Name *</Label>
                      <Input
                        id="branding-academy-name"
                        placeholder="e.g., Growmore Academy"
                        value={brandingName}
                        onChange={(e) => setBrandingName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="branding-tagline">Tagline / Motto</Label>
                      <Input
                        id="branding-tagline"
                        placeholder="e.g., Inspiring Excellence, Shaping Futures"
                        value={brandingTagline}
                        onChange={(e) => setBrandingTagline(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-1.5">
                        <Palette className="h-3.5 w-3.5 text-[#4F46E5]" />
                        Sidebar Active Accent
                      </Label>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            { id: 'royal', label: 'Royal Indigo', color: 'bg-[#4F46E5]' },
                            { id: 'cyan', label: 'Cyan', color: 'bg-[#06B6D4]' },
                            { id: 'purple', label: 'Violet', color: 'bg-[#7C3AED]' },
                            { id: 'emerald', label: 'Emerald', color: 'bg-[#10B981]' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={async () => {
                              setForm((f) => ({ ...f, themeAccent: opt.id }));
                              try {
                                await updateSettings({ themeAccent: opt.id });
                                toast.success(`Theme accent set to ${opt.label}`);
                              } catch (err) {
                                toast.error(err instanceof Error ? err.message : 'Update failed');
                              }
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                              form.themeAccent === opt.id
                                ? 'border-[#1E1B4B] bg-[#1E1B4B] text-white'
                                : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                            }`}
                          >
                            <span className={`h-2.5 w-2.5 rounded-full ${opt.color}`} />
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
                    <span className="text-xs text-[#64748B]">
                      {stagedLogoAsset
                        ? `Staged logo ready (${stagedLogoAsset.width}×${stagedLogoAsset.height}px · ${Math.max(1, Math.round(stagedLogoAsset.sizeBytes / 1024))} KB)`
                        : 'Only Super Admins can modify academy branding.'}
                    </span>
                    <div className="flex items-center gap-2">
                      {brandingDirty && (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={savingBranding}
                          onClick={() => {
                            setBrandingName(settings.academyName?.trim() || 'Growmore Academy');
                            setBrandingTagline(
                              settings.tagline || 'Inspiring Excellence, Shaping Futures'
                            );
                            setStagedLogoAsset(null);
                            setPendingLogoUrl(settings.logoUrl ?? '');
                          }}
                        >
                          Discard
                        </Button>
                      )}
                      <Button
                        type="submit"
                        variant="primary"
                        disabled={savingBranding || processingLogo}
                      >
                        {savingBranding ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4" />
                        )}
                        {savingBranding ? 'Saving to Cloud...' : 'Save Branding'}
                      </Button>
                    </div>
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Contact Details</CardTitle>
              <CardDescription>Displayed on printed fee receipts and official academy reports</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Phone</Label>
                  <Input
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Address</Label>
                  <Input
                    value={form.address}
                    onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  />
                </div>
                <div className="sm:col-span-2 pt-1">
                  <Button type="submit" variant="primary" disabled={saving}>
                    <Save className="h-4 w-4" />
                    {saving ? 'Saving...' : 'Save Contact Details'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-[#5B55F4]" />
                Campuses &amp; Branches ({campuses.length})
              </CardTitle>
              <CardDescription>
                Update campus contact details shown on fee receipts or add a new branch campus
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                {campuses.map((cp) => {
                  const draft = campusDrafts[cp.id] ?? {
                    name: cp.name,
                    phone: cp.phone,
                    address: cp.address,
                  };
                  const dirty =
                    draft.name !== cp.name ||
                    draft.phone !== cp.phone ||
                    draft.address !== cp.address;
                  return (
                    <div
                      key={cp.id}
                      className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:grid-cols-4 items-end"
                    >
                      <div className="space-y-1">
                        <Label className="text-xs">Campus Name ({cp.code})</Label>
                        <Input
                          value={draft.name}
                          onChange={(e) =>
                            setCampusDrafts((prev) => ({
                              ...prev,
                              [cp.id]: { ...draft, name: e.target.value },
                            }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Phone</Label>
                        <Input
                          value={draft.phone}
                          onChange={(e) =>
                            setCampusDrafts((prev) => ({
                              ...prev,
                              [cp.id]: { ...draft, phone: e.target.value },
                            }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Address</Label>
                        <Input
                          value={draft.address}
                          onChange={(e) =>
                            setCampusDrafts((prev) => ({
                              ...prev,
                              [cp.id]: { ...draft, address: e.target.value },
                            }))
                          }
                        />
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant={dirty ? 'primary' : 'outline'}
                        disabled={!dirty || savingCampusId === cp.id}
                        onClick={async () => {
                          if (!draft.name.trim()) {
                            toast.error('Campus name cannot be empty.');
                            return;
                          }
                          setSavingCampusId(cp.id);
                          try {
                            await updateCampus(cp.id, {
                              name: draft.name.trim(),
                              phone: draft.phone.trim(),
                              address: draft.address.trim(),
                            });
                            toast.success(`Updated ${draft.name.trim()}`);
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : 'Unable to update campus');
                          } finally {
                            setSavingCampusId(null);
                          }
                        }}
                      >
                        <Save className="h-3.5 w-3.5" />
                        {savingCampusId === cp.id ? 'Saving...' : dirty ? 'Save Campus' : 'Saved'}
                      </Button>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newCampusName.trim()) {
                    toast.error('Enter a campus name.');
                    return;
                  }
                  try {
                    await addCampus({
                      academyId: 'acad_almiftah',
                      name: newCampusName.trim(),
                      code: (newCampusCode.trim() || newCampusName.trim().slice(0, 4)).toUpperCase(),
                      address: newCampusAddress.trim() || settings.address,
                      phone: newCampusPhone.trim() || settings.phone,
                      principalName: session.name,
                      capacity: 150,
                      status: 'active',
                    });
                    toast.success(`Added campus ${newCampusName.trim()}`);
                    setNewCampusName('');
                    setNewCampusCode('');
                    setNewCampusPhone('');
                    setNewCampusAddress('');
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : 'Unable to add campus');
                  }
                }}
                className="grid grid-cols-1 gap-2.5 border-t border-[#E2E8F0] pt-4 sm:grid-cols-5 items-end"
              >
                <div className="space-y-1">
                  <Label className="text-xs">New Campus Name *</Label>
                  <Input
                    placeholder="e.g., North Campus"
                    value={newCampusName}
                    onChange={(e) => setNewCampusName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Short Code</Label>
                  <Input
                    placeholder="NORTH"
                    value={newCampusCode}
                    onChange={(e) => setNewCampusCode(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Phone</Label>
                  <Input
                    placeholder="+92 300 ..."
                    value={newCampusPhone}
                    onChange={(e) => setNewCampusPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Address</Label>
                  <Input
                    placeholder="Branch address"
                    value={newCampusAddress}
                    onChange={(e) => setNewCampusAddress(e.target.value)}
                  />
                </div>
                <Button type="submit" variant="outline">
                  <Plus className="h-4 w-4" />
                  Add Campus
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 14 Fixed Classes & Tuition Fees */}
        <TabsContent value="classes" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-[#4F46E5]" />
                Fixed Academy Classes (14 Standard Classes)
              </CardTitle>
              <CardDescription>
                Classes are standardized across Admin and Teacher portals (K.G, P.G, Nursery, Prep, and 1 to 10) to keep student records and attendance synchronized. Set the default monthly tuition fee for each class below.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-[#E2E8F0] md:hidden">
                {sortedClasses.map((cls) => {
                  const draftVal = classFeeDrafts[cls.id] ?? String(cls.monthlyFee);
                  const draftNum = Math.max(0, Number(draftVal) || 0);
                  const dirty = draftNum !== cls.monthlyFee;
                  return (
                    <div key={cls.id} className="flex items-center justify-between gap-2.5 p-3">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0B1736]">Class {cls.name}</div>
                        <div className="text-[11px] text-[#64748B]">
                          Current: {formatCurrency(cls.monthlyFee, settings.currencySymbol)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Input
                          type="number"
                          min={0}
                          className="h-8 w-24 font-mono tabular-nums text-xs"
                          value={draftVal}
                          onChange={(e) =>
                            setClassFeeDrafts((prev) => ({
                              ...prev,
                              [cls.id]: e.target.value,
                            }))
                          }
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant={dirty ? 'primary' : 'outline'}
                          disabled={!dirty || savingFeeClassId === cls.id}
                          onClick={async () => {
                            setSavingFeeClassId(cls.id);
                            try {
                              await updateClass(cls.id, { monthlyFee: draftNum });
                              toast.success(`Updated Class ${cls.name} monthly fee`);
                            } catch (err) {
                              toast.error(
                                err instanceof Error ? err.message : 'Unable to update fee'
                              );
                            } finally {
                              setSavingFeeClassId(null);
                            }
                          }}
                        >
                          {savingFeeClassId === cls.id ? '...' : dirty ? 'Save' : 'Saved'}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead>Default Monthly Fee ({settings.currencySymbol})</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedClasses.map((cls) => {
                      const draftVal = classFeeDrafts[cls.id] ?? String(cls.monthlyFee);
                      const draftNum = Math.max(0, Number(draftVal) || 0);
                      const dirty = draftNum !== cls.monthlyFee;
                      return (
                        <TableRow key={cls.id}>
                          <TableCell className="font-mono text-xs text-[#64748B] tabular-nums">
                            {cls.order}
                          </TableCell>
                          <TableCell className="font-semibold text-[#0B1736]">
                            Class {cls.name}
                            <div className="text-[11px] font-normal text-[#64748B]">
                              Current: {formatCurrency(cls.monthlyFee, settings.currencySymbol)}
                            </div>
                          </TableCell>
                          <TableCell className="w-48">
                            <Input
                              type="number"
                              min={0}
                              className="h-9 font-mono tabular-nums"
                              value={draftVal}
                              onChange={(e) =>
                                setClassFeeDrafts((prev) => ({
                                  ...prev,
                                  [cls.id]: e.target.value,
                                }))
                              }
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant={dirty ? 'primary' : 'outline'}
                              disabled={!dirty || savingFeeClassId === cls.id}
                              onClick={async () => {
                                setSavingFeeClassId(cls.id);
                                try {
                                  await updateClass(cls.id, { monthlyFee: draftNum });
                                  toast.success(`Updated Class ${cls.name} monthly fee`);
                                } catch (err) {
                                  toast.error(
                                    err instanceof Error ? err.message : 'Unable to update fee'
                                  );
                                } finally {
                                  setSavingFeeClassId(null);
                                }
                              }}
                            >
                              {savingFeeClassId === cls.id ? 'Saving...' : dirty ? 'Save Fee' : 'Saved'}
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Fee & Attendance Rules */}
        <TabsContent value="fees">
          <Card>
            <CardHeader>
              <CardTitle>Academic Session, Fee Defaults &amp; Attendance Rules</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Current Academic Session</Label>
                  <Select
                    value={form.currentSessionId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((f) => ({ ...f, currentSessionId: val }));
                      void setCurrentAcademicYear(val).catch((err) =>
                        toast.error(err instanceof Error ? err.message : 'Session update failed')
                      );
                    }}
                    options={academicYears.map((y) => ({ value: y.id, label: y.name }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Default Monthly Fee ({settings.currencySymbol})</Label>
                  <Input
                    type="number"
                    value={form.defaultMonthlyFee}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, defaultMonthlyFee: Number(e.target.value) }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Currency Symbol / Prefix</Label>
                  <Input
                    value={form.currencySymbol}
                    onChange={(e) => setForm((f) => ({ ...f, currencySymbol: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Receipt Number Prefix</Label>
                  <Input
                    value={form.receiptPrefix}
                    onChange={(e) => setForm((f) => ({ ...f, receiptPrefix: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Late Attendance Threshold (Minutes)</Label>
                  <Input
                    type="number"
                    value={form.lateThresholdMinutes}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, lateThresholdMinutes: Number(e.target.value) }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Max Allowed Discount (%)</Label>
                  <Input
                    type="number"
                    value={form.maxDiscountPercent}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, maxDiscountPercent: Number(e.target.value) }))
                    }
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Fee Receipt Footer Note</Label>
                  <Input
                    value={form.receiptFooterNote}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, receiptFooterNote: e.target.value }))
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit" variant="primary" disabled={saving}>
                    <Save className="h-4 w-4" />
                    {saving ? 'Saving...' : 'Save Fee & Attendance Rules'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Teacher Permissions & Class Access */}
        <TabsContent value="permissions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#2563EB]" />
                Teacher Portal Permissions
              </CardTitle>
              <CardDescription>
                Control what teachers can access and perform inside the Teacher Portal. Changes apply immediately via Firestore sync.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-[#E2E8F0]">
              {TEACHER_PERMISSION_ITEMS.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#0B1736]">{item.label}</div>
                    <div className="text-xs text-[#64748B]">{item.description}</div>
                  </div>
                  <Switch
                    checked={settings.teacherPermissions[item.key]}
                    onCheckedChange={async (checked) => {
                      try {
                        await updateTeacherPermissions({ [item.key]: checked });
                        toast.success(`${item.label}: ${checked ? 'Enabled' : 'Disabled'}`);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Permission update failed');
                      }
                    }}
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-[#4F46E5]" />
                Teacher Class Access (14 Fixed Classes)
              </CardTitle>
              <CardDescription>
                Select which classes each registered teacher account can view and manage. Students added in those classes synchronize automatically between Admin and Teacher portals.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {teacherUsers.length === 0 ? (
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs text-[#64748B]">
                  No teacher user documents detected yet. Once a teacher signs in with Firebase Authentication, their account appears here so you can adjust their assigned classes.
                </div>
              ) : (
                teacherUsers.map((teacherUser) => {
                  const savedIds = normalizeClassIdList(teacherUser.assignedClassIds);
                  const draftIds = teacherClassDrafts[teacherUser.uid] ?? savedIds;
                  const draftSet = new Set(draftIds);
                  const isDirty =
                    draftIds.length !== savedIds.length ||
                    draftIds.some((id) => !savedIds.includes(id));

                  return (
                    <div
                      key={teacherUser.uid}
                      className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-[#0B1736]">
                            {teacherUser.name || 'Teacher Account'}
                          </div>
                          <div className="font-mono text-xs text-[#64748B]">
                            {teacherUser.email} · {draftIds.length} / {FIXED_CLASSES.length} classes selected
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setTeacherClassDrafts((prev) => ({
                                ...prev,
                                [teacherUser.uid]: FIXED_CLASSES.map((c) => c.id),
                              }))
                            }
                          >
                            <CheckSquare className="h-3.5 w-3.5" />
                            Select All 14
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant={isDirty ? 'primary' : 'outline'}
                            disabled={!isDirty || savingTeacherUid === teacherUser.uid}
                            onClick={async () => {
                              setSavingTeacherUid(teacherUser.uid);
                              try {
                                await updateTeacherClassAccess(teacherUser.uid, draftIds);
                                toast.success(
                                  `Updated class access for ${teacherUser.email} (${draftIds.length} classes)`
                                );
                              } catch (err) {
                                toast.error(
                                  err instanceof Error ? err.message : 'Unable to save class access'
                                );
                              } finally {
                                setSavingTeacherUid(null);
                              }
                            }}
                          >
                            <Save className="h-3.5 w-3.5" />
                            {savingTeacherUid === teacherUser.uid
                              ? 'Saving...'
                              : isDirty
                              ? 'Save Class Access'
                              : 'Saved'}
                          </Button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
                        {FIXED_CLASSES.map((cls) => {
                          const checked = draftSet.has(cls.id);
                          return (
                            <label
                              key={cls.id}
                              className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                                checked
                                  ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#1E1B4B]'
                                  : 'border-[#E2E8F0] bg-white text-[#64748B] hover:bg-slate-50'
                              }`}
                            >
                              <Checkbox
                                checked={checked}
                                onCheckedChange={(nextChecked) => {
                                  const nextSet = new Set(draftIds);
                                  if (nextChecked) nextSet.add(cls.id);
                                  else nextSet.delete(cls.id);
                                  setTeacherClassDrafts((prev) => ({
                                    ...prev,
                                    [teacherUser.uid]: FIXED_CLASSES.map((c) => c.id).filter((id) =>
                                      nextSet.has(id)
                                    ),
                                  }));
                                }}
                              />
                              <span>{cls.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Academy Notices */}
        <TabsContent value="notices" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Megaphone className="h-5 w-5 text-[#5B55F4]" />
                Publish Academy Notice
              </CardTitle>
              <CardDescription>
                Announcements appear on the Admin Dashboard and Teacher Portal
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePublishNotice} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Notice Title *</Label>
                    <Input
                      value={noticeTitle}
                      onChange={(e) => setNoticeTitle(e.target.value)}
                      placeholder="e.g., Monthly Test Schedule or Fee Due Reminder"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Audience</Label>
                    <Select
                      value={noticeAudience}
                      onChange={(e) => setNoticeAudience(e.target.value as typeof noticeAudience)}
                      options={[
                        { value: 'all', label: 'All Staff & Parents' },
                        { value: 'teachers', label: 'Teachers Only' },
                        { value: 'parents', label: 'Parents / Guardians' },
                      ]}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Message *</Label>
                  <Textarea
                    rows={3}
                    value={noticeBody}
                    onChange={(e) => setNoticeBody(e.target.value)}
                    placeholder="Write announcement details..."
                    required
                  />
                </div>
                <Button type="submit" variant="primary" disabled={postingNotice}>
                  <Megaphone className="h-4 w-4" />
                  {postingNotice ? 'Publishing...' : 'Publish Notice'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Published Notices ({notices.length})</CardTitle>
              <CardDescription>Visible in the header Alerts menu and Dashboard</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {notices.length === 0 ? (
                <div className="px-6 py-8 text-center text-xs text-[#64748B]">
                  No notices published yet.
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {notices.map((n) => (
                    <div key={n.id} className="flex items-start justify-between gap-3 px-3.5 py-2.5 sm:px-5 sm:py-3 text-xs">
                      <div className="min-w-0 space-y-1">
                        <div className="font-semibold text-sm text-[#25205B]">{n.title}</div>
                        <p className="text-[#64748B]">{n.body}</p>
                        <div className="text-[11px] text-[#94A3B8]">
                          {formatDate(n.createdAt)} · Audience: {n.audience} · By {n.author}
                        </div>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Delete Notice"
                        onClick={async () => {
                          try {
                            await deleteNotice(n.id);
                            toast.success('Deleted notice');
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : 'Delete failed');
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-[#DC2626]" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Backup & Activity Logs */}
        <TabsContent value="data" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Firebase Export &amp; Local Pre-Cleanup Safety Backup</CardTitle>
              <CardDescription>
                Export your live Firestore academy records as JSON, or recover any pre-cleanup custom browser records.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary" onClick={handleExportJson}>
                  <Download className="h-4 w-4" />
                  Export Live Firebase JSON
                </Button>
                {localInspection.hasBackup && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      const ok = downloadLocalBackupJson();
                      if (ok) toast.success('Downloaded pre-cleanup local backup JSON');
                      else toast.info('No local backup snapshot found');
                    }}
                  >
                    <Download className="h-4 w-4" />
                    Download Pre-Cleanup Backup
                  </Button>
                )}
                {customTotal > 0 && (
                  <Button
                    variant="outline"
                    disabled={migrating}
                    onClick={() => void handleMigrateCustomLocalRecords()}
                  >
                    <CloudUpload className="h-4 w-4 text-[#5B55F4]" />
                    {migrating
                      ? 'Migrating...'
                      : `Migrate ${customTotal} Custom Local Record(s) to Firebase`}
                  </Button>
                )}
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
                Local storage inspection:{' '}
                <strong className="text-[#17233B]">
                  {localInspection.hasBackup
                    ? `Pre-cleanup backup saved (${localInspection.backupCreatedAt?.slice(0, 10) ?? 'available'}).`
                    : 'No legacy local demo data found.'}
                </strong>{' '}
                {customTotal > 0
                  ? `${customTotal} user-created local record(s) detected and preserved.`
                  : 'Zero unmigrated custom records.'}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Activity Logs</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Actor</TableHead>
                    <TableHead>Module</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-8 text-center text-xs text-[#64748B]">
                        No activity logs recorded yet. Actions you perform will appear here in real time.
                      </TableCell>
                    </TableRow>
                  ) : (
                    auditLogs.slice(0, 15).map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="font-mono text-xs">{log.timestamp}</TableCell>
                        <TableCell className="text-xs font-medium">{log.actorName}</TableCell>
                        <TableCell className="text-xs">{log.module}</TableCell>
                        <TableCell className="text-xs">{log.action}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
