import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Check, X, Loader2 } from 'lucide-react';
import type { AuthUser, UserSubscription } from '../types/signature';
import { updateSupabaseUserProfile } from '../utils/supabaseAuth';

interface SettingsPanelProps {
  user: AuthUser | null;
  avatarSrc: string;
  isDark: boolean;
  isAr: boolean;
  onUpdateUser: (updated: AuthUser) => void;
  onDeleteAccount: () => Promise<void> | void;
  onNotify: (message: string) => void;
}

type EditableField = 'fullName' | 'username' | 'email' | null;

function getDefaultExpiryIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString();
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
  return {
    planName: 'Pro Studio',
    priceLabel: '$12 / month',
    billingCycle: 'monthly',
    expiresAt: getDefaultExpiryIso(),
    autoRenew: true,
    status: 'active',
  };
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  user,
  isDark,
  isAr,
  onUpdateUser,
  onDeleteAccount,
  onNotify,
}) => {
  const currentFullName = user
    ? `${user.firstName} ${user.lastName}`.trim()
    : 'Damir S.';
  const currentEmail = user?.email || 'damirsch.dev@gmail.com';
  const currentUsername = deriveUsername(user);
  const subscription = useMemo(() => getDefaultSubscription(user), [user]);

  const [editingField, setEditingField] = useState<EditableField>(null);
  const [draftValue, setDraftValue] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Confirmation modals
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setEditingField(null);
  }, [user?.id, user?.email]);

  const formattedExpiry = useMemo(() => {
    const date = new Date(subscription.expiresAt);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  }, [subscription.expiresAt, isAr]);

  const startEditing = (field: Exclude<EditableField, null>, initialValue: string) => {
    setEditingField(field);
    setDraftValue(initialValue);
  };

  const cancelEditing = () => {
    setEditingField(null);
    setDraftValue('');
  };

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
      subscription,
      ...overrides,
    };
  };

  const saveField = async () => {
    if (!editingField) return;
    const cleaned = draftValue.trim();
    if (!cleaned) {
      cancelEditing();
      return;
    }

    setIsSaving(true);
    try {
      let nextUser: AuthUser;
      if (editingField === 'fullName') {
        const parts = cleaned.split(/\s+/).filter(Boolean);
        nextUser = buildNextUser({
          firstName: parts[0] || 'User',
          lastName: parts.slice(1).join(' '),
        });
      } else if (editingField === 'username') {
        const handle = cleaned.replace(/^@+/, '').replace(/\s+/g, '').toLowerCase();
        nextUser = buildNextUser({ username: handle || currentUsername });
      } else {
        nextUser = buildNextUser({ email: cleaned });
      }

      await updateSupabaseUserProfile({
        firstName: nextUser.firstName,
        lastName: nextUser.lastName,
        username: nextUser.username || currentUsername,
      }).catch(() => {
        // Local update still succeeds even if Supabase isn't connected
      });

      onUpdateUser(nextUser);
      setEditingField(null);
      onNotify(isAr ? 'تم حفظ التعديل' : 'Saved');
    } finally {
      setIsSaving(false);
    }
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

  // Minimal flat palette inspired by clean account settings UI
  const pageBg = isDark ? 'bg-[#090A0D] text-[#F2F3F5]' : 'bg-white text-slate-900';
  const divider = isDark ? 'border-white/[0.09]' : 'border-slate-200/90';
  const mutedText = isDark ? 'text-[#8E909B]' : 'text-slate-500';
  const valueText = isDark ? 'text-[#E4E6EB]' : 'text-slate-800';
  const editBtnClass = isDark
    ? 'text-[#8E909B] hover:text-white hover:bg-white/[0.06]'
    : 'text-slate-400 hover:text-slate-900 hover:bg-slate-100';
  const inlineInputClass = isDark
    ? 'border-white/20 bg-[#14151B] text-white focus:border-white/45'
    : 'border-slate-300 bg-slate-50 text-slate-900 focus:border-slate-900 focus:bg-white';

  const renderEditableRow = (opts: {
    field: Exclude<EditableField, null>;
    title: string;
    subtitle: string;
    displayValue: string;
    rawValue: string;
    ltr?: boolean;
  }) => {
    const isEditing = editingField === opts.field;
    return (
      <div className={`flex flex-wrap items-center justify-between gap-4 border-b py-5 ${divider}`}>
        <div className="min-w-[180px]">
          <div className="text-[14px] font-semibold">{opts.title}</div>
          <div className={`mt-1 text-[13px] ${mutedText}`}>{opts.subtitle}</div>
        </div>

        <div className="flex items-center gap-2.5">
          {isEditing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void saveField();
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type={opts.field === 'email' ? 'email' : 'text'}
                value={draftValue}
                onChange={(e) => setDraftValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') cancelEditing();
                }}
                dir={opts.ltr ? 'ltr' : undefined}
                autoFocus
                className={`w-52 rounded-lg border px-3 py-1.5 text-[13px] outline-none transition sm:w-60 ${inlineInputClass}`}
              />
              <button
                type="submit"
                disabled={isSaving}
                className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                  isDark
                    ? 'bg-white text-black hover:bg-zinc-200'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
                title={isAr ? 'حفظ' : 'Save'}
              >
                {isSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={cancelEditing}
                className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${editBtnClass}`}
                title={isAr ? 'إلغاء' : 'Cancel'}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </form>
          ) : (
            <>
              <span
                dir={opts.ltr ? 'ltr' : undefined}
                className={`text-[14px] ${valueText}`}
              >
                {opts.displayValue}
              </span>
              <button
                type="button"
                onClick={() => startEditing(opts.field, opts.rawValue)}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${editBtnClass}`}
                title={isAr ? 'تعديل' : 'Edit'}
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={`min-h-0 flex-1 overflow-y-auto px-6 py-8 sm:px-12 ${pageBg}`}>
      <div className="mx-auto max-w-3xl pb-12">
        {/* Page Header */}
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight">
            {isAr ? 'الحساب' : 'Account'}
          </h2>
          <p className={`mt-1.5 text-[14px] ${mutedText}`}>
            {isAr ? 'مراجعة تفاصيل حسابك' : 'Review your account details'}
          </p>
        </div>

        {/* Section Heading: Details */}
        <div className={`border-b pb-3 text-[14px] font-semibold ${divider}`}>
          {isAr ? 'التفاصيل' : 'Details'}
        </div>

        {/* 1. Name */}
        {renderEditableRow({
          field: 'fullName',
          title: isAr ? 'الاسم' : 'Name',
          subtitle: isAr ? 'الاسم المرتبط بحسابك' : 'The name associated with your account',
          displayValue: currentFullName,
          rawValue: currentFullName,
        })}

        {/* 2. Username */}
        {renderEditableRow({
          field: 'username',
          title: isAr ? 'اسم المستخدم' : 'Username',
          subtitle: isAr
            ? 'معرّفك الفريد على CustomEsign'
            : 'Your unique handle on CustomEsign',
          displayValue: `@${currentUsername}`,
          rawValue: currentUsername,
          ltr: true,
        })}

        {/* 3. Email */}
        {renderEditableRow({
          field: 'email',
          title: isAr ? 'البريد الإلكتروني' : 'Email',
          subtitle: isAr
            ? 'عنوان البريد الإلكتروني المرتبط بحسابك'
            : 'The email address associated with your account',
          displayValue: currentEmail,
          rawValue: currentEmail,
          ltr: true,
        })}

        {/* 4. Current Plan */}
        <div className={`flex flex-wrap items-center justify-between gap-4 border-b py-5 ${divider}`}>
          <div>
            <div className="text-[14px] font-semibold">{isAr ? 'الخطة' : 'Plan'}</div>
            <div className={`mt-1 text-[13px] ${mutedText}`}>
              {isAr
                ? 'الخطة الخاصة بمساحة العمل الحالية لديك'
                : 'Your current workspace plan'}
            </div>
          </div>
          <div className="text-end">
            <span className={`text-[14px] ${valueText}`}>
              {subscription.planName}
            </span>
            {subscription.status === 'cancelled' && (
              <span className={`ms-2 text-[12px] ${mutedText}`}>
                ({isAr ? 'ملغاة' : 'Cancelled'})
              </span>
            )}
          </div>
        </div>

        {/* 5. Plan Expiry Date */}
        <div className={`flex flex-wrap items-center justify-between gap-4 border-b py-5 ${divider}`}>
          <div>
            <div className="text-[14px] font-semibold">
              {isAr ? 'تاريخ الانتهاء' : 'Plan expiry'}
            </div>
            <div className={`mt-1 text-[13px] ${mutedText}`}>
              {subscription.autoRenew && subscription.status === 'active'
                ? isAr
                  ? 'موعد التجديد القادم لخطتك الحالية'
                  : 'Next renewal date for your current plan'
                : isAr
                ? 'موعد انتهاء خطتك الحالية'
                : 'When your current plan expires'}
            </div>
          </div>
          <span className={`text-[14px] ${valueText}`}>{formattedExpiry}</span>
        </div>

        {/* 6. Auto-Renewal */}
        <div className={`flex flex-wrap items-center justify-between gap-4 border-b py-5 ${divider}`}>
          <div>
            <div className="text-[14px] font-semibold">
              {isAr ? 'التجديد التلقائي' : 'Auto-renewal'}
            </div>
            <div className={`mt-1 text-[13px] ${mutedText}`}>
              {isAr
                ? 'تجديد الاشتراك تلقائياً عند انتهاء الفترة'
                : 'Automatically renew when the billing period ends'}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className={`text-[13px] ${mutedText}`}>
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
              className={`relative inline-flex h-5.5 w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                subscription.autoRenew
                  ? isDark
                    ? 'bg-white'
                    : 'bg-slate-900'
                  : isDark
                  ? 'bg-white/15'
                  : 'bg-slate-200'
              }`}
              title={isAr ? 'تبديل التجديد التلقائي' : 'Toggle auto-renewal'}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
                  subscription.autoRenew
                    ? `${isDark ? 'bg-black' : 'bg-white'} ${
                        isAr ? '-translate-x-5' : 'translate-x-5'
                      }`
                    : `${isDark ? 'bg-zinc-300' : 'bg-white'} ${
                        isAr ? '-translate-x-1' : 'translate-x-1'
                      }`
                }`}
              />
            </button>
          </div>
        </div>

        {/* 7. Cancel / Resume Subscription */}
        <div className={`flex flex-wrap items-center justify-between gap-4 border-b py-5 ${divider}`}>
          <div>
            <div className="text-[14px] font-semibold">
              {isAr ? 'إلغاء الاشتراك' : 'Cancel subscription'}
            </div>
            <div className={`mt-1 text-[13px] ${mutedText}`}>
              {subscription.status === 'cancelled'
                ? isAr
                  ? `سيظل اشتراكك فعالاً حتى ${formattedExpiry}`
                  : `Your plan remains active until ${formattedExpiry}`
                : isAr
                ? 'إيقاف اشتراكك بنهاية الفترة الحالية'
                : 'End your subscription at the end of the current period'}
            </div>
          </div>

          {subscription.status === 'cancelled' ? (
            <button
              type="button"
              onClick={handleResumeSubscription}
              className={`rounded-full border px-4 py-1.5 text-[13px] font-medium transition ${
                isDark
                  ? 'border-white/15 text-white hover:bg-white/[0.08]'
                  : 'border-slate-300 text-slate-900 hover:bg-slate-100'
              }`}
            >
              {isAr ? 'إعادة التفعيل' : 'Resume'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCancelModalOpen(true)}
              className={`rounded-full border px-4 py-1.5 text-[13px] font-medium transition ${
                isDark
                  ? 'border-white/15 text-[#E4E6EB] hover:bg-white/[0.07]'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {isAr ? 'إلغاء الاشتراك' : 'Cancel'}
            </button>
          )}
        </div>

        {/* 8. Delete Account (Bottom — spacious separation like screenshot) */}
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 pt-2">
          <div>
            <div className="text-[14px] font-semibold">
              {isAr ? 'حذف الحساب' : 'Delete account'}
            </div>
            <div className={`mt-1 text-[13px] ${mutedText}`}>
              {isAr
                ? 'حذف حسابك وبياناته نهائياً'
                : 'Permanently delete your account and data'}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setDeleteConfirmText('');
              setDeleteModalOpen(true);
            }}
            className={`rounded-full px-5 py-1.5 text-[13px] font-medium transition ${
              isDark
                ? 'bg-[#3A1619] text-[#F87171] hover:bg-[#4C1D21]'
                : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
            }`}
          >
            {isAr ? 'حذف' : 'Delete'}
          </button>
        </div>
      </div>

      {/* Minimal Cancel Subscription Confirmation Modal */}
      {cancelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div
            className={`anim-alert-enter w-full max-w-sm rounded-2xl border p-6 shadow-2xl ${
              isDark
                ? 'border-white/10 bg-[#141519] text-white'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <h3 className="text-base font-semibold">
              {isAr ? 'إلغاء الاشتراك؟' : 'Cancel subscription?'}
            </h3>
            <p className={`mt-2 text-[13px] leading-relaxed ${mutedText}`}>
              {isAr
                ? `سيتوقف التجديد التلقائي فوراً وتستمر خطتك حتى ${formattedExpiry}.`
                : `Auto-renewal will stop immediately and your plan stays active until ${formattedExpiry}.`}
            </p>
            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelModalOpen(false)}
                className={`rounded-full border px-4 py-1.5 text-[13px] font-medium transition ${
                  isDark
                    ? 'border-white/15 text-zinc-300 hover:bg-white/[0.06]'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {isAr ? 'تراجع' : 'Keep plan'}
              </button>
              <button
                type="button"
                onClick={handleConfirmCancelSubscription}
                className={`rounded-full px-4 py-1.5 text-[13px] font-medium transition ${
                  isDark
                    ? 'bg-white text-black hover:bg-zinc-200'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                {isAr ? 'تأكيد الإلغاء' : 'Confirm cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Minimal Delete Account Confirmation Modal */}
      {deleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div
            className={`anim-alert-enter w-full max-w-sm rounded-2xl border p-6 shadow-2xl ${
              isDark
                ? 'border-white/10 bg-[#141519] text-white'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <h3 className="text-base font-semibold">
              {isAr ? 'حذف الحساب نهائياً' : 'Delete account permanently'}
            </h3>
            <p className={`mt-2 text-[13px] leading-relaxed ${mutedText}`}>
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
              className={`mt-3 w-full rounded-xl border px-3.5 py-2 text-sm outline-none transition ${inlineInputClass}`}
            />
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteModalOpen(false)}
                className={`rounded-full border px-4 py-1.5 text-[13px] font-medium transition ${
                  isDark
                    ? 'border-white/15 text-zinc-300 hover:bg-white/[0.06]'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE' || isDeleting}
                onClick={handleConfirmDeleteAccount}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#3A1619] px-4 py-1.5 text-[13px] font-medium text-[#F87171] transition hover:bg-[#4C1D21] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isAr ? 'حذف' : 'Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
