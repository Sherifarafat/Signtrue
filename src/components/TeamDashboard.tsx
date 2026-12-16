import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutGrid,
  FileSpreadsheet,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  ChevronsUpDown,
  Sun,
  Moon,
  LogOut,
  RotateCcw,
  Check,
  Copy,
  Code2,
  Download,
  X,
  CheckCircle2,
  Loader2,
  Film,
  AlertTriangle,
  Save,
  Settings,
  Users,
  Lock,
  Building2,
  User,
} from 'lucide-react';
import type {
  AuthUser,
  Language,
  MemberTemplatePolicy,
  SignatureConfig,
  TemplateId,
  ThemeMode,
} from '../types/signature';
import { CURATED_AVATARS, TEMPLATE_CATALOG } from '../data/presets';
import { DeviceEmailPreview } from './DeviceEmailPreview';
import { InfoDataPanel } from './InfoDataPanel';
import { SettingsPanel } from './SettingsPanel';
import { TeamUsersPanel } from './TeamUsersPanel';
import {
  copyRichSignatureToClipboard,
  generateEmailSignatureHtml,
  triggerFileDownload,
} from '../utils/htmlGenerator';
import {
  buildEmailReadyAnimatedSignature,
  type HostedEmailSignatureResult,
} from '../utils/supabaseStorage';
import {
  isSupabaseDbConfigured,
  saveSignatureToDatabase,
} from '../utils/supabaseDb';

interface TeamDashboardProps {
  lang: Language;
  setLang: (l: Language) => void;
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  user: AuthUser | null;
  signatures: SignatureConfig[];
  activeConfig: SignatureConfig;
  setActiveConfig: React.Dispatch<React.SetStateAction<SignatureConfig>>;
  onSaveSignature: (sig: SignatureConfig) => void;
  onCreateNew: () => void;
  onDuplicateSignature: (sig: SignatureConfig) => void;
  onDeleteSignature: (id: string) => void;
  onToggleStatus: (id: string) => void;
  onBackToLanding: () => void;
  onSignOut: () => void;
  onUpdateUser: (updated: AuthUser) => void;
  onDeleteAccount: () => Promise<void> | void;
  memberPolicy?: MemberTemplatePolicy | null;
}

type DashSection = 'layout' | 'info-data' | 'users' | 'settings';

const REAL_USER_AVATAR =
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&h=200&q=85';

function TemplateWireframe({
  id,
  accent,
  isDark,
}: {
  id: TemplateId;
  accent: string;
  isDark: boolean;
}) {
  const bar = isDark ? 'bg-white/20' : 'bg-slate-300';
  const barSoft = isDark ? 'bg-white/10' : 'bg-slate-200';
  const boxBg = isDark ? 'bg-[#121318]' : 'bg-slate-50';

  if (id === 'showcase') {
    return (
      <div className={`flex h-16 items-stretch gap-2 rounded-lg p-2 ${boxBg}`}>
        <div
          className={`flex w-4 flex-col items-center justify-center gap-1 rounded border ${
            isDark ? 'border-white/10 bg-white/[0.04]' : 'border-slate-200 bg-white'
          }`}
        >
          <span className={`h-1 w-1 rounded-full ${bar}`} />
          <span className={`h-1 w-1 rounded-full ${bar}`} />
          <span className={`h-1 w-1 rounded-full ${bar}`} />
        </div>
        <div className="flex flex-1 flex-col justify-center gap-1">
          <span className={`h-6 w-6 rounded ${bar}`} />
          <div className={`h-1.5 w-3/4 rounded-full ${bar}`} />
          <div className={`h-1 w-1/2 rounded-full ${barSoft}`} />
        </div>
        <div
          className="w-12 rounded-lg"
          style={{ background: `linear-gradient(135deg, ${accent}, #0F172A)` }}
        />
      </div>
    );
  }

  if (id === 'fintech-pill') {
    return (
      <div className={`flex h-16 items-center gap-2.5 rounded-lg px-2.5 py-2 ${boxBg}`}>
        <span
          className="h-12 w-9 shrink-0 rounded-full"
          style={{ backgroundColor: `${accent}33` }}
        />
        <div className="flex flex-1 flex-col justify-between gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-1 flex-col gap-1">
              <div className="h-2.5 w-3/5 rounded-full" style={{ backgroundColor: accent }} />
              <div
                className={`h-3 w-2/5 ${isDark ? 'bg-white/85' : 'bg-slate-900'}`}
                style={{ borderRadius: '2px 999px 999px 6px' }}
              />
            </div>
            <div
              className="h-2 w-10 rounded-full opacity-45"
              style={{ backgroundColor: accent }}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#8CE09B]" />
              <span className={`h-1 w-7 rounded-full ${barSoft}`} />
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#8CE09B]" />
              <span className={`h-1 w-6 rounded-full ${barSoft}`} />
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#8CE09B]" />
              <span className={`h-1 w-6 rounded-full ${barSoft}`} />
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (id === 'editorial-mono') {
    return (
      <div className={`grid h-16 grid-cols-[1fr_0.7fr_1.2fr] items-center gap-2 rounded-lg px-2.5 pt-2 ${boxBg}`}>
        <div className="flex flex-col justify-center gap-1 pb-2">
          <div className={`h-1 w-1/2 rounded-full ${barSoft}`} />
          <div className={`h-2 w-4/5 rounded-full ${bar}`} />
          <div className="flex items-center gap-1">
            <span className={`h-[1px] w-2.5 ${barSoft}`} />
            <div className={`h-1 w-3/5 rounded-full ${barSoft}`} />
          </div>
        </div>
        <div className="flex h-full items-end justify-center">
          <span className={`h-12 w-10 rounded-t-md ${bar}`} />
        </div>
        <div className="flex h-full flex-col justify-between pb-2">
          <div className="flex items-center gap-1">
            <span className={`h-2.5 w-2.5 rounded-full ${bar}`} />
            <span className={`h-2.5 w-2.5 rounded-full ${bar}`} />
            <span className={`h-2.5 flex-1 rounded-full border ${isDark ? 'border-white/20' : 'border-slate-300'}`} />
          </div>
          <div className={`h-1 w-full rounded-full ${barSoft}`} />
          <div className="flex items-center justify-between">
            <div className={`h-2 w-6 rounded-[1px] ${barSoft}`} />
            <div className={`h-1.5 w-6 rounded-full ${bar}`} />
          </div>
        </div>
      </div>
    );
  }

  if (id === 'minimal-verified') {
    return (
      <div className={`flex h-16 items-center gap-2.5 rounded-lg p-2 ${boxBg}`}>
        <span className={`h-11 w-11 shrink-0 rounded-lg ${bar}`} />
        <div className="flex flex-1 flex-col justify-center gap-1">
          <div className="flex items-center gap-1">
            <div className={`h-2 w-1/2 rounded-full ${bar}`} />
            <span className="h-2.5 w-2.5 rounded-full bg-[#0000FF]" />
          </div>
          <div className="h-0.5 w-4 rounded-full" style={{ backgroundColor: accent }} />
          <div className={`h-1.5 w-3/4 rounded-full ${barSoft}`} />
          <div className="flex items-center gap-1 pt-0.5">
            <span className={`h-2 w-2 rounded-full ${barSoft}`} />
            <span className={`h-2 w-2 rounded-full ${barSoft}`} />
            <span className={`h-2 w-2 rounded-full ${barSoft}`} />
            <span className={`h-2 w-2 rounded-full ${barSoft}`} />
            <span className={`h-2 w-2 rounded-full ${barSoft}`} />
          </div>
        </div>
        <span
          className="h-6 w-6 shrink-0 self-start rounded-full border-2"
          style={{ borderColor: accent }}
        />
      </div>
    );
  }

  if (id === 'split-brand') {
    return (
      <div className={`grid h-16 grid-cols-[34%_1fr] gap-2 rounded-lg p-2 ${boxBg}`}>
        <div
          className="flex flex-col items-center justify-center rounded-md"
          style={{ backgroundColor: `${accent}22` }}
        >
          <span className="h-5 w-5 rounded-full" style={{ backgroundColor: accent }} />
        </div>
        <div className="flex flex-col justify-center gap-1.5">
          <div className={`h-2 w-3/4 rounded-full ${bar}`} />
          <div className="h-1.5 w-1/2 rounded-full" style={{ backgroundColor: accent }} />
          <div className={`h-1.5 w-5/6 rounded-full ${barSoft}`} />
        </div>
      </div>
    );
  }

  if (id === 'founder-script') {
    return (
      <div className={`flex h-16 flex-col justify-center gap-1.5 rounded-lg p-2.5 ${boxBg}`}>
        <div className="h-2 w-1/3 rounded-full opacity-80" style={{ backgroundColor: accent }} />
        <div className="flex items-center gap-2">
          <span className="h-6 w-6 shrink-0 rounded-full" style={{ backgroundColor: `${accent}44` }} />
          <div className="flex-1 space-y-1">
            <div className={`h-2 w-2/3 rounded-full ${bar}`} />
            <div className={`h-1.5 w-1/2 rounded-full ${barSoft}`} />
          </div>
        </div>
      </div>
    );
  }

  if (id === 'creative-card') {
    return (
      <div
        className={`flex h-16 items-center gap-2.5 rounded-lg border p-2.5 ${
          isDark ? 'border-white/10 bg-white/[0.04]' : 'border-slate-200 bg-slate-100/80'
        }`}
      >
        <span className="h-8 w-8 shrink-0 rounded-lg" style={{ backgroundColor: accent }} />
        <div className="flex-1 space-y-1.5">
          <div className="flex items-center justify-between">
            <div className={`h-2 w-1/2 rounded-full ${bar}`} />
            <span className="h-2.5 w-7 rounded-sm" style={{ backgroundColor: `${accent}55` }} />
          </div>
          <div className={`h-1.5 w-3/4 rounded-full ${barSoft}`} />
          <div className="h-2 w-10 rounded-md" style={{ backgroundColor: accent }} />
        </div>
      </div>
    );
  }

  if (id === 'minimal-editorial') {
    return (
      <div className={`flex h-16 flex-col justify-center gap-1.5 rounded-lg p-2.5 ${boxBg}`}>
        <div className={`h-2.5 w-1/2 rounded-full ${bar}`} />
        <div className="h-0.5 w-8 rounded-full" style={{ backgroundColor: accent }} />
        <div className={`h-1.5 w-3/4 rounded-full ${barSoft}`} />
      </div>
    );
  }

  if (id === 'agency-compact') {
    return (
      <div className={`flex h-16 items-center justify-center rounded-lg p-2 ${boxBg}`}>
        <div
          className={`flex w-full items-center gap-2 rounded-full border px-2.5 py-2 ${
            isDark ? 'border-white/10 bg-white/[0.03]' : 'border-slate-200 bg-white'
          }`}
        >
          <span className="h-6 w-6 shrink-0 rounded-full" style={{ backgroundColor: accent }} />
          <div className="flex-1 space-y-1">
            <div className={`h-1.5 w-2/3 rounded-full ${bar}`} />
            <div className={`h-1.5 w-1/2 rounded-full ${barSoft}`} />
          </div>
        </div>
      </div>
    );
  }

  // Executive default
  return (
    <div className={`flex h-16 items-center gap-2.5 rounded-lg p-2.5 ${boxBg}`}>
      <span className="h-8 w-8 shrink-0 rounded-full" style={{ backgroundColor: `${accent}40` }} />
      <div className="h-9 w-0.5 shrink-0 rounded-full" style={{ backgroundColor: accent }} />
      <div className="flex-1 space-y-1.5">
        <div className={`h-2 w-2/3 rounded-full ${bar}`} />
        <div className="h-1.5 w-1/2 rounded-full opacity-80" style={{ backgroundColor: accent }} />
        <div className={`h-1.5 w-4/5 rounded-full ${barSoft}`} />
      </div>
    </div>
  );
}

export const TeamDashboard: React.FC<TeamDashboardProps> = ({
  lang,
  theme,
  setTheme,
  user,
  activeConfig,
  setActiveConfig,
  onSaveSignature,
  onBackToLanding,
  onSignOut,
  onUpdateUser,
  onDeleteAccount,
  memberPolicy = null,
}) => {
  const isDark = theme === 'dark';
  const isAr = lang === 'ar';
  const isInvitedEmployee = Boolean(memberPolicy?.isInvitedEmployee);
  const isTemplateLocked = Boolean(
    isInvitedEmployee && memberPolicy && !memberPolicy.allowTemplateSelection
  );
  const isCompanyAccount = user?.accountType === 'company';
  const canManageUsers = isCompanyAccount && !isInvitedEmployee;
  const companySeatLimit =
    user?.userSeatLimit ?? user?.subscription?.userSeatLimit ?? (isCompanyAccount ? 25 : 0);
  const companyPlanName = user?.subscription?.planName || 'Company Business';

  const [section, setSection] = useState<DashSection>('layout');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [avatarSrc, setAvatarSrc] = useState(user?.avatarUrl || REAL_USER_AVATAR);

  useEffect(() => {
    setAvatarSrc(user?.avatarUrl || REAL_USER_AVATAR);
  }, [user?.avatarUrl, user?.email]);

  // Layout Preview replay key (auto-replays every 5s of stillness to match the looping email GIF)
  const [replayKey, setReplayKey] = useState(0);

  // Save & Copy-to-Mail states
  const [savedOk, setSavedOk] = useState(false);
  const [isSavingDb, setIsSavingDb] = useState(false);
  const [saveDbError, setSaveDbError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [copiedMailOk, setCopiedMailOk] = useState(false);
  const [copiedRawHtml, setCopiedRawHtml] = useState(false);
  const [mailModalOpen, setMailModalOpen] = useState(false);
  const [mailGuideTab, setMailGuideTab] = useState<'gmail' | 'apple' | 'outlook'>('gmail');
  const [toast, setToast] = useState<string | null>(null);
  const [isExportingMail, setIsExportingMail] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<HostedEmailSignatureResult | null>(null);
  const [clipboardAutoCopied, setClipboardAutoCopied] = useState(false);

  const activeConfigRef = useRef(activeConfig);
  activeConfigRef.current = activeConfig;
  const exportRunRef = useRef(0);

  useEffect(() => {
    if ((section !== 'layout' && section !== 'info-data') || mailModalOpen) return;
    const timer = window.setInterval(() => {
      setReplayKey((k) => k + 1);
    }, 6200);
    return () => window.clearInterval(timer);
  }, [section, mailModalOpen]);

  // Invalidate any stale exported GIF/HTML whenever the user edits signature fields
  useEffect(() => {
    if (!mailModalOpen) {
      setExportResult((prev) => {
        if (prev?.gifPreviewUrl) URL.revokeObjectURL(prev.gifPreviewUrl);
        return null;
      });
      setClipboardAutoCopied(false);
    }
  }, [activeConfig, mailModalOpen]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const handleSave = async () => {
    setIsSavingDb(true);
    setSaveDbError(null);
    const ownerEmail = user?.email || activeConfig.email || 'guest@customesignature.app';

    try {
      if (isSupabaseDbConfigured()) {
        const { savedConfig } = await saveSignatureToDatabase(activeConfig, ownerEmail);
        setActiveConfig(savedConfig);
        onSaveSignature(savedConfig);
        const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setLastSavedAt(nowLabel);
        setSavedOk(true);
        showToast(
          isAr
            ? 'تم حفظ كل البيانات والصور في قاعدة البيانات (Supabase)!'
            : 'All Info & Data saved to Supabase Database!'
        );
        setTimeout(() => setSavedOk(false), 2600);
      } else {
        onSaveSignature({
          ...activeConfig,
          status: 'active',
          updatedAt: isAr ? 'الآن' : 'Just now',
        });
        setSavedOk(true);
        showToast(isAr ? 'تم الحفظ محلياً!' : 'Saved locally!');
        setTimeout(() => setSavedOk(false), 2200);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save to database';
      setSaveDbError(msg);
      showToast(msg);
    } finally {
      setIsSavingDb(false);
    }
  };

  const handleCopyForMail = async () => {
    const runId = ++exportRunRef.current;
    const latestSnapshot = activeConfigRef.current;

    setMailModalOpen(true);
    setIsExportingMail(true);
    setExportError(null);
    setClipboardAutoCopied(false);
    setExportResult((prev) => {
      if (prev?.gifPreviewUrl) URL.revokeObjectURL(prev.gifPreviewUrl);
      return null;
    });

    try {
      // 1. Auto-save latest edits (including uploaded avatar/logo/custom icons) so DB & Mail stay 100% synced
      let configToExport = latestSnapshot;
      const ownerEmail = user?.email || latestSnapshot.email || 'guest@customesignature.app';
      if (isSupabaseDbConfigured()) {
        try {
          const { savedConfig } = await saveSignatureToDatabase(latestSnapshot, ownerEmail);
          if (runId !== exportRunRef.current) return;
          configToExport = savedConfig;
          setActiveConfig(savedConfig);
          onSaveSignature(savedConfig);
          const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          setLastSavedAt(nowLabel);
        } catch {
          // Continue exporting locally even if DB save is unavailable
        }
      } else {
        onSaveSignature({
          ...latestSnapshot,
          status: 'active',
          updatedAt: isAr ? 'الآن' : 'Just now',
        });
      }

      // 2. Render fresh Animated GIF + upload all icons & build complete email HTML from the latest edits
      const result = await buildEmailReadyAnimatedSignature(configToExport);
      if (runId !== exportRunRef.current) {
        if (result.gifPreviewUrl) URL.revokeObjectURL(result.gifPreviewUrl);
        return;
      }

      setExportResult(result);

      // 3. Attempt auto-copy AND verify the real boolean result (browsers may expire user gesture after async uploads)
      const copiedOk = await copyRichSignatureToClipboard(result.html);
      setClipboardAutoCopied(copiedOk);
      if (copiedOk) {
        setCopiedMailOk(true);
        setTimeout(() => setCopiedMailOk(false), 2600);
      }
    } catch (err) {
      if (runId !== exportRunRef.current) return;
      const message = err instanceof Error ? err.message : 'Export failed';
      setExportError(message);
      const fallbackHtml = generateEmailSignatureHtml(latestSnapshot);
      const copiedOk = await copyRichSignatureToClipboard(fallbackHtml);
      setClipboardAutoCopied(copiedOk);
    } finally {
      if (runId === exportRunRef.current) {
        setIsExportingMail(false);
      }
    }
  };

  const handleCopyAgainFromModal = async () => {
    if (isExportingMail) return;
    const htmlToCopy = exportResult?.html || generateEmailSignatureHtml(activeConfigRef.current);
    const copiedOk = await copyRichSignatureToClipboard(htmlToCopy);
    if (copiedOk) {
      setClipboardAutoCopied(true);
      setCopiedMailOk(true);
      showToast(
        isAr
          ? 'تم نسخ التوقيع الكامل للحافظة! الصقه الآن في بريدك (Ctrl+V / Cmd+V).'
          : 'Full signature copied! Paste it in your email settings now (Ctrl+V / Cmd+V).'
      );
      setTimeout(() => setCopiedMailOk(false), 2600);
    } else {
      showToast(
        isAr
          ? 'المتصفح منع النسخ التلقائي — اضغط مرة أخرى أو انسخ كود HTML.'
          : 'Clipboard access blocked — click Copy again or copy HTML.'
      );
    }
  };

  const handleCopyRawCode = async () => {
    const html = exportResult?.html || generateEmailSignatureHtml(activeConfig);
    await navigator.clipboard.writeText(html);
    setCopiedRawHtml(true);
    setTimeout(() => setCopiedRawHtml(false), 2200);
  };

  const handleDownloadHtml = () => {
    const bodyHtml = exportResult?.html || generateEmailSignatureHtml(activeConfig);
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${activeConfig.fullName} — Email Signature</title></head><body style="padding:24px;background:#ffffff;">${bodyHtml}</body></html>`;
    const slug = activeConfig.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'signature';
    triggerFileDownload(html, `${slug}-esignature.html`, 'text/html;charset=utf-8');
  };

  const handleDownloadGif = () => {
    if (!exportResult?.gifBlob) return;
    const url = URL.createObjectURL(exportResult.gifBlob);
    const a = document.createElement('a');
    const slug = activeConfig.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'signature';
    a.href = url;
    a.download = `${slug}-animated.gif`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const displayName = user
    ? `${user.firstName} ${user.lastName ? `${user.lastName[0]}.` : ''}`.trim()
    : 'Damir S.';
  const displayEmail = user?.email || 'damirsch.dev@gmail.com';

  const navItems: {
    id: DashSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'layout', label: isAr ? 'التخطيط' : 'Layout', icon: LayoutGrid },
    { id: 'info-data', label: isAr ? 'البيانات والمعلومات' : 'Info & Data', icon: FileSpreadsheet },
    ...(canManageUsers
      ? [{ id: 'users' as DashSection, label: isAr ? 'المستخدمين' : 'Users', icon: Users }]
      : []),
    { id: 'settings', label: isAr ? 'الإعدادات' : 'Settings', icon: Settings },
  ];

  useEffect(() => {
    if (!canManageUsers && section === 'users') {
      setSection('layout');
    }
  }, [canManageUsers, section]);

  const activeTitle =
    navItems.find((item) => item.id === section)?.label || (isAr ? 'التخطيط' : 'Layout');

  const handleSelectTemplate = (tplId: TemplateId, accent: string) => {
    if (isTemplateLocked && memberPolicy && tplId !== memberPolicy.assignedTemplate) {
      showToast(
        isAr
          ? `تم تثبيت قالب الشركة الافتراضي بواسطة ${memberPolicy.companyName || 'الإدارة'}.`
          : `Template is locked to the company default by ${memberPolicy.companyName || 'your admin'}.`
      );
      return;
    }
    setActiveConfig((prev) => ({
      ...prev,
      template: tplId,
      accentColor: accent,
      showSignOff: tplId === 'founder-script' || tplId === 'executive',
      showBanner: tplId === 'split-brand',
      showDivider: tplId === 'minimal-verified' ? true : prev.showDivider,
      showLogo: tplId === 'minimal-verified' ? true : prev.showLogo,
    }));
    setExportResult((prev) => {
      if (prev?.gifPreviewUrl) URL.revokeObjectURL(prev.gifPreviewUrl);
      return null;
    });
    setReplayKey((k) => k + 1);
  };

  const shellBg = isDark ? 'bg-[#121317] text-white' : 'bg-[#F5F6FA] text-slate-950';
  const sidebarBg = isDark
    ? 'bg-[#0C0D10] border-white/[0.06]'
    : 'bg-white border-slate-200/90';
  const borderLine = isDark ? 'border-white/[0.07]' : 'border-slate-200/90';
  const pillSurface = isDark
    ? 'bg-[#1A1B21] border-white/[0.08] text-zinc-200 hover:bg-[#22242C]'
    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50';
  const mutedText = isDark ? 'text-[#848694]' : 'text-slate-500';

  return (
    <div className={`flex h-screen w-full overflow-hidden transition-colors duration-300 ${shellBg}`}>
      {/* ==================== LEFT SIDEBAR ==================== */}
      <aside
        className={`flex h-full shrink-0 flex-col justify-between border-e transition-all duration-300 ${sidebarBg} ${
          sidebarCollapsed ? 'w-[78px] px-2.5' : 'w-[260px] px-4'
        } py-4`}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Brand Row + Collapse Button */}
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              onClick={onBackToLanding}
              className="flex items-center gap-2.5 overflow-hidden text-start focus:outline-none"
              title="Back to Landing Page"
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-[2.5px] ${
                  isDark
                    ? 'border-white/90 bg-white/5 text-white'
                    : 'border-slate-900 bg-slate-950 text-white'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              {!sidebarCollapsed && (
                <span className="truncate text-[16px] font-bold tracking-tight">
                  CustomEsign
                </span>
              )}
            </button>

            <button
              onClick={() => setSidebarCollapsed((c) => !c)}
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${
                isDark
                  ? 'border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-900'
              }`}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-3.5 w-3.5" />
              ) : (
                <PanelLeftClose className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {/* Sidebar Nav: Layout + Info & Data */}
          <nav className="mt-6 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition-colors ${
                    isActive
                      ? isDark
                        ? 'dash-nav-active-dark font-semibold text-white'
                        : 'dash-nav-active-light font-semibold text-slate-900'
                      : isDark
                      ? 'border border-transparent font-medium text-[#8C8E9B] hover:bg-white/[0.03] hover:text-zinc-200'
                      : 'border border-transparent font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive
                        ? isDark
                          ? 'text-white'
                          : 'text-slate-900'
                        : isDark
                        ? 'text-[#737583]'
                        : 'text-slate-400'
                    }`}
                  />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom User Profile Card — Log out ONLY */}
        <div className="relative mt-4">
          {profileMenuOpen && (
            <div
              className={`anim-alert-enter absolute bottom-full start-0 z-30 mb-2 w-full min-w-[180px] rounded-2xl border p-1.5 shadow-2xl ${
                isDark
                  ? 'border-white/10 bg-[#16171E] text-white'
                  : 'border-slate-200 bg-white text-slate-900'
              }`}
            >
              <button
                onClick={() => {
                  setProfileMenuOpen(false);
                  onSignOut();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-rose-400 transition hover:bg-rose-500/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{isAr ? 'تسجيل الخروج' : 'Log out'}</span>
              </button>
            </div>
          )}

          <button
            onClick={() => setProfileMenuOpen((o) => !o)}
            className={`flex w-full items-center justify-between gap-2.5 rounded-2xl border p-2.5 transition ${
              isDark
                ? 'border-white/[0.08] bg-[#14151A] hover:border-white/15'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src={avatarSrc}
                referrerPolicy="no-referrer"
                onError={() => setAvatarSrc(CURATED_AVATARS[1].url)}
                alt={displayName}
                className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-white/15"
              />
              {!sidebarCollapsed && (
                <div className="min-w-0 text-start leading-tight">
                  <div className="truncate text-[13px] font-bold">{displayName}</div>
                  <div className={`mt-0.5 truncate text-[11px] ${mutedText}`}>
                    {displayEmail}
                  </div>
                  <div className="mt-1">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9.5px] font-bold ${
                        isInvitedEmployee
                          ? isDark
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-amber-100 text-amber-800'
                          : canManageUsers
                          ? isDark
                            ? 'bg-[#0000FF]/20 text-[#8899FF]'
                            : 'bg-[#0000FF]/10 text-[#0000FF]'
                          : isDark
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {isInvitedEmployee ? (
                        <>
                          <Building2 className="h-2.5 w-2.5 shrink-0" />
                          <span className="truncate max-w-[130px]">
                            {isAr
                              ? `تابع لـ ${memberPolicy?.companyName || 'شركة'}`
                              : `Member · ${memberPolicy?.companyName || 'Company'}`}
                          </span>
                        </>
                      ) : canManageUsers ? (
                        <>
                          <Building2 className="h-2.5 w-2.5 shrink-0" />
                          <span>{isAr ? 'مدير شركة' : 'Company Admin'}</span>
                        </>
                      ) : (
                        <>
                          <User className="h-2.5 w-2.5 shrink-0" />
                          <span>{isAr ? 'سولو مستقل' : 'Solo Account'}</span>
                        </>
                      )}
                    </span>
                  </div>
                </div>
              )}
            </div>
            {!sidebarCollapsed && <ChevronsUpDown className={`h-4 w-4 shrink-0 ${mutedText}`} />}
          </button>
        </div>
      </aside>

      {/* ==================== EDGE-TO-EDGE WORKSPACE (NO CURVED OUTER CONTAINER) ==================== */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Flat Header Bar */}
        <header
          className={`flex h-16 shrink-0 items-center justify-between border-b px-6 ${borderLine}`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <h1 className="truncate text-lg font-bold tracking-tight sm:text-xl">{activeTitle}</h1>
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold sm:inline-flex ${
                isInvitedEmployee
                  ? isDark
                    ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                  : canManageUsers
                  ? isDark
                    ? 'border-[#0000FF]/35 bg-[#0000FF]/15 text-[#99AAFF]'
                    : 'border-[#0000FF]/20 bg-[#0000FF]/10 text-[#0000FF]'
                  : isDark
                  ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
              }`}
            >
              {isInvitedEmployee ? (
                <>
                  <Building2 className="h-3 w-3 shrink-0" />
                  <span>
                    {isAr
                      ? `مستخدم تابع لشركة ${memberPolicy?.companyName || ''}`
                      : `Company Member · ${memberPolicy?.companyName || 'Team'}`}
                  </span>
                  {isTemplateLocked && <Lock className="h-2.5 w-2.5 opacity-80" />}
                </>
              ) : canManageUsers ? (
                <>
                  <Building2 className="h-3 w-3 shrink-0" />
                  <span>
                    {isAr
                      ? `حساب شركة · ${user?.workspaceName || 'Admin'}`
                      : `Company Admin · ${user?.workspaceName || 'Workspace'}`}
                  </span>
                </>
              ) : (
                <>
                  <User className="h-3 w-3 shrink-0" />
                  <span>{isAr ? 'مستخدم سولو مستقل' : 'Independent Solo'}</span>
                </>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {section !== 'settings' && section !== 'users' && (
              <button
                type="button"
                onClick={() => setReplayKey((k) => k + 1)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${pillSurface}`}
                title="Replay animation"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{isAr ? 'إعادة' : 'Replay'}</span>
              </button>
            )}

            <button
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition ${pillSurface}`}
              title="Toggle Theme"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-slate-700" />
              )}
            </button>
          </div>
        </header>

        {/* ==================== SECTION BODY ==================== */}
        {section === 'layout' ? (
          /* 70% Preview (Left) + 30% Templates (Right) */
          <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
            {/* LEFT 70% — LIVE DEVICE PREVIEW STAGE */}
            <section
              className={`relative flex min-h-0 w-full flex-1 flex-col items-center justify-start overflow-y-auto px-6 py-8 sm:px-10 lg:w-[70%] lg:flex-none ${
                isDark ? 'bg-[#121317] bg-studio-dots-dark' : 'bg-[#FAFAFC] bg-studio-dots'
              }`}
            >
              <DeviceEmailPreview
                config={activeConfig}
                isDark={isDark}
                replayKey={replayKey}
                isAr={isAr}
                onSave={handleSave}
                savedOk={savedOk}
                onCopyForMail={handleCopyForMail}
                copiedMailOk={copiedMailOk}
              />
            </section>

            {/* RIGHT 30% — TEMPLATES SELECTOR PANEL */}
            <aside
              className={`flex min-h-0 w-full flex-col border-t lg:w-[30%] lg:flex-none lg:border-s lg:border-t-0 ${borderLine} ${
                isDark ? 'bg-[#0F1014]' : 'bg-white'
              }`}
            >
              <div className={`flex items-center justify-between border-b px-5 py-4 ${borderLine}`}>
                <div>
                  <h2 className="text-sm font-bold">
                    {isAr ? 'القوالب' : 'Templates'}
                  </h2>
                  <p className={`mt-0.5 text-[11px] ${mutedText}`}>
                    {isTemplateLocked
                      ? isAr
                        ? `قالب ثابت بواسطة ${memberPolicy?.companyName || 'الشركة'}`
                        : `Locked by ${memberPolicy?.companyName || 'your company'}`
                      : isAr
                      ? 'اختر القالب المناسب لمعاينته مباشرة'
                      : 'Pick a layout to preview live'}
                  </p>
                </div>
                <span
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                    isTemplateLocked
                      ? 'bg-amber-500/15 text-amber-400'
                      : isDark
                      ? 'bg-white/[0.06] text-zinc-300'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {isTemplateLocked ? (
                    <Lock className="h-3.5 w-3.5" />
                  ) : (
                    TEMPLATE_CATALOG.length
                  )}
                </span>
              </div>

              {isTemplateLocked && memberPolicy && (
                <div
                  className={`mx-4 mt-4 flex items-start gap-2.5 rounded-2xl border p-3 text-[11px] leading-relaxed ${
                    isDark
                      ? 'border-amber-500/25 bg-amber-500/10 text-amber-200'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                  <span>
                    {isAr
                      ? `اختارت شركة ${memberPolicy.companyName || 'شركتك'} القالب الافتراضي لتوقيعك. يمكنك تعديل بياناتك الشخصية بحرية من تبويب البيانات والمعلومات.`
                      : `${memberPolicy.companyName || 'Your company'} assigned this default template for your signature. You can edit your personal details in Info & Data.`}
                  </span>
                </div>
              )}

              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {TEMPLATE_CATALOG.map((tpl) => {
                  const selected = activeConfig.template === tpl.id;
                  const lockedOther = isTemplateLocked && !selected;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      disabled={lockedOther}
                      onClick={() => handleSelectTemplate(tpl.id, tpl.accent)}
                      className={`group w-full rounded-2xl border p-3.5 text-start transition-all ${
                        lockedOther
                          ? isDark
                            ? 'cursor-not-allowed border-white/[0.04] bg-[#121318] opacity-45'
                            : 'cursor-not-allowed border-slate-200/70 bg-slate-50/50 opacity-45'
                          : selected
                          ? isDark
                            ? 'border-white/30 bg-[#1B1D24]'
                            : 'border-slate-900 bg-slate-50 shadow-xs'
                          : isDark
                          ? 'border-white/[0.06] bg-[#15161B] hover:border-white/15 hover:bg-[#191B21]'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                      }`}
                    >
                      <TemplateWireframe id={tpl.id} accent={tpl.accent} isDark={isDark} />

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-bold">
                            {isAr ? tpl.nameAr : tpl.nameEn}
                          </div>
                          <p className={`mt-0.5 line-clamp-1 text-[11px] ${mutedText}`}>
                            {isAr ? tpl.descAr : tpl.descEn}
                          </p>
                        </div>

                        {selected ? (
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                              isDark ? 'bg-white text-black' : 'bg-slate-900 text-white'
                            }`}
                          >
                            <Check className="h-3 w-3" />
                          </span>
                        ) : (
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full opacity-75"
                            style={{ backgroundColor: tpl.accent }}
                          />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>
          </div>
        ) : section === 'info-data' ? (
          /* INFO & DATA — Two-Part Editor (Left) + Live Preview (Right) */
          <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
            <main className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8 lg:w-[56%] lg:flex-none">
              {isInvitedEmployee && memberPolicy && (
                <div
                  className={`mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
                    isDark
                      ? 'border-amber-500/25 bg-amber-500/[0.08] text-amber-200'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Building2 className="h-4 w-4 shrink-0 text-amber-500" />
                    <span>
                      {isAr
                        ? `أنت تستخدم مقعد موظف تابع لشركة ${memberPolicy.companyName || 'شركتك'} — عدّل بياناتك الشخصية هنا بحرية.`
                        : `You are on a company seat managed by ${memberPolicy.companyName || 'your company'} — edit your personal details freely below.`}
                    </span>
                  </div>
                  {isTemplateLocked && (
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isDark ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      <Lock className="h-2.5 w-2.5" />
                      {isAr ? 'قالب ثابت' : 'Locked Template'}
                    </span>
                  )}
                </div>
              )}
              <InfoDataPanel
                config={activeConfig}
                setConfig={setActiveConfig}
                isDark={isDark}
                isAr={isAr}
              />
            </main>

            <section
              className={`relative flex min-h-0 w-full flex-1 flex-col items-center justify-between overflow-hidden border-t px-5 pb-5 pt-7 sm:px-8 lg:w-[44%] lg:flex-none lg:border-s lg:border-t-0 ${borderLine} ${
                isDark ? 'bg-[#121317] bg-studio-dots-dark' : 'bg-[#FAFAFC] bg-studio-dots'
              }`}
            >
              <div className="flex min-h-0 w-full flex-1 flex-col items-center overflow-y-auto">
                <DeviceEmailPreview
                  config={activeConfig}
                  isDark={isDark}
                  replayKey={replayKey}
                  isAr={isAr}
                  showToolbar={false}
                />
              </div>

              {/* Full-Width Save Button pinned at bottom (20px above screen edge), matching exact Phone width (404px) */}
              <div className="mt-4 w-full max-w-[404px] shrink-0">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isSavingDb}
                  className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold text-white transition active:scale-[0.99] disabled:opacity-60 ${
                    savedOk
                      ? 'bg-emerald-500 shadow-lg shadow-emerald-500/35 hover:bg-emerald-400'
                      : 'bg-[#0000FF] shadow-lg shadow-[#0000FF]/35 hover:bg-[#0000D6]'
                  }`}
                >
                  {isSavingDb ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin" />
                  ) : savedOk ? (
                    <Check className="h-4.5 w-4.5 stroke-[2.8]" />
                  ) : (
                    <Save className="h-4.5 w-4.5" />
                  )}
                  <span>
                    {isSavingDb
                      ? isAr
                        ? 'جاري الحفظ...'
                        : 'Saving...'
                      : savedOk
                      ? isAr
                        ? 'تم الحفظ ✓'
                        : 'Saved ✓'
                      : isAr
                      ? 'حفظ'
                      : 'Save'}
                  </span>
                </button>

                {lastSavedAt && !saveDbError && (
                  <p className={`mt-2 text-center text-[11px] ${mutedText}`}>
                    {isAr ? `آخر حفظ: ${lastSavedAt}` : `Last saved at ${lastSavedAt}`}
                  </p>
                )}

                {saveDbError && (
                  <div
                    className={`mt-2.5 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
                      isDark
                        ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    }`}
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{saveDbError}</span>
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : section === 'users' && canManageUsers ? (
          /* USERS — Company Team Management, Plan Seat Limits, Template Policy, Email Invites & Bulk Excel Import */
          <TeamUsersPanel
            user={user}
            companyName={user?.workspaceName || activeConfig.company || 'Custom Esignature'}
            seatLimit={companySeatLimit}
            planName={companyPlanName}
            isDark={isDark}
            isAr={isAr}
            onNotify={showToast}
            onOpenSettings={() => setSection('settings')}
          />
        ) : (
          /* SETTINGS — Account Info, Plan/Subscription & Delete Account */
          <SettingsPanel
            user={user}
            avatarSrc={avatarSrc}
            isDark={isDark}
            isAr={isAr}
            memberPolicy={memberPolicy}
            onUpdateUser={onUpdateUser}
            onDeleteAccount={onDeleteAccount}
            onNotify={showToast}
          />
        )}
      </div>

      {/* Floating Save Toast */}
      {toast && (
        <div className="anim-alert-enter fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
          <div
            className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-2xl backdrop-blur-xl ${
              isDark
                ? 'border-white/10 bg-[#181920]/95 text-white'
                : 'border-slate-200 bg-white/95 text-slate-900'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      {/* ==================== ADD TO MAIL MODAL (WITH REAL ANIMATED GIF) ==================== */}
      {mailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div
            className={`anim-alert-enter max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border p-6 shadow-2xl ${
              isDark
                ? 'border-white/10 bg-[#14151B] text-white'
                : 'border-slate-200 bg-white text-slate-950'
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                  {isExportingMail ? (
                    <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5" />
                  )}
                </span>
                <div>
                  <h3 className="text-base font-bold">
                    {isExportingMail
                      ? isAr
                        ? 'جاري مزامنة آخر التعديلات وتجهيز الـ GIF للإيميل...'
                        : 'Syncing Latest Edits & Rendering Mail GIF...'
                      : clipboardAutoCopied
                      ? isAr
                        ? 'تم حفظ ونسخ التوقيع الكامل للإيميل! ✓'
                        : 'Latest Signature Synced & Copied! ✓'
                      : isAr
                      ? 'التوقيع جاهز بآخر تعديلاتك — اضغط نسخ الآن'
                      : 'Signature Ready With Latest Edits — Click Copy'}
                  </h3>
                  <p className={`text-xs ${mutedText}`}>
                    {isExportingMail
                      ? isAr
                        ? 'يتم حفظ بياناتك وتوليد التوقيع المتحرك وكل الروابط والأيقونات.'
                        : 'Saving your changes and rendering the animated GIF + clickable links.'
                      : clipboardAutoCopied
                      ? isAr
                        ? 'اضغط Cmd+V أو Ctrl+V مباشرة داخل إعدادات التوقيع.'
                        : 'Press Cmd+V / Ctrl+V directly inside your email signature settings.'
                      : isAr
                      ? 'اضغط زر "نسخ التوقيع للإيميل" بالأسفل لنسخ النسخة المحدّثة للحافظة ثم الصقها في إيميلك.'
                      : 'Click "Copy Signature for Mail" below so your browser copies the freshly generated signature.'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setMailModalOpen(false)}
                className={`rounded-xl p-1.5 transition ${
                  isDark ? 'text-zinc-400 hover:bg-white/10' : 'text-slate-400 hover:bg-slate-100'
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Full Exported Email Signature Preview (GIF + Clickable Socials + Custom Links + CTA/Banner) */}
            {exportResult?.html && !isExportingMail && (
              <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 text-start">
                <div
                  className="mx-auto flex justify-center overflow-x-auto"
                  dangerouslySetInnerHTML={{ __html: exportResult.html }}
                />
                {!exportResult.isHostedOnSupabase && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {isAr
                        ? 'أضف مفتاح التخزين السحابي للرفع التلقائي، أو حمّل ملف الـ .GIF مباشرة'
                        : 'Configure storage key for auto-hosting, or download .GIF below'}
                    </span>
                  </div>
                )}
              </div>
            )}

            {exportError && (
              <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                {exportError}
              </div>
            )}

            {/* Client Tabs */}
            <div className={`mt-5 flex gap-2 border-b pb-3 ${borderLine}`}>
              {(
                [
                  { id: 'gmail', label: 'Gmail' },
                  { id: 'apple', label: 'Apple Mail' },
                  { id: 'outlook', label: 'Outlook' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setMailGuideTab(tab.id)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                    mailGuideTab === tab.id
                      ? isDark
                        ? 'bg-white text-black'
                        : 'bg-slate-900 text-white'
                      : isDark
                      ? 'bg-white/[0.05] text-zinc-400 hover:text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Quick Install Steps */}
            <ol className="mt-4 space-y-2.5 text-xs leading-relaxed">
              {(mailGuideTab === 'gmail'
                ? isAr
                  ? [
                      'افتح Gmail ← الإعدادات (أيقونة الترس) ← عرض جميع الإعدادات.',
                      'انزل إلى قسم Signature واضغط Create new.',
                      'الصق التوقيع مباشرة (Cmd+V / Ctrl+V) واضغط Save Changes.',
                    ]
                  : [
                      'Open Gmail → Settings (gear icon) → See all settings.',
                      'Scroll to the Signature section and click + Create new.',
                      'Paste directly (Cmd+V / Ctrl+V) and click Save Changes.',
                    ]
                : mailGuideTab === 'apple'
                ? isAr
                  ? [
                      'افتح Apple Mail ← Settings ← Signatures.',
                      'أنشئ توقيعاً جديداً وأزل علامة "Always match my default message font".',
                      'الصق التوقيع مباشرة (Cmd+V) وأغلق النافذة للحفظ.',
                    ]
                  : [
                      'Open Apple Mail → Settings → Signatures.',
                      'Create a new signature and uncheck "Always match my default message font".',
                      'Paste directly (Cmd+V) and close to save.',
                    ]
                : isAr
                ? [
                    'افتح Outlook ← Settings ← Mail ← Compose and reply.',
                    'في خانة Email signature الصق التوقيع مباشرة (Cmd+V / Ctrl+V).',
                    'اختره كتوقيع افتراضي واضغط Save.',
                  ]
                : [
                    'Open Outlook → Settings → Mail → Compose and reply.',
                    'Paste directly (Cmd+V / Ctrl+V) inside the Email signature box.',
                    'Set as default for new messages & replies, then click Save.',
                  ]
              ).map((stepText, idx) => (
                <li key={stepText} className="flex items-start gap-2.5">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      isDark ? 'bg-white/10 text-white' : 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className={`pt-0.5 ${isDark ? 'text-zinc-300' : 'text-slate-600'}`}>
                    {stepText}
                  </span>
                </li>
              ))}
            </ol>

            {/* Quick Copy Again / Download .GIF / Copy Raw HTML / Download HTML */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t pt-4 border-white/[0.08]">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyAgainFromModal}
                  disabled={isExportingMail}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition disabled:opacity-50 ${
                    !clipboardAutoCopied && !isExportingMail
                      ? 'bg-[#0000FF] text-white shadow-md shadow-[#0000FF]/30 hover:bg-[#0000D6]'
                      : copiedMailOk
                      ? 'bg-emerald-500 text-white'
                      : `border ${pillSurface}`
                  }`}
                >
                  {copiedMailOk ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {copiedMailOk
                      ? isAr
                        ? 'تم النسخ ✓'
                        : 'Copied ✓'
                      : !clipboardAutoCopied
                      ? isAr
                        ? 'نسخ التوقيع للإيميل'
                        : 'Copy Signature for Mail'
                      : isAr
                      ? 'نسخ مجدداً'
                      : 'Copy Again'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadGif}
                  disabled={!exportResult?.gifBlob || isExportingMail}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${pillSurface}`}
                >
                  <Film className="h-3.5 w-3.5 text-indigo-400" />
                  <span>{isAr ? 'تحميل .GIF' : 'Download .GIF'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyRawCode}
                  disabled={isExportingMail}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${pillSurface}`}
                >
                  {copiedRawHtml ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Code2 className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedRawHtml ? (isAr ? 'تم النسخ' : 'HTML Copied') : 'HTML'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadHtml}
                  disabled={isExportingMail}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${pillSurface}`}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>.HTML</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setMailModalOpen(false)}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  isDark
                    ? 'bg-white text-black hover:bg-zinc-200'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                {isAr ? 'تم' : 'Done'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
