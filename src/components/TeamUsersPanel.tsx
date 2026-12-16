import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Users,
  UserPlus,
  FileSpreadsheet,
  Search,
  Lock,
  Unlock,
  Send,
  Link2,
  Pencil,
  Trash2,
  X,
  Check,
  Loader2,
  Upload,
  Download,
  AlertCircle,
  CheckCircle2,
  Mail,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import type {
  AuthUser,
  CompanyInviteStatus,
  CompanyUser,
  CompanyUserInput,
  TemplateId,
} from '../types/signature';
import { TEMPLATE_CATALOG } from '../data/presets';
import {
  buildInviteLoginUrl,
  buildMailtoInviteHref,
  bulkImportCompanyUsers,
  createCompanyUser,
  deleteCompanyUser,
  fetchCompanyUsers,
  isCompanyUsersDbConfigured,
  normalizeTemplateId,
  sanitizeUsername,
  sendCompanyInviteEmail,
  updateCompanyUser,
} from '../utils/companyUsersDb';

interface TeamUsersPanelProps {
  user: AuthUser | null;
  companyName: string;
  seatLimit: number;
  planName: string;
  isDark: boolean;
  isAr: boolean;
  onNotify: (msg: string) => void;
  onOpenSettings?: () => void;
}

interface ParsedExcelRow {
  rowIndex: number;
  fullName: string;
  email: string;
  username: string;
  allowTemplateSelection: boolean;
  assignedTemplate: TemplateId;
  valid: boolean;
  error?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getTemplateMeta(id: TemplateId) {
  return TEMPLATE_CATALOG.find((t) => t.id === id) || TEMPLATE_CATALOG[0];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function parseBooleanCell(raw: unknown, fallback: boolean): boolean {
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return raw !== 0;
  if (typeof raw === 'string') {
    const val = raw.trim().toLowerCase();
    if (!val) return fallback;
    if (['true', 'yes', 'y', '1', 'allow', 'allowed', 'on', 'نعم', 'مسموح'].includes(val)) {
      return true;
    }
    if (
      ['false', 'no', 'n', '0', 'lock', 'locked', 'default', 'off', 'لا', 'مغلق', 'ثابت'].includes(
        val
      )
    ) {
      return false;
    }
  }
  return fallback;
}

function pickColumnValue(row: Record<string, unknown>, candidates: string[]): unknown {
  const keys = Object.keys(row);
  for (const candidate of candidates) {
    const target = candidate.toLowerCase();
    const matched = keys.find(
      (k) => k.trim().toLowerCase() === target || k.trim().toLowerCase().includes(target)
    );
    if (matched !== undefined && row[matched] !== undefined && String(row[matched]).trim() !== '') {
      return row[matched];
    }
  }
  return undefined;
}

export const TeamUsersPanel: React.FC<TeamUsersPanelProps> = ({
  user,
  companyName,
  seatLimit,
  planName,
  isDark,
  isAr,
  onNotify,
  onOpenSettings,
}) => {
  const ownerEmail = (user?.email || 'owner@customesignature.app').trim().toLowerCase();
  const effectiveCompany = (companyName || user?.workspaceName || 'Custom Esignature').trim();

  const [users, setUsers] = useState<CompanyUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CompanyInviteStatus>('all');

  // Row-level loading / feedback states
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add / Edit modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<CompanyUser | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [allowTemplateSelection, setAllowTemplateSelection] = useState(true);
  const [assignedTemplate, setAssignedTemplate] = useState<TemplateId>('minimal-verified');
  const [sendInviteOnAdd, setSendInviteOnAdd] = useState(true);
  const [savingUser, setSavingUser] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Post-invite rate-limit fallback dialog
  const [fallbackInviteMember, setFallbackInviteMember] = useState<{
    member: CompanyUser;
    reason: string;
  } | null>(null);

  // Delete confirmation modal
  const [deletingTarget, setDeletingTarget] = useState<CompanyUser | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Bulk Excel Import modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkFileName, setBulkFileName] = useState<string | null>(null);
  const [bulkRows, setBulkRows] = useState<ParsedExcelRow[]>([]);
  const [bulkDefaultAllowTemplate, setBulkDefaultAllowTemplate] = useState(false);
  const [bulkDefaultTemplate, setBulkDefaultTemplate] = useState<TemplateId>('minimal-verified');
  const [bulkSendInvites, setBulkSendInvites] = useState(true);
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkResultNote, setBulkResultNote] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadUsers = useCallback(async () => {
    if (!isCompanyUsersDbConfigured()) {
      setLoading(false);
      setLoadError(
        isAr
          ? 'قاعدة بيانات Supabase غير مهيأة في .env.local'
          : 'Supabase Database is not configured in .env.local'
      );
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchCompanyUsers(ownerEmail);
      setUsers(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load company users';
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, [ownerEmail, isAr]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  // Stats & Seat Limit calculations
  const stats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.inviteStatus === 'active').length;
    const invited = users.filter((u) => u.inviteStatus === 'invited').length;
    const locked = users.filter((u) => !u.allowTemplateSelection).length;
    return { total, active, invited, locked };
  }, [users]);

  const effectiveSeatLimit = Math.max(1, seatLimit || 25);
  const remainingSeats = Math.max(0, effectiveSeatLimit - users.length);
  const isAtSeatLimit = users.length >= effectiveSeatLimit;
  const seatUsagePct = Math.min(100, Math.round((users.length / effectiveSeatLimit) * 100));

  const formatSeatError = (rawMessage: string): string => {
    if (rawMessage.startsWith('PLAN_SEAT_LIMIT_REACHED:')) {
      const limit = rawMessage.split(':')[1] || String(effectiveSeatLimit);
      return isAr
        ? `وصلت للحد الأقصى للمستخدمين (${limit}) في باقتك الحالية (${planName}). قم بترقية الباقة من الإعدادات لإضافة المزيد.`
        : `You reached the maximum limit of ${limit} users on your ${planName} plan. Upgrade in Settings to add more seats.`;
    }
    if (rawMessage.startsWith('PLAN_SEAT_LIMIT_EXCEEDED:')) {
      const [, rem, lim] = rawMessage.split(':');
      return isAr
        ? `العدد المستورد يتجاوز المقاعد المتبقية (${rem} متبقي من أصل ${lim} في باقتك). قلّل الصفوف أو قم بترقية الباقة من الإعدادات.`
        : `Import exceeds your remaining seats (${rem} left out of ${lim} on your plan). Reduce rows or upgrade your plan in Settings.`;
    }
    return rawMessage;
  };

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.inviteStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, statusFilter]);

  // Open Add Modal
  const openAddModal = () => {
    if (isAtSeatLimit) {
      onNotify(
        isAr
          ? `وصلت للحد الأقصى (${effectiveSeatLimit} مستخدم) في باقة ${planName}. قم بترقية الباقة من الإعدادات.`
          : `Seat limit reached (${effectiveSeatLimit} users) on ${planName}. Upgrade in Settings.`
      );
      return;
    }
    setEditingUser(null);
    setFullName('');
    setEmail('');
    setUsername('');
    setUsernameTouched(false);
    setAllowTemplateSelection(true);
    setAssignedTemplate('minimal-verified');
    setSendInviteOnAdd(true);
    setFormError(null);
    setEditorOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (member: CompanyUser) => {
    setEditingUser(member);
    setFullName(member.fullName);
    setEmail(member.email);
    setUsername(member.username);
    setUsernameTouched(true);
    setAllowTemplateSelection(member.allowTemplateSelection);
    setAssignedTemplate(member.assignedTemplate);
    setFormError(null);
    setEditorOpen(true);
  };

  const handleEmailChange = (val: string) => {
    setEmail(val);
    if (!usernameTouched && !editingUser) {
      const prefix = val.split('@')[0]?.toLowerCase().replace(/[^a-z0-9._-]/g, '') || '';
      if (prefix) setUsername(prefix);
    }
  };

  const handleFullNameChange = (val: string) => {
    setFullName(val);
    if (!usernameTouched && !editingUser && !email.includes('@')) {
      const slug = val.trim().toLowerCase().replace(/\s+/g, '.').replace(/[^a-z0-9._-]/g, '');
      setUsername(slug);
    }
  };

  const handleSubmitUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const cleanUsername = sanitizeUsername(username, trimmedEmail);

    if (!trimmedName) {
      setFormError(isAr ? 'يرجى إدخال اسم المستخدم.' : 'Please enter the user’s full name.');
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setFormError(
        isAr ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'Please enter a valid email address.'
      );
      return;
    }
    if (!cleanUsername) {
      setFormError(isAr ? 'يرجى إدخال اليوزرنيم.' : 'Please enter a valid username.');
      return;
    }

    const input: CompanyUserInput = {
      fullName: trimmedName,
      email: trimmedEmail,
      username: cleanUsername,
      allowTemplateSelection,
      assignedTemplate,
    };

    setSavingUser(true);
    try {
      if (editingUser) {
        const updated = await updateCompanyUser(editingUser.id, input);
        setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
        setEditorOpen(false);
        onNotify(
          isAr
            ? `تم تحديث بيانات ${updated.fullName} بنجاح.`
            : `Updated ${updated.fullName} in database.`
        );
      } else {
        const { user: created, invite } = await createCompanyUser(
          ownerEmail,
          effectiveCompany,
          input,
          sendInviteOnAdd,
          effectiveSeatLimit
        );
        setUsers((prev) => [created, ...prev]);
        setEditorOpen(false);

        if (sendInviteOnAdd && invite) {
          if (invite.sent) {
            onNotify(
              isAr
                ? `تمت إضافة ${created.fullName} وإرسال إيميل الدعوة بنجاح!`
                : `Added ${created.fullName} and sent invitation email!`
            );
          } else {
            setFallbackInviteMember({
              member: created,
              reason:
                invite.error ||
                (isAr
                  ? 'تعذّر الإرسال التلقائي عبر SMTP، يمكنك مشاركة رابط الدعوة مباشرة.'
                  : 'Automatic email hit SMTP limits; you can copy or send the invite link directly.'),
            });
            onNotify(
              isAr
                ? `تم حفظ ${created.fullName} في الداتا بيز — رابط الدعوة جاهز للمشاركة.`
                : `Saved ${created.fullName} to database — invite link ready.`
            );
          }
        } else {
          onNotify(
            isAr
              ? `تمت إضافة ${created.fullName} إلى قاعدة البيانات.`
              : `Added ${created.fullName} to database.`
          );
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Operation failed';
      setFormError(formatSeatError(msg));
    } finally {
      setSavingUser(false);
    }
  };

  const handleResendInvite = async (member: CompanyUser) => {
    setResendingId(member.id);
    try {
      const res = await sendCompanyInviteEmail(member);
      if (res.sent) {
        const nowIso = new Date().toISOString();
        setUsers((prev) =>
          prev.map((u) =>
            u.id === member.id
              ? {
                  ...u,
                  inviteStatus: u.inviteStatus === 'active' ? 'active' : 'invited',
                  invitedAt: nowIso,
                }
              : u
          )
        );
        onNotify(
          isAr
            ? `تم إرسال إيميل الدعوة إلى ${member.email}`
            : `Invitation email sent to ${member.email}`
        );
      } else {
        setFallbackInviteMember({
          member,
          reason:
            res.error ||
            (isAr
              ? 'وصلت للحد المسموح لإرسال الإيميلات في Supabase، شارك الرابط مباشرة.'
              : 'Supabase email rate limit reached — share the invite link directly.'),
        });
      }
    } finally {
      setResendingId(null);
    }
  };

  const handleCopyInviteLink = async (member: CompanyUser) => {
    const url = buildInviteLoginUrl(member.inviteToken);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(member.id);
      onNotify(
        isAr
          ? `تم نسخ رابط دعوة ${member.fullName}`
          : `Copied invite login link for ${member.fullName}`
      );
      setTimeout(() => setCopiedId((prev) => (prev === member.id ? null : prev)), 2200);
    } catch {
      onNotify(url);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;
    setIsDeleting(true);
    try {
      await deleteCompanyUser(deletingTarget.id);
      setUsers((prev) => prev.filter((u) => u.id !== deletingTarget.id));
      onNotify(
        isAr
          ? `تم حذف ${deletingTarget.fullName} من قاعدة البيانات.`
          : `Deleted ${deletingTarget.fullName} from database.`
      );
      setDeletingTarget(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete user';
      onNotify(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  // ==================== EXCEL BULK IMPORT ====================
  const handleDownloadSampleExcel = () => {
    const sampleData = [
      {
        'Full Name': 'Sarah Ahmed',
        Email: 'sarah.ahmed@company.com',
        Username: 'sarah.ahmed',
        'Allow Template Selection': 'Yes',
        'Assigned Template': 'minimal-verified',
      },
      {
        'Full Name': 'Omar Khaled',
        Email: 'omar.khaled@company.com',
        Username: 'omar.khaled',
        'Allow Template Selection': 'No',
        'Assigned Template': 'minimal-verified',
      },
    ];
    const sheet = XLSX.utils.json_to_sheet(sampleData);
    sheet['!cols'] = [
      { wch: 22 },
      { wch: 28 },
      { wch: 18 },
      { wch: 24 },
      { wch: 20 },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Users');
    XLSX.writeFile(workbook, 'company-users-template.xlsx');
    onNotify(
      isAr
        ? 'تم تحميل ملف الإكسيل النموذجي بنجاح.'
        : 'Downloaded sample Excel template (.xlsx).'
    );
  };

  const parseExcelFile = async (file: File) => {
    setBulkError(null);
    setBulkResultNote(null);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        setBulkError(isAr ? 'ملف الإكسيل فارغ.' : 'The uploaded Excel file has no sheets.');
        return;
      }

      const sheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      if (rawRows.length === 0) {
        setBulkError(
          isAr
            ? 'لا توجد صفوف بيانات داخل ملف الإكسيل.'
            : 'No user rows were found in the uploaded file.'
        );
        return;
      }

      const seenEmails = new Set<string>();
      const parsed: ParsedExcelRow[] = rawRows.map((row, idx) => {
        const rawName = String(
          pickColumnValue(row, ['full name', 'fullname', 'name', 'الاسم', 'الاسم الكامل']) ?? ''
        ).trim();
        const rawEmail = String(
          pickColumnValue(row, ['email', 'e-mail', 'mail', 'الايميل', 'الإيميل', 'البريد']) ?? ''
        )
          .trim()
          .toLowerCase();
        const rawUsername = String(
          pickColumnValue(row, ['username', 'user name', 'handle', 'اليوزرنيم', 'اسم المستخدم']) ?? ''
        ).trim();
        const rawAllow = pickColumnValue(row, [
          'allow template',
          'choose template',
          'can choose',
          'allow_template_selection',
          'اختيار القالب',
          'تغيير القالب',
        ]);
        const rawTemplate = String(
          pickColumnValue(row, [
            'assigned template',
            'default template',
            'template',
            'assigned_template',
            'القالب',
          ]) ?? ''
        ).trim();

        const emailValid = EMAIL_REGEX.test(rawEmail);
        const duplicateInFile = emailValid && seenEmails.has(rawEmail);
        if (emailValid) seenEmails.add(rawEmail);

        const resolvedName =
          rawName ||
          (rawEmail
            ? rawEmail
                .split('@')[0]
                .replace(/[._-]+/g, ' ')
                .replace(/\b\w/g, (c) => c.toUpperCase())
            : '');

        let error: string | undefined;
        if (!emailValid) {
          error = isAr ? 'إيميل غير صحيح' : 'Invalid email';
        } else if (duplicateInFile) {
          error = isAr ? 'إيميل مكرر بالملف' : 'Duplicate in file';
        } else if (!resolvedName) {
          error = isAr ? 'الاسم مفقود' : 'Missing name';
        }

        return {
          rowIndex: idx + 2,
          fullName: resolvedName,
          email: rawEmail,
          username: sanitizeUsername(rawUsername, rawEmail),
          allowTemplateSelection: parseBooleanCell(rawAllow, bulkDefaultAllowTemplate),
          assignedTemplate: rawTemplate
            ? normalizeTemplateId(rawTemplate)
            : bulkDefaultTemplate,
          valid: !error,
          error,
        };
      });

      setBulkFileName(file.name);
      setBulkRows(parsed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not parse Excel file';
      setBulkError(msg);
    }
  };

  const validBulkRows = useMemo(() => bulkRows.filter((r) => r.valid), [bulkRows]);

  const bulkNewEmailCount = useMemo(() => {
    const existingSet = new Set(users.map((u) => u.email.trim().toLowerCase()));
    return validBulkRows.filter((r) => !existingSet.has(r.email.trim().toLowerCase())).length;
  }, [validBulkRows, users]);

  const bulkExceedsSeats = bulkNewEmailCount > remainingSeats;

  const handleRunBulkImport = async () => {
    if (validBulkRows.length === 0) return;
    if (bulkExceedsSeats) {
      setBulkError(
        formatSeatError(`PLAN_SEAT_LIMIT_EXCEEDED:${remainingSeats}:${effectiveSeatLimit}`)
      );
      return;
    }
    setBulkImporting(true);
    setBulkError(null);
    setBulkResultNote(null);

    try {
      const summary = await bulkImportCompanyUsers(
        ownerEmail,
        effectiveCompany,
        validBulkRows.map((r) => ({
          fullName: r.fullName,
          email: r.email,
          username: r.username,
          allowTemplateSelection: r.allowTemplateSelection,
          assignedTemplate: r.assignedTemplate,
        })),
        bulkSendInvites,
        effectiveSeatLimit
      );

      await loadUsers();

      if (bulkSendInvites && summary.rateLimited) {
        setBulkResultNote(
          isAr
            ? `تم حفظ ${summary.savedUsers.length} مستخدم في الداتا بيز. تم إرسال ${summary.invitesSent} دعوة، وتوقفت الباقية (${summary.invitesFailed}) بسبب حد إرسال الإيميلات في Supabase — يمكنك إرسالها لاحقًا أو نسخ رابط الدعوة لكل مستخدم.`
            : `Saved ${summary.savedUsers.length} users to database. Sent ${summary.invitesSent} invites; ${summary.invitesFailed} paused due to Supabase email rate limit — you can resend or copy their invite links from the list.`
        );
      } else {
        onNotify(
          isAr
            ? `تم استيراد ${summary.savedUsers.length} مستخدم بنجاح${
                bulkSendInvites ? ` وإرسال ${summary.invitesSent} إيميل دعوة` : ''
              }!`
            : `Imported ${summary.savedUsers.length} users${
                bulkSendInvites ? ` and sent ${summary.invitesSent} invite emails` : ''
              }!`
        );
        setBulkOpen(false);
        setBulkRows([]);
        setBulkFileName(null);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bulk import failed';
      setBulkError(formatSeatError(msg));
    } finally {
      setBulkImporting(false);
    }
  };

  // Styling tokens matching Dashboard dark/light + #0000FF electric blue
  const cardSurface = isDark
    ? 'border-white/[0.07] bg-[#15161B]'
    : 'border-slate-200/90 bg-white';
  const subtleSurface = isDark
    ? 'border-white/[0.07] bg-[#111217]'
    : 'border-slate-200 bg-slate-50/80';
  const inputSurface = isDark
    ? 'border-white/[0.09] bg-[#0F1014] text-white placeholder:text-zinc-500 focus:border-[#0000FF]'
    : 'border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-[#0000FF]';
  const mutedText = isDark ? 'text-[#848694]' : 'text-slate-500';
  const borderLine = isDark ? 'border-white/[0.07]' : 'border-slate-200/90';

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* ==================== TOP STATS STRIP (5 CARDS) ==================== */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            {
              label: isAr ? 'إجمالي المستخدمين' : 'Total Users',
              value: stats.total,
              dot: 'bg-[#0000FF]',
            },
            {
              label: isAr ? 'مفعّلين (Active)' : 'Active Members',
              value: stats.active,
              dot: 'bg-emerald-500',
            },
            {
              label: isAr ? 'تمت دعوتهم' : 'Invited',
              value: stats.invited,
              dot: 'bg-sky-500',
            },
            {
              label: isAr ? 'قالب الشركة الثابت' : 'Company Template',
              value: stats.locked,
              dot: 'bg-amber-500',
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className={`rounded-2xl border px-4 py-3.5 transition ${cardSurface}`}
            >
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${stat.dot}`} />
                <span className={`text-[11px] font-semibold ${mutedText}`}>{stat.label}</span>
              </div>
              <div className="mt-1.5 text-2xl font-extrabold tracking-tight">{stat.value}</div>
            </div>
          ))}

          {/* 5th Card: User Seats Used / Plan Limit */}
          <div
            onClick={onOpenSettings}
            role={onOpenSettings ? 'button' : undefined}
            tabIndex={onOpenSettings ? 0 : undefined}
            onKeyDown={(e) => {
              if (onOpenSettings && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onOpenSettings();
              }
            }}
            title={
              onOpenSettings
                ? isAr
                  ? `${planName} — اضغط لتغيير الباقة`
                  : `${planName} — Click to manage plan`
                : planName
            }
            className={`col-span-2 rounded-2xl border px-4 py-3.5 transition sm:col-span-1 ${cardSurface} ${
              onOpenSettings
                ? isDark
                  ? 'cursor-pointer hover:border-[#0000FF]/50'
                  : 'cursor-pointer hover:border-[#0000FF]/40'
                : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isAtSeatLimit
                      ? 'bg-rose-500'
                      : seatUsagePct >= 80
                      ? 'bg-amber-500'
                      : 'bg-violet-500'
                  }`}
                />
                <span className={`truncate text-[11px] font-semibold ${mutedText}`}>
                  {isAr ? 'مقاعد الباقة' : 'User Seats'}
                </span>
              </div>
              <span
                className={`truncate text-[10px] font-bold ${
                  isAtSeatLimit
                    ? 'text-rose-400'
                    : isDark
                    ? 'text-[#8899FF]'
                    : 'text-[#0000FF]'
                }`}
              >
                {planName.replace(/^Company\s+/i, '')}
              </span>
            </div>

            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-2xl font-extrabold tracking-tight">{users.length}</span>
              <span className={`text-sm font-bold ${mutedText}`}>/ {effectiveSeatLimit}</span>
            </div>

            <div
              className={`mt-2 h-1 w-full overflow-hidden rounded-full ${
                isDark ? 'bg-white/[0.08]' : 'bg-slate-200'
              }`}
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isAtSeatLimit
                    ? 'bg-rose-500'
                    : seatUsagePct >= 80
                    ? 'bg-amber-500'
                    : 'bg-[#0000FF]'
                }`}
                style={{ width: `${seatUsagePct}%` }}
              />
            </div>
          </div>
        </div>

        {/* ==================== TOOLBAR ==================== */}
        <div
          className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${cardSurface}`}
        >
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            {/* Search */}
            <div className="relative min-w-[210px] flex-1 sm:max-w-xs">
              <Search
                className={`pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 ${mutedText}`}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isAr ? 'ابحث بالاسم أو الإيميل أو اليوزرنيم...' : 'Search name, email, @username...'
                }
                className={`h-9 w-full rounded-xl border pe-3 ps-9 text-xs font-medium outline-none transition ${inputSurface}`}
              />
            </div>

            {/* Status Filter Pills */}
            <div
              className={`inline-flex items-center rounded-xl border p-0.5 ${
                isDark ? 'border-white/[0.08] bg-[#0F1014]' : 'border-slate-200 bg-slate-100/80'
              }`}
            >
              {(
                [
                  { id: 'all', label: isAr ? 'الكل' : 'All' },
                  { id: 'active', label: isAr ? 'نشط' : 'Active' },
                  { id: 'invited', label: isAr ? 'مدعو' : 'Invited' },
                  { id: 'pending', label: isAr ? 'معلّق' : 'Pending' },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? isDark
                          ? 'bg-white text-black'
                          : 'bg-slate-900 text-white'
                        : mutedText
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadUsers()}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                isDark
                  ? 'border-white/[0.08] bg-[#1A1B21] text-zinc-300 hover:bg-[#22242C]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
              title={isAr ? 'تحديث القائمة' : 'Refresh list'}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => {
                setBulkError(null);
                setBulkResultNote(null);
                setBulkOpen(true);
              }}
              className={`inline-flex h-9 items-center gap-2 rounded-xl border px-3.5 text-xs font-bold transition ${
                isDark
                  ? 'border-white/[0.1] bg-[#1A1B21] text-zinc-100 hover:bg-[#22242C]'
                  : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" />
              <span>{isAr ? 'استيراد من Excel' : 'Import Excel'}</span>
            </button>

            <button
              type="button"
              onClick={openAddModal}
              disabled={isAtSeatLimit}
              title={
                isAtSeatLimit
                  ? isAr
                    ? 'وصلت للحد الأقصى للباقة — قم بالترقية من الإعدادات'
                    : 'Seat limit reached — upgrade plan in Settings'
                  : undefined
              }
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#0000FF] px-4 text-xs font-bold text-white shadow-md shadow-[#0000FF]/25 transition hover:bg-[#0000D6] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{isAr ? 'إضافة مستخدم' : 'Add User'}</span>
            </button>
          </div>
        </div>

        {/* ==================== USERS LIST VIEW ==================== */}
        <div className={`overflow-hidden rounded-2xl border ${cardSurface}`}>
          {loadError ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
              <AlertCircle className="h-8 w-8 text-rose-400" />
              <div className="text-sm font-bold">
                {isAr ? 'تعذر تحميل المستخدمين' : 'Could not load users'}
              </div>
              <p className={`max-w-md text-xs ${mutedText}`}>{loadError}</p>
              <button
                type="button"
                onClick={() => void loadUsers()}
                className="mt-1 rounded-xl bg-[#0000FF] px-4 py-2 text-xs font-bold text-white"
              >
                {isAr ? 'إعادة المحاولة' : 'Try Again'}
              </button>
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center gap-2.5 py-16">
              <Loader2 className="h-5 w-5 animate-spin text-[#0000FF]" />
              <span className={`text-xs font-medium ${mutedText}`}>
                {isAr ? 'جاري تحميل مستخدمي الشركة...' : 'Loading company users...'}
              </span>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${subtleSurface}`}
              >
                <Users className={`h-5 w-5 ${mutedText}`} />
              </div>
              <h3 className="mt-4 text-sm font-bold">
                {users.length === 0
                  ? isAr
                    ? 'لا يوجد مستخدمون بعد'
                    : 'No company users yet'
                  : isAr
                  ? 'لا توجد نتائج مطابقة للبحث'
                  : 'No users match your filter'}
              </h3>
              <p className={`mt-1 max-w-md text-xs ${mutedText}`}>
                {users.length === 0
                  ? isAr
                    ? 'أضف أول موظف أو استورد قائمة كاملة من ملف Excel ليصلهم إيميل دعوة مباشر لإنشاء توقيعهم.'
                    : 'Add your first team member or bulk import an Excel file to send them company invite links.'
                  : isAr
                  ? 'جرّب تغيير كلمات البحث أو الفلتر.'
                  : 'Try adjusting your search query or status filter.'}
              </p>
              {users.length === 0 && (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={openAddModal}
                    className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#0000FF] px-4 text-xs font-bold text-white shadow-md shadow-[#0000FF]/25 hover:bg-[#0000D6]"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>{isAr ? 'إضافة أول مستخدم' : 'Add First User'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkOpen(true)}
                    className={`inline-flex h-9 items-center gap-2 rounded-xl border px-4 text-xs font-bold ${
                      isDark
                        ? 'border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08]'
                        : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" />
                    <span>{isAr ? 'استيراد من Excel' : 'Import Excel'}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-start">
                <thead>
                  <tr
                    className={`border-b text-[11px] font-bold uppercase tracking-wider ${borderLine} ${
                      isDark ? 'bg-[#111217] text-[#7D8090]' : 'bg-slate-50 text-slate-500'
                    }`}
                  >
                    <th className="px-5 py-3 text-start">{isAr ? 'المستخدم' : 'User'}</th>
                    <th className="px-4 py-3 text-start">{isAr ? 'الإيميل' : 'Email'}</th>
                    <th className="px-4 py-3 text-start">
                      {isAr ? 'صلاحية القالب' : 'Template Policy'}
                    </th>
                    <th className="px-4 py-3 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                    <th className="px-5 py-3 text-end">{isAr ? 'إجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-white/[0.06]' : 'divide-slate-100'}`}>
                  {filteredUsers.map((member) => {
                    const tplMeta = getTemplateMeta(member.assignedTemplate);
                    const isResending = resendingId === member.id;
                    const isCopied = copiedId === member.id;

                    return (
                      <tr
                        key={member.id}
                        className={`transition ${
                          isDark ? 'hover:bg-white/[0.025]' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        {/* User + Username */}
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                                isDark
                                  ? 'bg-[#0000FF]/20 text-[#7A8BFF] ring-1 ring-[#0000FF]/35'
                                  : 'bg-[#0000FF]/10 text-[#0000FF] ring-1 ring-[#0000FF]/20'
                              }`}
                            >
                              {getInitials(member.fullName)}
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-[13px] font-bold">
                                {member.fullName}
                              </div>
                              <div className={`truncate text-[11px] font-medium ${mutedText}`}>
                                @{member.username}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Email */}
                        <td className="px-4 py-3.5">
                          <span className="text-xs font-medium">{member.email}</span>
                        </td>

                        {/* Template Policy */}
                        <td className="px-4 py-3.5">
                          {member.allowTemplateSelection ? (
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                                isDark
                                  ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              <Unlock className="h-3 w-3" />
                              {isAr ? 'يمكنه اختيار القالب' : 'Can choose template'}
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                                isDark
                                  ? 'border-amber-500/25 bg-amber-500/10 text-amber-300'
                                  : 'border-amber-200 bg-amber-50 text-amber-800'
                              }`}
                            >
                              <Lock className="h-3 w-3" />
                              <span>
                                {isAr ? tplMeta.nameAr : tplMeta.nameEn}
                              </span>
                            </span>
                          )}
                        </td>

                        {/* Invite Status */}
                        <td className="px-4 py-3.5">
                          {member.inviteStatus === 'active' ? (
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                                isDark
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-emerald-100 text-emerald-700'
                              }`}
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                              {isAr ? 'نشط' : 'Active'}
                            </span>
                          ) : member.inviteStatus === 'invited' ? (
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                                isDark
                                  ? 'bg-[#0000FF]/20 text-[#8899FF]'
                                  : 'bg-[#0000FF]/10 text-[#0000FF]'
                              }`}
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-[#0000FF]" />
                              {isAr ? 'تم إرسال الدعوة' : 'Invited'}
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                                isDark
                                  ? 'bg-white/[0.08] text-zinc-300'
                                  : 'bg-slate-200/80 text-slate-600'
                              }`}
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
                              {isAr ? 'في الانتظار' : 'Pending'}
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleResendInvite(member)}
                              disabled={isResending}
                              title={isAr ? 'إرسال / إعادة إرسال إيميل الدعوة' : 'Send / Resend invite email'}
                              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition disabled:opacity-50 ${
                                isDark
                                  ? 'border-white/[0.08] bg-white/[0.03] text-zinc-200 hover:border-[#0000FF]/50 hover:bg-[#0000FF]/15 hover:text-white'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-[#0000FF]/40 hover:bg-[#0000FF]/5 hover:text-[#0000FF]'
                              }`}
                            >
                              {isResending ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Send className="h-3.5 w-3.5" />
                              )}
                              <span className="hidden xl:inline">
                                {isAr ? 'دعوة' : 'Invite'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleCopyInviteLink(member)}
                              title={isAr ? 'نسخ رابط تسجيل الدخول' : 'Copy invite login link'}
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                                isCopied
                                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                                  : isDark
                                  ? 'border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.08]'
                                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              {isCopied ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Link2 className="h-3.5 w-3.5" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditModal(member)}
                              title={isAr ? 'تعديل المستخدم' : 'Edit user'}
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                                isDark
                                  ? 'border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.08] hover:text-white'
                                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                              }`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setDeletingTarget(member)}
                              title={isAr ? 'حذف المستخدم' : 'Delete user'}
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                                isDark
                                  ? 'border-white/[0.08] bg-white/[0.03] text-rose-400 hover:border-rose-500/40 hover:bg-rose-500/15'
                                  : 'border-slate-200 bg-white text-rose-500 hover:border-rose-200 hover:bg-rose-50'
                              }`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ==================== ADD / EDIT USER MODAL ==================== */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => !savingUser && setEditorOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border p-6 shadow-2xl ${
              isDark
                ? 'border-white/10 bg-[#14151B] text-white'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold tracking-tight">
                  {editingUser
                    ? isAr
                      ? 'تعديل بيانات المستخدم'
                      : 'Edit Company User'
                    : isAr
                    ? 'إضافة مستخدم جديد'
                    : 'Add Company User'}
                </h2>
                <p className={`mt-0.5 text-xs ${mutedText}`}>
                  {editingUser
                    ? isAr
                      ? 'عدّل بيانات المستخدم أو صلاحية اختيار القالب.'
                      : 'Update member details or template selection permission.'
                    : isAr
                    ? `سيصل للمستخدم إيميل دعوة باسم ${effectiveCompany} لإنشاء توقيعه.`
                    : `An invite link from ${effectiveCompany} lets them sign in and create their signature.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !savingUser && setEditorOpen(false)}
                className={`flex h-8 w-8 items-center justify-center rounded-xl border transition ${
                  isDark
                    ? 'border-white/10 bg-white/5 text-zinc-400 hover:text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-900'
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitUser} className="mt-5 space-y-4">
              {formError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-400">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Full Name */}
              <div>
                <label className="mb-1.5 block text-xs font-bold">
                  {isAr ? 'الاسم الكامل' : 'Full Name'}
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => handleFullNameChange(e.target.value)}
                  placeholder={isAr ? 'مثال: أحمد حسن' : 'e.g. Ahmed Hassan'}
                  className={`h-10 w-full rounded-xl border px-3.5 text-xs font-medium outline-none transition ${inputSurface}`}
                  required
                />
              </div>

              {/* Email + Username */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold">
                    {isAr ? 'البريد الإلكتروني' : 'Email Address'}
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => handleEmailChange(e.target.value)}
                    placeholder="name@company.com"
                    className={`h-10 w-full rounded-xl border px-3.5 text-xs font-medium outline-none transition ${inputSurface}`}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold">
                    {isAr ? 'اسم المستخدم (Username)' : 'Username'}
                  </label>
                  <div className="relative">
                    <span
                      className={`pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-xs font-bold ${mutedText}`}
                    >
                      @
                    </span>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => {
                        setUsernameTouched(true);
                        setUsername(e.target.value.replace(/^@+/, ''));
                      }}
                      placeholder="ahmed.hassan"
                      className={`h-10 w-full rounded-xl border pe-3.5 ps-7 text-xs font-medium outline-none transition ${inputSurface}`}
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Template Permission Toggle */}
              <div className={`rounded-2xl border p-4 ${subtleSurface}`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-bold">
                      {allowTemplateSelection ? (
                        <Unlock className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 text-amber-500" />
                      )}
                      <span>
                        {isAr
                          ? 'السماح للمستخدم باختيار القالب بنفسه'
                          : 'Allow user to choose template'}
                      </span>
                    </div>
                    <p className={`mt-1 text-[11px] leading-relaxed ${mutedText}`}>
                      {allowTemplateSelection
                        ? isAr
                          ? 'مفتوح: يقدر الموظف يختار أي قالب من قوالب التوقيع.'
                          : 'Enabled: user can freely pick any template in their Layout view.'
                        : isAr
                        ? 'مغلق: سيتم تثبيت القالب الافتراضي للشركة اللي تختاره بالأسفل.'
                        : 'Locked: user will be locked to the Company Default Template below.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={allowTemplateSelection}
                    onClick={() => setAllowTemplateSelection((v) => !v)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      allowTemplateSelection
                        ? 'bg-[#0000FF]'
                        : isDark
                        ? 'bg-white/15'
                        : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
                        allowTemplateSelection
                          ? isAr
                            ? '-translate-x-5.5'
                            : 'translate-x-5.5'
                          : isAr
                          ? '-translate-x-1'
                          : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {/* Company Default Template Selector (shown when toggle is OFF) */}
                {!allowTemplateSelection && (
                  <div className={`mt-4 border-t pt-3.5 ${borderLine}`}>
                    <div className="mb-2.5 text-[11px] font-bold">
                      {isAr ? 'اختر القالب الافتراضي للشركة:' : 'Select Company Default Template:'}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {TEMPLATE_CATALOG.map((tpl) => {
                        const isSelected = assignedTemplate === tpl.id;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => setAssignedTemplate(tpl.id)}
                            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-start transition ${
                              isSelected
                                ? 'border-[#0000FF] bg-[#0000FF]/12 text-current ring-1 ring-[#0000FF]/40'
                                : isDark
                                ? 'border-white/[0.07] bg-[#15161B] hover:border-white/20'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: tpl.accent }}
                              />
                              <span className="truncate text-[11px] font-bold">
                                {isAr ? tpl.nameAr : tpl.nameEn}
                              </span>
                            </div>
                            {isSelected && (
                              <Check className="h-3.5 w-3.5 shrink-0 text-[#0000FF]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* First-time email invite toggle (Add mode only) */}
              {!editingUser && (
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 ${subtleSurface}`}
                >
                  <input
                    type="checkbox"
                    checked={sendInviteOnAdd}
                    onChange={(e) => setSendInviteOnAdd(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-[#0000FF]"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Mail className="h-3.5 w-3.5 text-[#0000FF]" />
                      <span>
                        {isAr
                          ? 'إرسال إيميل دعوة تلقائي عند الإضافة'
                          : 'Send invitation email immediately'}
                      </span>
                    </div>
                    <p className={`mt-0.5 text-[11px] ${mutedText}`}>
                      {isAr
                        ? `سيتلقى رابط دخول مباشر من ${effectiveCompany} لإنشاء توقيعه.`
                        : `Sends a login link from ${effectiveCompany} straight to their inbox.`}
                    </p>
                  </div>
                </label>
              )}

              {/* Footer buttons */}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  disabled={savingUser}
                  className={`h-10 rounded-xl border px-4 text-xs font-bold transition ${
                    isDark
                      ? 'border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0000FF] px-5 text-xs font-bold text-white shadow-md shadow-[#0000FF]/25 transition hover:bg-[#0000D6] disabled:opacity-60"
                >
                  {savingUser ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : editingUser ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <UserPlus className="h-4 w-4" />
                  )}
                  <span>
                    {editingUser
                      ? isAr
                        ? 'حفظ التعديلات'
                        : 'Save Changes'
                      : sendInviteOnAdd
                      ? isAr
                        ? 'إضافة وإرسال الدعوة'
                        : 'Add & Send Invite'
                      : isAr
                      ? 'إضافة المستخدم'
                      : 'Add User'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== BULK EXCEL IMPORT MODAL ==================== */}
      {bulkOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => !bulkImporting && setBulkOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border p-6 shadow-2xl ${
              isDark
                ? 'border-white/10 bg-[#14151B] text-white'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold tracking-tight">
                  {isAr ? 'استيراد مستخدمين من ملف Excel' : 'Bulk Import Users from Excel'}
                </h2>
                <p className={`mt-0.5 text-xs ${mutedText}`}>
                  {isAr
                    ? 'ارفع ملف .xlsx أو .xls أو .csv يحتوي على الاسم والإيميل واليوزرنيم وسيتم حفظهم جميعًا في قاعدة البيانات.'
                    : 'Upload an .xlsx, .xls, or .csv sheet to add multiple company users at once.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !bulkImporting && setBulkOpen(false)}
                className={`flex h-8 w-8 items-center justify-center rounded-xl border transition ${
                  isDark
                    ? 'border-white/10 bg-white/5 text-zinc-400 hover:text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-900'
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {/* Download Template Strip */}
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 ${subtleSurface}`}
              >
                <div className="flex items-center gap-2.5">
                  <FileSpreadsheet className="h-5 w-5 text-emerald-500" />
                  <div>
                    <div className="text-xs font-bold">
                      {isAr ? 'تحميل ملف إكسيل نموذجي جاهز' : 'Need a starter spreadsheet?'}
                    </div>
                    <div className={`text-[11px] ${mutedText}`}>
                      {isAr
                        ? 'الأعمدة: Full Name, Email, Username, Allow Template Selection, Assigned Template'
                        : 'Columns: Full Name, Email, Username, Allow Template Selection, Assigned Template'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadSampleExcel}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-[11px] font-bold transition ${
                    isDark
                      ? 'border-white/10 bg-white/[0.06] text-white hover:bg-white/10'
                      : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{isAr ? 'تحميل النموذج (.xlsx)' : 'Download Template'}</span>
                </button>
              </div>

              {/* Default Fallback Policy for Imported Rows */}
              <div className={`rounded-2xl border p-4 ${subtleSurface}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold">
                      {isAr
                        ? 'السياسة الافتراضية للصفوف التي لا تحدد قالبًا'
                        : 'Default template policy for imported rows'}
                    </div>
                    <p className={`mt-0.5 text-[11px] ${mutedText}`}>
                      {bulkDefaultAllowTemplate
                        ? isAr
                          ? 'سيُسمح للمستخدمين باختيار القالب بأنفسهم ما لم يُحدد غير ذلك بالملف.'
                          : 'Users can pick their own template unless overridden in Excel.'
                        : isAr
                        ? 'سيتم تثبيت القالب المختار أدناه كقالب افتراضي للشركة.'
                        : 'Locks imported users to the selected Company Default Template.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={bulkDefaultAllowTemplate}
                    onClick={() => setBulkDefaultAllowTemplate((v) => !v)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      bulkDefaultAllowTemplate
                        ? 'bg-[#0000FF]'
                        : isDark
                        ? 'bg-white/15'
                        : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
                        bulkDefaultAllowTemplate
                          ? isAr
                            ? '-translate-x-5.5'
                            : 'translate-x-5.5'
                          : isAr
                          ? '-translate-x-1'
                          : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {!bulkDefaultAllowTemplate && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className={`text-[11px] font-semibold ${mutedText}`}>
                      {isAr ? 'قالب الشركة الافتراضي:' : 'Company Default Template:'}
                    </span>
                    <select
                      value={bulkDefaultTemplate}
                      onChange={(e) => setBulkDefaultTemplate(e.target.value as TemplateId)}
                      className={`h-8 rounded-lg border px-2.5 text-xs font-semibold outline-none ${inputSurface}`}
                    >
                      {TEMPLATE_CATALOG.map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {isAr ? tpl.nameAr : tpl.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void parseExcelFile(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition ${
                  isDraggingFile
                    ? 'border-[#0000FF] bg-[#0000FF]/10'
                    : isDark
                    ? 'border-white/15 bg-[#0F1014] hover:border-[#0000FF]/60'
                    : 'border-slate-300 bg-slate-50/70 hover:border-[#0000FF]/60'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void parseExcelFile(file);
                    e.target.value = '';
                  }}
                />
                <Upload className="h-6 w-6 text-[#0000FF]" />
                <div className="mt-2.5 text-xs font-bold">
                  {bulkFileName
                    ? bulkFileName
                    : isAr
                    ? 'اسحب ملف Excel هنا أو اضغط لاختيار ملف'
                    : 'Drop your Excel file here, or click to browse'}
                </div>
                <p className={`mt-1 text-[11px] ${mutedText}`}>
                  .xlsx, .xls, .csv
                </p>
              </div>

              {bulkError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-400">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{bulkError}</span>
                </div>
              )}

              {bulkResultNote && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-3 text-xs font-medium text-amber-300">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>{bulkResultNote}</span>
                </div>
              )}

              {/* Preview Table */}
              {bulkRows.length > 0 && (
                <div className={`overflow-hidden rounded-2xl border ${borderLine}`}>
                  <div
                    className={`flex items-center justify-between border-b px-4 py-2.5 text-xs font-bold ${borderLine} ${
                      isDark ? 'bg-[#111217]' : 'bg-slate-50'
                    }`}
                  >
                    <span>
                      {isAr
                        ? `معاينة (${validBulkRows.length} صالح من ${bulkRows.length})`
                        : `Preview (${validBulkRows.length} valid of ${bulkRows.length})`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setBulkRows([]);
                        setBulkFileName(null);
                      }}
                      className={`text-[11px] font-semibold hover:underline ${mutedText}`}
                    >
                      {isAr ? 'مسح الملف' : 'Clear'}
                    </button>
                  </div>
                  <div className="max-h-52 overflow-auto">
                    <table className="w-full text-start text-[11px]">
                      <thead>
                        <tr className={`border-b ${borderLine} ${mutedText}`}>
                          <th className="px-3 py-2 text-start">{isAr ? 'الاسم' : 'Name'}</th>
                          <th className="px-3 py-2 text-start">{isAr ? 'الإيميل' : 'Email'}</th>
                          <th className="px-3 py-2 text-start">{isAr ? 'اليوزرنيم' : 'Username'}</th>
                          <th className="px-3 py-2 text-start">{isAr ? 'القالب' : 'Template'}</th>
                          <th className="px-3 py-2 text-end">{isAr ? 'الحالة' : 'Check'}</th>
                        </tr>
                      </thead>
                      <tbody
                        className={`divide-y ${isDark ? 'divide-white/[0.06]' : 'divide-slate-100'}`}
                      >
                        {bulkRows.map((row) => (
                          <tr key={`${row.rowIndex}-${row.email}`}>
                            <td className="px-3 py-2 font-semibold">{row.fullName || '—'}</td>
                            <td className="px-3 py-2">{row.email || '—'}</td>
                            <td className={`px-3 py-2 ${mutedText}`}>@{row.username}</td>
                            <td className="px-3 py-2">
                              {row.allowTemplateSelection
                                ? isAr
                                  ? 'حر الاختيار'
                                  : 'User Choice'
                                : isAr
                                ? getTemplateMeta(row.assignedTemplate).nameAr
                                : getTemplateMeta(row.assignedTemplate).nameEn}
                            </td>
                            <td className="px-3 py-2 text-end">
                              {row.valid ? (
                                <span className="font-bold text-emerald-500">
                                  {isAr ? 'صالح' : 'Valid'}
                                </span>
                              ) : (
                                <span className="font-bold text-rose-400">{row.error}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Send invites toggle */}
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 ${subtleSurface}`}
              >
                <input
                  type="checkbox"
                  checked={bulkSendInvites}
                  onChange={(e) => setBulkSendInvites(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#0000FF]"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold">
                    {isAr
                      ? 'إرسال إيميلات الدعوة تلقائيًا لكل المستخدمين المستوردين'
                      : 'Send invitation emails to all imported users'}
                  </div>
                  <p className={`mt-0.5 text-[11px] ${mutedText}`}>
                    {isAr
                      ? 'ملاحظة: السيرفر الافتراضي لـ Supabase له حد إرسال صغير؛ لإرسال أعداد كبيرة يُفضّل ربط Custom SMTP.'
                      : 'Note: Supabase default SMTP has a low hourly limit; connect Custom SMTP for large batches.'}
                  </p>
                </div>
              </label>

              {/* Footer */}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  disabled={bulkImporting}
                  className={`h-10 rounded-xl border px-4 text-xs font-bold ${
                    isDark
                      ? 'border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {isAr ? 'إغلاق' : 'Close'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleRunBulkImport()}
                  disabled={bulkImporting || validBulkRows.length === 0 || bulkExceedsSeats}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0000FF] px-5 text-xs font-bold text-white shadow-md shadow-[#0000FF]/25 transition hover:bg-[#0000D6] disabled:opacity-50"
                >
                  {bulkImporting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  <span>
                    {isAr
                      ? `استيراد ${validBulkRows.length} مستخدم`
                      : `Import ${validBulkRows.length} Users`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== DELETE CONFIRMATION MODAL ==================== */}
      {deletingTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => !isDeleting && setDeletingTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-3xl border p-6 shadow-2xl ${
              isDark
                ? 'border-white/10 bg-[#14151B] text-white'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
              <Trash2 className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-extrabold">
              {isAr ? 'حذف المستخدم؟' : 'Delete this user?'}
            </h3>
            <p className={`mt-1.5 text-xs leading-relaxed ${mutedText}`}>
              {isAr
                ? `سيتم حذف ${deletingTarget.fullName} (${deletingTarget.email}) نهائيًا من قائمة الشركة في قاعدة البيانات.`
                : `This will permanently remove ${deletingTarget.fullName} (${deletingTarget.email}) from your company database.`}
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingTarget(null)}
                disabled={isDeleting}
                className={`h-9 rounded-xl border px-4 text-xs font-bold ${
                  isDark
                    ? 'border-white/10 bg-white/[0.04] text-zinc-300'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeleting}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-60"
              >
                {isDeleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                <span>{isAr ? 'تأكيد الحذف' : 'Delete User'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== INVITE LINK FALLBACK MODAL ==================== */}
      {fallbackInviteMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setFallbackInviteMember(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-3xl border p-6 shadow-2xl ${
              isDark
                ? 'border-white/10 bg-[#14151B] text-white'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0000FF]/15 text-[#0000FF]">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold">
                    {isAr ? 'رابط الدعوة المباشر جاهز' : 'Direct Invite Link Ready'}
                  </h3>
                  <p className={`text-[11px] ${mutedText}`}>
                    {fallbackInviteMember.member.fullName} · {fallbackInviteMember.member.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFallbackInviteMember(null)}
                className={`rounded-lg p-1 ${mutedText}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-300">
              {fallbackInviteMember.reason}
            </p>

            <div className={`mt-3 rounded-xl border p-2.5 text-[11px] break-all ${subtleSurface}`}>
              {buildInviteLoginUrl(fallbackInviteMember.member.inviteToken)}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
              <a
                href={buildMailtoInviteHref(fallbackInviteMember.member)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold ${
                  isDark
                    ? 'border-white/10 bg-white/[0.05] text-white hover:bg-white/10'
                    : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{isAr ? 'إرسال من تطبيق البريد' : 'Open Mail App'}</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  void handleCopyInviteLink(fallbackInviteMember.member);
                  setFallbackInviteMember(null);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0000FF] px-4 text-xs font-bold text-white hover:bg-[#0000D6]"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>{isAr ? 'نسخ رابط الدعوة' : 'Copy Invite Link'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
