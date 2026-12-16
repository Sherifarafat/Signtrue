import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Loader2,
  User,
  AtSign,
  Mail,
  Building2,
  CreditCard,
  CalendarClock,
  RefreshCw,
  ShieldAlert,
  ArrowUpRight,
  Trash2,
  CheckCircle2,
  Users,
  Lock,
} from 'lucide-react';
import { loadSignatureFromDatabase } from '../utils/supabaseDb';
import type {
  AccountType,
  AuthUser,
  MemberTemplatePolicy,
  UserSubscription,
} from '../types/signature';
import { CURATED_AVATARS } from '../data/presets';
import {
  COMPANY_PLAN_TIERS,
  buildSubscriptionForAccount,
  updateUserAccountPlanInDb,
  type CompanyPlanTier,
} from '../utils/userProfilesDb';

interface SettingsPanelProps {
  user: AuthUser | null;
  avatarSrc: string;
  isDark: boolean;
  isAr: boolean;
  memberPolicy?: MemberTemplatePolicy | null;
  onUpdateUser: (updated: AuthUser) => void;
  onDeleteAccount: () => Promise<void> | void;
  onNotify: (message: string) => void;
}

function deriveUsername(user: AuthUser | null): string {
  if (user?.username?.trim()) return user.username.trim();
  if (user?.email) {
    const prefix = user.email.split('@')[0]?.toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (prefix) return prefix;
  }
  if (user?.firstName) {
    return (
      `${user.firstName}${user.lastName || ''}`
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '') || 'user'
    );
  }
  return 'damirsch';
}

function getDefaultSubscription(user: AuthUser | null): UserSubscription {
  if (user?.subscription) return user.subscription;
  const accountType: AccountType = user?.accountType === 'company' ? 'company' : 'solo';
  return buildSubscriptionForAccount(accountType, undefined, user?.userSeatLimit);
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  user,
  avatarSrc,
  isDark,
  isAr,
  memberPolicy = null,
  onUpdateUser,
  onDeleteAccount,
  onNotify,
}) => {
  const isCompanyMember = Boolean(memberPolicy?.isInvitedEmployee);
  const currentFullName = user
    ? `${user.firstName} ${user.lastName}`.trim()
    : 'Damir S.';
  const currentEmail = user?.email || 'damirsch.dev@gmail.com';
  const currentUsername = deriveUsername(user);
  const currentWorkspace = user?.workspaceName?.trim() || 'Custom Esignature';
  const accountType: AccountType = user?.accountType === 'company' ? 'company' : 'solo';
  const subscription = useMemo(() => getDefaultSubscription(user), [user]);
  const [updatingPlan, setUpdatingPlan] = useState(false);

  const [imgSrc, setImgSrc] = useState(avatarSrc);

  // Confirmation modals
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setImgSrc(avatarSrc);
  }, [avatarSrc]);

  // Company branding (logo & website) fetched from the company admin's saved signature
  const [companyLogoUrl, setCompanyLogoUrl] = useState<string>('');
  const [companyWebsite, setCompanyWebsite] = useState<string>('');

  useEffect(() => {
    if (!isCompanyMember || !memberPolicy?.companyOwnerEmail) {
      setCompanyLogoUrl('');
      setCompanyWebsite('');
      return;
    }
    let cancelled = false;
    void loadSignatureFromDatabase(memberPolicy.companyOwnerEmail).then((adminSig) => {
      if (cancelled || !adminSig) return;
      if (adminSig.logoUrl) setCompanyLogoUrl(adminSig.logoUrl);
      if (adminSig.website) setCompanyWebsite(adminSig.website.trim());
    });
    return () => {
      cancelled = true;
    };
  }, [isCompanyMember, memberPolicy?.companyOwnerEmail]);

  const companyDisplayName = memberPolicy?.companyName || currentWorkspace || 'Company';
  const companyInitials = companyDisplayName
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const normalizedCompanyHref = companyWebsite
    ? /^https?:\/\//i.test(companyWebsite)
      ? companyWebsite
      : `https://${companyWebsite}`
    : '';

  const formattedExpiry = useMemo(() => {
    const date = new Date(subscription.expiresAt);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  }, [subscription.expiresAt, isAr]);

  const providerLabel = useMemo(() => {
    const p = (user?.provider || 'email').toLowerCase();
    if (p === 'google') return 'Google';
    return isAr ? 'بريد إلكتروني' : 'Email Auth';
  }, [user?.provider, isAr]);

  const buildNextUser = (overrides: Partial<AuthUser> = {}): AuthUser => {
    const parts = currentFullName.split(/\s+/).filter(Boolean);
    const firstName = parts[0] || user?.firstName || 'User';
    const lastName = parts.slice(1).join(' ');
    return {
      ...(user ?? { firstName, lastName, email: currentEmail }),
      firstName,
      lastName,
      username: currentUsername,
      email: currentEmail,
      workspaceName: currentWorkspace,
      subscription,
      ...overrides,
    };
  };

  const handleToggleAutoRenew = () => {
    if (subscription.status === 'cancelled') return;
    const nextAutoRenew = !subscription.autoRenew;
    onUpdateUser(
      buildNextUser({
        subscription: { ...subscription, autoRenew: nextAutoRenew },
      })
    );
    onNotify(
      nextAutoRenew
        ? isAr
          ? 'تم تفعيل التجديد التلقائي'
          : 'Auto-renewal enabled'
        : isAr
        ? 'تم إيقاف التجديد التلقائي'
        : 'Auto-renewal disabled'
    );
  };

  const handleConfirmCancelSubscription = () => {
    onUpdateUser(
      buildNextUser({
        subscription: {
          ...subscription,
          autoRenew: false,
          status: 'cancelled',
        },
      })
    );
    setCancelModalOpen(false);
    onNotify(
      isAr
        ? 'تم إلغاء الاشتراك وسيستمر حتى تاريخ الانتهاء'
        : 'Subscription cancelled — active until expiry date'
    );
  };

  const handleResumeSubscription = () => {
    onUpdateUser(
      buildNextUser({
        subscription: {
          ...subscription,
          autoRenew: true,
          status: 'active',
        },
      })
    );
    onNotify(isAr ? 'تمت إعادة تفعيل الاشتراك' : 'Subscription resumed');
  };

  const handleSelectCompanyPlan = async (tier: CompanyPlanTier) => {
    setUpdatingPlan(true);
    try {
      const nextSub = buildSubscriptionForAccount(
        'company',
        tier.planName,
        tier.seatLimit,
        subscription
      );
      if (user?.email) {
        await updateUserAccountPlanInDb({
          email: user.email,
          accountType: 'company',
          planName: tier.planName,
          userSeatLimit: tier.seatLimit,
          companyName: currentWorkspace,
        }).catch(() => {});
      }
      onUpdateUser(
        buildNextUser({
          accountType: 'company',
          userSeatLimit: tier.seatLimit,
          subscription: nextSub,
        })
      );
      onNotify(
        isAr
          ? `تم تحديث الباقة إلى ${tier.planName} (${tier.seatLimit} مستخدم)`
          : `Plan updated to ${tier.planName} (${tier.seatLimit} seats)`
      );
    } finally {
      setUpdatingPlan(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setIsDeleting(true);
    try {
      await onDeleteAccount();
      setDeleteModalOpen(false);
    } finally {
      setIsDeleting(false);
    }
  };

  // Cohesive dashboard design tokens (#121317 dark / #F5F6FA light + #0000FF electric blue)
  const cardSurface = isDark
    ? 'border-white/[0.07] bg-[#15161B]'
    : 'border-slate-200/90 bg-white shadow-2xs';
  const innerSurface = isDark
    ? 'border-white/[0.07] bg-[#111217]'
    : 'border-slate-200/80 bg-slate-50/80';
  const divider = isDark ? 'border-white/[0.06]' : 'border-slate-100';
  const mutedText = isDark ? 'text-[#848694]' : 'text-slate-500';
  const valueText = isDark ? 'text-zinc-100' : 'text-slate-900';
  const inlineInputClass = isDark
    ? 'border-white/15 bg-[#0F1014] text-white placeholder:text-zinc-500 focus:border-[#0000FF]'
    : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:border-[#0000FF]';
  const iconBox = isDark
    ? 'border-white/[0.08] bg-white/[0.04] text-zinc-300'
    : 'border-slate-200/90 bg-slate-50 text-slate-600';

  const renderAccountRow = (opts: {
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    subtitle: string;
    displayValue: string;
    ltr?: boolean;
    isLast?: boolean;
  }) => {
    const Icon = opts.icon;
    return (
      <div
        className={`flex flex-col justify-between gap-2 px-5 py-4 transition sm:flex-row sm:items-center ${
          opts.isLast ? '' : `border-b ${divider}`
        }`}
      >
        <div className="flex min-w-0 items-center gap-3.5">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${iconBox}`}
          >
            <Icon className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="text-[13px] font-bold">{opts.title}</div>
            <div className={`mt-0.5 text-[11px] ${mutedText}`}>{opts.subtitle}</div>
          </div>
        </div>

        <span
          dir={opts.ltr ? 'ltr' : undefined}
          className={`truncate text-[13px] font-semibold sm:shrink-0 ${valueText}`}
        >
          {opts.displayValue}
        </span>
      </div>
    );
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8">
      <div className="mx-auto max-w-4xl space-y-6 pb-10">
        {/* ==================== 1. PROFILE HERO CARD ==================== */}
        <section className={`overflow-hidden rounded-2xl border p-5 sm:p-6 ${cardSurface}`}>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <img
                  src={imgSrc}
                  referrerPolicy="no-referrer"
                  onError={() => setImgSrc(CURATED_AVATARS[1].url)}
                  alt={currentFullName}
                  className="h-16 w-16 rounded-2xl object-cover ring-2 ring-[#0000FF]/35"
                />
                <span
                  className="absolute -bottom-1 -end-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-[#15161B]"
                  title={isAr ? 'حساب نشط' : 'Verified account'}
                >
                  <Check className="h-3 w-3 stroke-[3]" />
                </span>
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-lg font-extrabold tracking-tight">
                    {currentFullName}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      isCompanyMember || accountType === 'company'
                        ? isDark
                          ? 'bg-[#0000FF]/20 text-[#8899FF]'
                          : 'bg-[#0000FF]/10 text-[#0000FF]'
                        : isDark
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {isCompanyMember ? (
                      <>
                        <Building2 className="h-3 w-3" />
                        <span>{isAr ? 'سولو تابع لشركة' : 'Company Team Member'}</span>
                      </>
                    ) : accountType === 'company' ? (
                      <>
                        <Building2 className="h-3 w-3" />
                        <span>{isAr ? 'مدير شركة' : 'Company Admin'}</span>
                      </>
                    ) : (
                      <>
                        <User className="h-3 w-3" />
                        <span>{isAr ? 'سولو مستقل' : 'Independent Solo'}</span>
                      </>
                    )}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      isDark
                        ? 'border-white/10 bg-white/[0.05] text-zinc-300'
                        : 'border-slate-200 bg-slate-100 text-slate-600'
                    }`}
                  >
                    {providerLabel}
                  </span>
                </div>
                <div className={`mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs ${mutedText}`}>
                  <span dir="ltr">@{currentUsername}</span>
                  <span className="opacity-40">•</span>
                  <span dir="ltr" className="truncate">
                    {currentEmail}
                  </span>
                </div>
              </div>
            </div>

            {/* Company Link Pill (shown ONLY when this user belongs to a company) */}
            {isCompanyMember && (
              normalizedCompanyHref ? (
                <a
                  href={normalizedCompanyHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`group flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 transition ${
                    isDark
                      ? 'border-white/[0.1] bg-[#101116] hover:border-[#0000FF]/50 hover:bg-[#141724]'
                      : 'border-slate-200 bg-slate-50/90 hover:border-[#0000FF]/40 hover:bg-[#EBEBFF]/40'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border ${
                      isDark ? 'border-white/10 bg-[#1A1C24]' : 'border-slate-200 bg-white'
                    }`}
                  >
                    {companyLogoUrl ? (
                      <img
                        src={companyLogoUrl}
                        alt={companyDisplayName}
                        className="h-full w-full object-contain p-1"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0000FF] to-[#000080] text-[11px] font-extrabold text-white">
                        {companyInitials}
                      </span>
                    )}
                  </span>
                  <div className="min-w-0 text-start leading-tight">
                    <span className={`block text-[10px] font-semibold ${mutedText}`}>
                      {isAr ? 'تابع لشركة' : 'Member of'}
                    </span>
                    <span className="mt-0.5 block truncate text-xs font-extrabold transition group-hover:text-[#0000FF]">
                      {companyDisplayName}
                    </span>
                  </div>
                  <ArrowUpRight
                    className={`ms-1 h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 ${mutedText} group-hover:text-[#0000FF]`}
                  />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    document
                      .getElementById('company-workspace-policy')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }}
                  className={`group flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-start transition ${
                    isDark
                      ? 'border-white/[0.1] bg-[#101116] hover:border-[#0000FF]/50 hover:bg-[#141724]'
                      : 'border-slate-200 bg-slate-50/90 hover:border-[#0000FF]/40 hover:bg-[#EBEBFF]/40'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border ${
                      isDark ? 'border-white/10 bg-[#1A1C24]' : 'border-slate-200 bg-white'
                    }`}
                  >
                    {companyLogoUrl ? (
                      <img
                        src={companyLogoUrl}
                        alt={companyDisplayName}
                        className="h-full w-full object-contain p-1"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0000FF] to-[#000080] text-[11px] font-extrabold text-white">
                        {companyInitials}
                      </span>
                    )}
                  </span>
                  <div className="min-w-0 leading-tight">
                    <span className={`block text-[10px] font-semibold ${mutedText}`}>
                      {isAr ? 'تابع لشركة' : 'Member of'}
                    </span>
                    <span className="mt-0.5 block truncate text-xs font-extrabold transition group-hover:text-[#0000FF]">
                      {companyDisplayName}
                    </span>
                  </div>
                  <ArrowUpRight
                    className={`ms-1 h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 ${mutedText} group-hover:text-[#0000FF]`}
                  />
                </button>
              )
            )}
          </div>
        </section>

        {/* ==================== 2. ACCOUNT & WORKSPACE DETAILS ==================== */}
        <section className={`overflow-hidden rounded-2xl border ${cardSurface}`}>
          <div className={`flex items-center justify-between border-b px-5 py-4 ${divider}`}>
            <div className="flex items-center gap-3">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                  isDark ? 'bg-[#0000FF]/20 text-[#8899FF]' : 'bg-[#0000FF]/10 text-[#0000FF]'
                }`}
              >
                <User className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-extrabold tracking-tight">
                  {isAr ? 'بيانات الحساب' : 'Account Details'}
                </h3>
                <p className={`text-[11px] ${mutedText}`}>
                  {isAr
                    ? 'معلومات حسابك المسجّلة في النظام.'
                    : 'Your registered account details.'}
                </p>
              </div>
            </div>
          </div>

          <div>
            {renderAccountRow({
              icon: User,
              title: isAr ? 'الاسم الكامل' : 'Full Name',
              subtitle: isAr ? 'الاسم المرتبط بحسابك الشخصي' : 'The name displayed on your account',
              displayValue: currentFullName,
            })}

            {renderAccountRow({
              icon: AtSign,
              title: isAr ? 'اسم المستخدم' : 'Username',
              subtitle: isAr
                ? 'معرّفك الفريد على CustomEsign'
                : 'Your unique handle on CustomEsign',
              displayValue: `@${currentUsername}`,
              ltr: true,
            })}

            {renderAccountRow({
              icon: Mail,
              title: isAr ? 'البريد الإلكتروني' : 'Email Address',
              subtitle: isAr
                ? 'الإيميل الأساسي لتسجيل الدخول ومزامنة التوقيعات'
                : 'Primary email for sign-in and database sync',
              displayValue: currentEmail,
              ltr: true,
              isLast: isCompanyMember,
            })}

            {!isCompanyMember &&
              renderAccountRow({
                icon: Building2,
                title: isAr ? 'اسم الشركة / مساحة العمل' : 'Company / Workspace',
                subtitle: isAr
                  ? 'يظهر في إيميلات دعوة الموظفين وفي التوقيعات'
                  : 'Shown on team invitation emails and workspace signatures',
                displayValue: currentWorkspace,
                isLast: true,
              })}
          </div>
        </section>

        {/* ==================== 2.5 COMPANY SEAT POLICY (Only for Company-Managed Solo Employees) ==================== */}
        {isCompanyMember && memberPolicy && (
          <section
            id="company-workspace-policy"
            className={`overflow-hidden rounded-2xl border ${cardSurface}`}
          >
            <div className={`flex items-center justify-between border-b px-5 py-3.5 ${divider}`}>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-amber-500" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider">
                  {isAr ? 'صلاحيات وسياسة الشركة' : 'Company Workspace Policy'}
                </h3>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  isDark ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {isAr ? 'مُدار بواسطة الشركة' : 'Company-Managed Seat'}
              </span>
            </div>

            <div className="divide-y divide-white/[0.06] px-5">
              <div className="flex flex-wrap items-center justify-between gap-2 py-3.5 text-xs">
                <span className={mutedText}>{isAr ? 'الشركة التابع لها' : 'Organization'}</span>
                <span className="font-bold">{memberPolicy.companyName || currentWorkspace}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 py-3.5 text-xs">
                <span className={mutedText}>{isAr ? 'مسؤول الحساب (الأدمن)' : 'Workspace Admin'}</span>
                <span dir="ltr" className="font-semibold">
                  {memberPolicy.companyOwnerEmail}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 py-3.5 text-xs">
                <span className={mutedText}>{isAr ? 'صلاحية اختيار القالب' : 'Template Permission'}</span>
                {memberPolicy.allowTemplateSelection ? (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-500">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{isAr ? 'مسموح باختيار أي قالب' : 'Can choose any template'}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-bold text-amber-500">
                    <Lock className="h-3.5 w-3.5" />
                    <span>
                      {isAr
                        ? `مقفول على قالب: ${memberPolicy.assignedTemplate}`
                        : `Locked to: ${memberPolicy.assignedTemplate}`}
                    </span>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 py-3.5 text-xs">
                <span className={mutedText}>{isAr ? 'الاشتراك وحذف الحساب' : 'Billing & Account Deletion'}</span>
                <span className={mutedText}>
                  {isAr
                    ? 'تتم الإدارة بالكامل عبر مسؤول الشركة فقط'
                    : 'Managed exclusively by your company admin'}
                </span>
              </div>
            </div>
          </section>
        )}

        {/* ==================== 3. SUBSCRIPTION & BILLING (Hidden for company employees) ==================== */}
        {!isCompanyMember && (
          <section className={`overflow-hidden rounded-2xl border ${cardSurface}`}>
          <div className={`flex items-center justify-between border-b px-5 py-4 ${divider}`}>
            <div className="flex items-center gap-3">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                  isDark ? 'bg-[#0000FF]/20 text-[#8899FF]' : 'bg-[#0000FF]/10 text-[#0000FF]'
                }`}
              >
                <CreditCard className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-extrabold tracking-tight">
                  {isAr ? 'الاشتراك والفوترة' : 'Subscription & Billing'}
                </h3>
                <p className={`text-[11px] ${mutedText}`}>
                  {isAr
                    ? 'إدارة خطتك الحالية وموعد التجديد وإعدادات الفوترة.'
                    : 'Review your active plan, renewal date, and billing preferences.'}
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 space-y-4">
            {/* Highlighted Plan Grid */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className={`rounded-2xl border p-4 ${innerSurface}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[11px] font-semibold ${mutedText}`}>
                    {isAr ? 'الخطة الحالية' : 'Current Plan'}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      subscription.status === 'cancelled'
                        ? isDark
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-amber-100 text-amber-800'
                        : isDark
                        ? 'bg-[#0000FF]/20 text-[#8899FF]'
                        : 'bg-[#0000FF]/10 text-[#0000FF]'
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {subscription.status === 'cancelled'
                      ? isAr
                        ? 'ملغاة'
                        : 'Cancelled'
                      : isAr
                      ? 'نشط'
                      : 'Active'}
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-lg font-extrabold">{subscription.planName}</span>
                  <span className={`text-xs font-medium ${mutedText}`}>
                    {subscription.priceLabel}
                  </span>
                </div>
              </div>

              <div className={`rounded-2xl border p-4 ${innerSurface}`}>
                <div className="flex items-center gap-1.5">
                  <CalendarClock className={`h-3.5 w-3.5 ${mutedText}`} />
                  <span className={`text-[11px] font-semibold ${mutedText}`}>
                    {accountType === 'company'
                      ? isAr
                        ? 'حد المستخدمين في الباقة'
                        : 'Team Seat Allowance'
                      : subscription.autoRenew && subscription.status === 'active'
                      ? isAr
                        ? 'موعد التجديد القادم'
                        : 'Next Renewal Date'
                      : isAr
                      ? 'تاريخ انتهاء الخطة'
                      : 'Plan Expiry Date'}
                  </span>
                </div>
                {accountType === 'company' ? (
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-lg font-extrabold">
                      {isAr
                        ? `${subscription.userSeatLimit} مستخدم`
                        : `${subscription.userSeatLimit} Users`}
                    </span>
                    <span className={`text-[11px] ${mutedText}`}>· {formattedExpiry}</span>
                  </div>
                ) : (
                  <div className="mt-2 text-lg font-extrabold">{formattedExpiry}</div>
                )}
              </div>
            </div>

            {/* Company Plan Tier Switcher (for Company accounts to adjust seat limit) */}
            {accountType === 'company' && (
              <div className={`rounded-2xl border p-4 ${innerSurface}`}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold">
                    <Users className="h-3.5 w-3.5 text-[#0000FF]" />
                    <span>
                      {isAr
                        ? 'تغيير باقة الشركة (حد عدد المستخدمين)'
                        : 'Company Plan Tiers (User Seat Limits)'}
                    </span>
                  </div>
                  {updatingPlan && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0000FF]" />}
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {COMPANY_PLAN_TIERS.map((tier) => {
                    const isCurrent = subscription.planName === tier.planName;
                    return (
                      <button
                        key={tier.planName}
                        type="button"
                        disabled={updatingPlan || isCurrent}
                        onClick={() => void handleSelectCompanyPlan(tier)}
                        className={`rounded-xl border p-3 text-start transition ${
                          isCurrent
                            ? 'border-[#0000FF] bg-[#0000FF]/12 ring-1 ring-[#0000FF]/40'
                            : isDark
                            ? 'border-white/[0.08] bg-[#15161B] hover:border-white/20'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold">{tier.planName}</span>
                          {isCurrent && <Check className="h-3.5 w-3.5 text-[#0000FF]" />}
                        </div>
                        <div className="mt-1 text-sm font-extrabold text-[#0000FF]">
                          {isAr ? `حتى ${tier.seatLimit} مستخدم` : `Up to ${tier.seatLimit} users`}
                        </div>
                        <div className={`mt-0.5 text-[11px] ${mutedText}`}>
                          {isAr ? tier.priceLabelAr : tier.priceLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Auto-Renewal Row */}
            <div
              className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-4 py-3.5 ${innerSurface}`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${iconBox}`}
                >
                  <RefreshCw className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-[13px] font-bold">
                    {isAr ? 'التجديد التلقائي' : 'Auto-renewal'}
                  </div>
                  <div className={`mt-0.5 text-[11px] ${mutedText}`}>
                    {isAr
                      ? 'تجديد اشتراكك تلقائيًا في نهاية كل فترة فوترة'
                      : 'Automatically renew when the billing cycle ends'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className={`text-xs font-semibold ${mutedText}`}>
                  {subscription.autoRenew
                    ? isAr
                      ? 'مفعّل'
                      : 'On'
                    : isAr
                    ? 'متوقف'
                    : 'Off'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={subscription.autoRenew}
                  disabled={subscription.status === 'cancelled'}
                  onClick={handleToggleAutoRenew}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    subscription.autoRenew
                      ? 'bg-[#0000FF]'
                      : isDark
                      ? 'bg-white/15'
                      : 'bg-slate-300'
                  }`}
                  title={isAr ? 'تبديل التجديد التلقائي' : 'Toggle auto-renewal'}
                >
                  <span
                    className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
                      subscription.autoRenew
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
            </div>

            {/* Cancel / Resume Row */}
            <div
              className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-4 py-3.5 ${innerSurface}`}
            >
              <div>
                <div className="text-[13px] font-bold">
                  {subscription.status === 'cancelled'
                    ? isAr
                      ? 'إعادة تفعيل الاشتراك'
                      : 'Resume subscription'
                    : isAr
                    ? 'إلغاء الاشتراك'
                    : 'Cancel subscription'}
                </div>
                <div className={`mt-0.5 text-[11px] ${mutedText}`}>
                  {subscription.status === 'cancelled'
                    ? isAr
                      ? `سيظل اشتراكك فعالاً حتى ${formattedExpiry}`
                      : `Your plan remains active until ${formattedExpiry}`
                    : isAr
                    ? 'إيقاف اشتراكك بنهاية الفترة الحالية بدون خصم إضافي'
                    : 'End your subscription at the close of the current period'}
                </div>
              </div>

              {subscription.status === 'cancelled' ? (
                <button
                  type="button"
                  onClick={handleResumeSubscription}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0000FF] px-4 text-xs font-bold text-white shadow-sm shadow-[#0000FF]/25 transition hover:bg-[#0000D6]"
                >
                  {isAr ? 'إعادة التفعيل' : 'Resume Plan'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setCancelModalOpen(true)}
                  className={`inline-flex h-9 items-center rounded-xl border px-4 text-xs font-bold transition ${
                    isDark
                      ? 'border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.08]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {isAr ? 'إلغاء الاشتراك' : 'Cancel Plan'}
                </button>
              )}
            </div>
          </div>
        </section>
        )}

        {/* ==================== 4. DANGER ZONE (Hidden for company employees) ==================== */}
        {!isCompanyMember && (
          <section
            className={`overflow-hidden rounded-2xl border ${
              isDark
                ? 'border-rose-500/25 bg-rose-500/[0.04]'
                : 'border-rose-200/90 bg-rose-50/40'
            }`}
          >
            <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3.5">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    isDark
                      ? 'bg-rose-500/15 text-rose-400'
                      : 'bg-rose-100 text-rose-600'
                  }`}
                >
                  <ShieldAlert className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-rose-500">
                    {isAr ? 'حذف الحساب نهائيًا' : 'Delete Account'}
                  </h3>
                  <p className={`mt-0.5 text-xs leading-relaxed ${mutedText}`}>
                    {isAr
                      ? 'سيؤدي هذا إلى حذف حسابك وتوقيعاتك المحفوظة نهائيًا ولا يمكن التراجع عنه.'
                      : 'Permanently delete your account and all saved signature data. This cannot be undone.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmText('');
                  setDeleteModalOpen(true);
                }}
                className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-4 text-xs font-bold transition ${
                  isDark
                    ? 'border-rose-500/35 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                    : 'border-rose-200 bg-white text-rose-600 hover:bg-rose-600 hover:text-white'
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{isAr ? 'حذف الحساب' : 'Delete Account'}</span>
              </button>
            </div>
          </section>
        )}
      </div>

      {/* ==================== CANCEL SUBSCRIPTION MODAL ==================== */}
      {cancelModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setCancelModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`anim-alert-enter w-full max-w-sm rounded-3xl border p-6 shadow-2xl ${
              isDark
                ? 'border-white/10 bg-[#14151B] text-white'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
              <CreditCard className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-extrabold">
              {isAr ? 'إلغاء الاشتراك؟' : 'Cancel subscription?'}
            </h3>
            <p className={`mt-1.5 text-xs leading-relaxed ${mutedText}`}>
              {isAr
                ? `سيتوقف التجديد التلقائي فورًا وتستمر خطتك نشطة حتى ${formattedExpiry}.`
                : `Auto-renewal will stop immediately and your plan remains active until ${formattedExpiry}.`}
            </p>
            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelModalOpen(false)}
                className={`h-9 rounded-xl border px-4 text-xs font-bold transition ${
                  isDark
                    ? 'border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {isAr ? 'تراجع' : 'Keep Plan'}
              </button>
              <button
                type="button"
                onClick={handleConfirmCancelSubscription}
                className="h-9 rounded-xl bg-[#0000FF] px-4 text-xs font-bold text-white shadow-sm shadow-[#0000FF]/25 transition hover:bg-[#0000D6]"
              >
                {isAr ? 'تأكيد الإلغاء' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== DELETE ACCOUNT MODAL ==================== */}
      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => !isDeleting && setDeleteModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`anim-alert-enter w-full max-w-sm rounded-3xl border p-6 shadow-2xl ${
              isDark
                ? 'border-white/10 bg-[#14151B] text-white'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-500">
              <Trash2 className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-extrabold">
              {isAr ? 'حذف الحساب نهائيًا' : 'Delete account permanently'}
            </h3>
            <p className={`mt-1.5 text-xs leading-relaxed ${mutedText}`}>
              {isAr
                ? 'لا يمكن التراجع عن هذا الإجراء. اكتب DELETE للتأكيد:'
                : 'This action cannot be undone. Type DELETE to confirm:'}
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              dir="ltr"
              className={`mt-3 h-10 w-full rounded-xl border px-3.5 text-xs font-bold outline-none transition ${inlineInputClass}`}
            />
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteModalOpen(false)}
                className={`h-9 rounded-xl border px-4 text-xs font-bold transition ${
                  isDark
                    ? 'border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE' || isDeleting}
                onClick={handleConfirmDeleteAccount}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isAr ? 'تأكيد الحذف' : 'Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
