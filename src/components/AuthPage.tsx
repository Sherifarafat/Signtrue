import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  Check,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  X,
  Loader2,
  Mail,
  KeyRound,
  ArrowLeft,
  RefreshCw,
  User,
  Building2,
} from 'lucide-react';
import type {
  AccountType,
  AuthMode,
  AuthUser,
  CompanyUser,
  Language,
  ThemeMode,
} from '../types/signature';
import {
  COMPANY_PLAN_TIERS,
  getCompanyPlanByName,
  savePendingSignupSelection,
} from '../utils/userProfilesDb';
import {
  formatSupabaseAuthError,
  isSupabaseAuthConfigured,
  sendMagicLink,
  sendPasswordResetEmail,
  signInWithEmailPassword,
  signInWithOAuthProvider,
  signUpWithEmailPassword,
  updateUserPassword,
  type SupportedOAuthProvider,
} from '../utils/supabaseAuth';

interface AuthPageProps {
  lang: Language;
  setLang: (l: Language) => void;
  mode: AuthMode;
  setMode: (m: AuthMode) => void;
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  onBack: () => void;
  onAuthSuccess: (user: AuthUser) => void;
  isPasswordRecovery?: boolean;
  onPasswordResetComplete?: () => void;
  inviteInfo?: CompanyUser | null;
}

interface FieldErrors {
  firstName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  workspaceName?: string;
}

type LoginMethod = 'password' | 'magic-link';

type InboxPendingState = {
  kind: 'magic-link' | 'signup-confirm';
  email: string;
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const GoogleIcon = () => (
  <svg className="h-4.5 w-4.5" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 5.04c1.9 0 3.51.64 4.82 1.89l3.6-3.6C18.23 1.29 15.39 0 12 0 7.31 0 3.25 2.69 1.27 6.61l4.2 3.26C6.46 6.99 9.01 5.04 12 5.04z"
    />
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.87 3c2.26-2.09 3.55-5.17 3.55-8.82z"
    />
    <path
      fill="#FBBC05"
      d="M5.47 14.13a7.17 7.17 0 0 1 0-4.26l-4.2-3.26a12.01 12.01 0 0 0 0 10.78l4.2-3.26z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.87-3c-1.08.72-2.45 1.16-4.06 1.16-2.99 0-5.54-1.95-6.53-4.63l-4.2 3.26C3.25 21.31 7.31 24 12 24z"
    />
  </svg>
);

export const AuthPage: React.FC<AuthPageProps> = ({
  lang,
  mode,
  setMode,
  theme,
  onBack,
  onAuthSuccess,
  isPasswordRecovery = false,
  onPasswordResetComplete,
  inviteInfo = null,
}) => {
  const isDark = theme === 'dark';
  const isAr = lang === 'ar';
  const supabaseReady = isSupabaseAuthConfigured();

  // Onboarding step (1, 2, 3) for Sign Up flow
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loginMethod, setLoginMethod] = useState<LoginMethod>('password');
  const [accountType, setAccountType] = useState<AccountType>('solo');
  const [companyPlanName, setCompanyPlanName] = useState<
    'Company Starter' | 'Company Business' | 'Company Enterprise'
  >('Company Business');

  // Form state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Step 2 & 3 state
  const [workspaceName, setWorkspaceName] = useState('');
  const [jobTitle, setJobTitle] = useState('');

  // Async & status states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<SupportedOAuthProvider | null>(null);
  const [isResetSending, setIsResetSending] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [inboxPending, setInboxPending] = useState<InboxPendingState | null>(null);

  // Inline field errors + shake key + floating toast
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [shakeTick, setShakeTick] = useState(0);
  const [toast, setToast] = useState<{ type: 'info' | 'success'; text: string } | null>(null);

  // Pre-fill email & company info when arriving via a company invite link (?invite=...)
  useEffect(() => {
    if (!inviteInfo) return;
    setEmail((prev) => prev || inviteInfo.email);
    const parts = inviteInfo.fullName.trim().split(/\s+/).filter(Boolean);
    if (parts[0]) setFirstName((prev) => prev || parts[0]);
    if (parts.length > 1) setLastName((prev) => prev || parts.slice(1).join(' '));
    if (inviteInfo.companyName) setWorkspaceName((prev) => prev || inviteInfo.companyName);
    if (mode === 'login') {
      setLoginMethod('magic-link');
    }
  }, [inviteInfo, mode]);

  const isBusy = isSubmitting || oauthLoading !== null || isResetSending;

  const showToast = (type: 'info' | 'success', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const clearFieldError = (field: keyof FieldErrors) => {
    if (authError) setAuthError(null);
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const steps = isAr
    ? [
        { num: 1 as const, label: 'أنشئ حسابك الشخصي' },
        { num: 2 as const, label: 'جهّز مساحة العمل' },
        { num: 3 as const, label: 'أكمل ملفك المهني' },
      ]
    : [
        { num: 1 as const, label: 'Sign up your account' },
        { num: 2 as const, label: 'Set up your workspace' },
        { num: 3 as const, label: 'Set up your profile' },
      ];

  const handleOAuth = async (provider: SupportedOAuthProvider) => {
    if (isBusy) return;
    if (mode === 'signup') {
      savePendingSignupSelection(
        accountType,
        accountType === 'company' ? companyPlanName : 'Solo Creator'
      );
    }
    setAuthError(null);
    setFieldErrors({});
    setOauthLoading(provider);
    try {
      await signInWithOAuthProvider(provider);
      // Browser will redirect to Google OAuth screen
    } catch (err) {
      setAuthError(formatSupabaseAuthError(err, isAr));
      setOauthLoading(null);
    }
  };

  const handleForgotPassword = async () => {
    if (isBusy) return;
    setAuthError(null);
    const trimmed = email.trim();
    if (!trimmed) {
      setFieldErrors({
        email: isAr
          ? 'اكتب بريدك الإلكتروني أولاً لإرسال رابط استعادة كلمة المرور.'
          : 'Enter your email address first to receive a password reset link.',
      });
      setShakeTick((k) => k + 1);
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      setFieldErrors({
        email: isAr
          ? 'صيغة البريد الإلكتروني غير صحيحة.'
          : 'Please enter a valid email address.',
      });
      setShakeTick((k) => k + 1);
      return;
    }

    setIsResetSending(true);
    try {
      await sendPasswordResetEmail(trimmed);
      showToast(
        'success',
        isAr
          ? 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.'
          : 'Password reset link sent! Check your email inbox.'
      );
    } catch (err) {
      setAuthError(formatSupabaseAuthError(err, isAr));
    } finally {
      setIsResetSending(false);
    }
  };

  const handleResendInboxEmail = async () => {
    if (!inboxPending || isResending) return;
    setIsResending(true);
    setAuthError(null);
    try {
      await sendMagicLink(inboxPending.email);
      showToast(
        'success',
        isAr
          ? 'تمت إعادة إرسال الرابط إلى بريدك الإلكتروني.'
          : 'A fresh link has been sent to your email.'
      );
    } catch (err) {
      setAuthError(formatSupabaseAuthError(err, isAr));
    } finally {
      setIsResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setAuthError(null);
    const errors: FieldErrors = {};

    // Password Recovery Mode (after clicking reset link in email)
    if (isPasswordRecovery) {
      if (password.length < 8) {
        errors.password = isAr
          ? 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.'
          : 'New password must be at least 8 characters.';
      }
      if (password !== confirmPassword) {
        errors.confirmPassword = isAr
          ? 'كلمتا المرور غير متطابقتين.'
          : 'Passwords do not match.';
      }
      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors);
        setShakeTick((k) => k + 1);
        return;
      }
      setIsSubmitting(true);
      try {
        await updateUserPassword(password);
        showToast(
          'success',
          isAr
            ? 'تم تحديث كلمة المرور بنجاح!'
            : 'Your password has been updated successfully!'
        );
        setPassword('');
        setConfirmPassword('');
        onPasswordResetComplete?.();
      } catch (err) {
        setAuthError(formatSupabaseAuthError(err, isAr));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Login Flow (Password OR Magic Link)
    if (mode === 'login') {
      if (!email.trim()) {
        errors.email = isAr ? 'يرجى كتابة بريدك الإلكتروني.' : 'Please enter your email address.';
      } else if (!EMAIL_REGEX.test(email.trim())) {
        errors.email = isAr
          ? 'صيغة البريد الإلكتروني غير صحيحة (مثال: name@domain.com).'
          : 'Enter a valid email like name@domain.com.';
      }

      if (loginMethod === 'password' && !password.trim()) {
        errors.password = isAr ? 'يرجى إدخال كلمة المرور.' : 'Please enter your password.';
      }

      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors);
        setShakeTick((k) => k + 1);
        return;
      }

      setIsSubmitting(true);
      try {
        if (loginMethod === 'magic-link') {
          await sendMagicLink(email.trim());
          setInboxPending({ kind: 'magic-link', email: email.trim() });
        } else {
          const loggedInUser = await signInWithEmailPassword(email.trim(), password);
          onAuthSuccess(loggedInUser);
        }
      } catch (err) {
        setAuthError(formatSupabaseAuthError(err, isAr));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Sign up 3-step flow
    if (step === 1) {
      if (!firstName.trim()) {
        errors.firstName = isAr ? 'الاسم الأول مطلوب.' : 'First name is required.';
      }
      if (!email.trim()) {
        errors.email = isAr ? 'يرجى كتابة البريد الإلكتروني.' : 'Email address is required.';
      } else if (!EMAIL_REGEX.test(email.trim())) {
        errors.email = isAr
          ? 'تأكد من كتابة بريد إلكتروني صحيح.'
          : 'Please enter a valid email address.';
      }
      if (password.length < 8) {
        errors.password = isAr
          ? 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.'
          : 'Use at least 8 characters for your password.';
      }

      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors);
        setShakeTick((k) => k + 1);
        return;
      }

      setFieldErrors({});
      setStep(2);
      return;
    }

    if (step === 2) {
      if (accountType === 'company' && !workspaceName.trim()) {
        setFieldErrors({
          workspaceName: isAr ? 'أدخل اسم الشركة.' : 'Enter your company name.',
        });
        setShakeTick((k) => k + 1);
        return;
      }
      setFieldErrors({});
      setStep(3);
      return;
    }

    // Step 3: Create real Supabase account with full metadata + DB user_profile
    setIsSubmitting(true);
    try {
      const selectedTier = getCompanyPlanByName(companyPlanName);
      const result = await signUpWithEmailPassword({
        email: email.trim(),
        password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        workspaceName:
          workspaceName.trim() ||
          (accountType === 'solo' ? `${firstName.trim()} Studio` : 'My Company'),
        teamSize: accountType === 'solo' ? 'Solo' : `${selectedTier.seatLimit} seats`,
        role:
          jobTitle.trim() || (accountType === 'solo' ? 'Creator' : 'Company Admin'),
        accountType,
        planName: accountType === 'company' ? selectedTier.planName : 'Solo Creator',
        userSeatLimit: accountType === 'company' ? selectedTier.seatLimit : 0,
      });

      if (result.needsEmailConfirmation) {
        setInboxPending({ kind: 'signup-confirm', email: email.trim() });
      } else if (result.user) {
        onAuthSuccess(result.user);
      }
    } catch (err) {
      setAuthError(formatSupabaseAuthError(err, isAr));
    } finally {
      setIsSubmitting(false);
    }
  };

  const getInputClass = (hasError?: boolean) => {
    if (hasError) {
      return isDark
        ? 'bg-[#1A1217] border-rose-500/70 text-white placeholder-[#7A636E] ring-2 ring-rose-500/20 focus:border-rose-400'
        : 'bg-rose-50/40 border-rose-400 text-slate-950 placeholder-slate-400 ring-2 ring-rose-500/15 focus:border-rose-500';
    }
    return isDark
      ? 'bg-[#141418] border-[#23232A] text-white placeholder-[#686874] focus:border-purple-500/80 focus:bg-[#18181E] focus:ring-2 focus:ring-purple-500/20'
      : 'bg-[#F4F4F8] border-[#E4E4EE] text-slate-950 placeholder-slate-400 focus:border-purple-600 focus:bg-white focus:ring-2 focus:ring-purple-500/15';
  };

  const renderFieldAlert = (message?: string) => {
    if (!message) return null;
    return (
      <div
        role="alert"
        className={`anim-alert-enter mt-2 inline-flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
          isDark
            ? 'border-rose-500/25 bg-rose-500/[0.10] text-rose-200 backdrop-blur-sm'
            : 'border-rose-200 bg-rose-50 text-rose-700'
        }`}
      >
        <span
          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
            isDark ? 'bg-rose-500/25 text-rose-300' : 'bg-rose-100 text-rose-600'
          }`}
        >
          <AlertCircle className="h-3 w-3" />
        </span>
        <span>{message}</span>
      </div>
    );
  };

  const labelBase = isDark ? 'text-[#D8D8E2]' : 'text-slate-700';

  return (
    <div
      className={`relative flex min-h-screen items-center justify-center px-4 py-8 transition-colors duration-300 sm:px-8 lg:px-10 ${
        isDark ? 'bg-[#141821]' : 'bg-[#EDF0FF]'
      }`}
    >
      {/* Floating Modern Toast */}
      {toast && (
        <div className="anim-alert-enter fixed bottom-6 left-1/2 z-40 -translate-x-1/2">
          <div
            className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-2xl backdrop-blur-xl ${
              isDark
                ? 'border-purple-400/25 bg-[#0B0E1A]/95 text-white'
                : 'border-purple-200 bg-white/95 text-slate-900'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ms-1 opacity-60 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== ENLARGED CENTERED SPLIT CARD ==================== */}
      <div
        className={`relative grid w-full max-w-[1220px] grid-cols-1 overflow-hidden rounded-[28px] border transition-colors duration-300 lg:min-h-[760px] lg:grid-cols-12 ${
          isDark
            ? 'border-white/[0.08] bg-[#050507] shadow-[0_35px_100px_-15px_rgba(0,0,0,0.88)]'
            : 'border-purple-200/70 bg-white shadow-[0_35px_90px_-20px_rgba(0,0,255,0.16)]'
        }`}
      >
        {/* ==================== LEFT AURORA PANEL ==================== */}
        <div className="p-3.5 lg:col-span-6 lg:p-4">
          <div
            className={`relative flex h-full min-h-[360px] flex-col items-center justify-end overflow-hidden rounded-[22px] px-8 pb-14 pt-20 text-center transition-all duration-500 lg:min-h-full lg:pb-16 ${
              isDark ? 'auth-aurora-dark text-white' : 'auth-aurora-light text-slate-950'
            }`}
          >
            <div className="relative z-10 flex w-full max-w-[345px] flex-col items-center">
              {/* Brand Mark (click to return to landing) */}
              <button
                type="button"
                onClick={onBack}
                className="group flex items-center gap-2.5 transition opacity-95 hover:opacity-100"
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full border-[3.5px] transition group-hover:scale-105 ${
                    isDark ? 'border-white' : 'border-slate-950'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isDark ? 'bg-purple-200' : 'bg-purple-600'
                    }`}
                  />
                </span>
                <span className="text-[21px] font-bold tracking-tight">CustomEsignature</span>
              </button>

              <h2 className="mt-6 text-2xl font-bold tracking-tight sm:text-[30px]">
                {mode === 'signup' && !isPasswordRecovery
                  ? isAr
                    ? 'ابدأ رحلتك معنا'
                    : 'Get Started with Us'
                  : isAr
                  ? 'أهلاً بعودتك مجدداً'
                  : 'Welcome Back'}
              </h2>
              <p
                className={`mt-2.5 max-w-[290px] text-sm leading-relaxed ${
                  isDark ? 'text-white/70' : 'text-slate-600'
                }`}
              >
                {mode === 'signup' && !isPasswordRecovery
                  ? isAr
                    ? 'أكمل هذه الخطوات البسيطة لإنشاء حسابك وتصميم توقيعك المتحرك.'
                    : 'Complete these easy steps to register your account.'
                  : isAr
                  ? 'سجّل دخولك عبر Google أو البريد الإلكتروني لإدارة توقيعاتك.'
                  : 'Sign in with Google or Email to manage your animated signatures.'}
              </p>

              {/* 3 Stacked Onboarding Step Pills */}
              <div className="mt-9 w-full space-y-3">
                {steps.map((s) => {
                  const isActive =
                    mode === 'signup' && !isPasswordRecovery ? step === s.num : s.num === 1;
                  const isCompleted = mode === 'signup' && !isPasswordRecovery && step > s.num;

                  return (
                    <button
                      key={s.num}
                      type="button"
                      onClick={() => {
                        if (mode === 'signup' && !isPasswordRecovery && !inboxPending && s.num < step) {
                          setStep(s.num);
                        }
                      }}
                      className={`flex w-full items-center gap-3.5 rounded-xl px-5 py-4 text-start text-sm font-semibold transition-all duration-200 ${
                        isActive
                          ? isDark
                            ? 'bg-white text-[#0A0A0D] shadow-lg shadow-black/30'
                            : 'bg-[#0F0D18] text-white shadow-lg shadow-purple-900/20'
                          : isDark
                          ? 'border border-white/[0.06] bg-white/[0.08] text-white/75 backdrop-blur-md hover:bg-white/[0.12]'
                          : 'border border-purple-200/80 bg-white/80 text-slate-600 backdrop-blur-md hover:bg-white'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          isActive
                            ? isDark
                              ? 'bg-[#0A0A0D] text-white'
                              : 'bg-white text-[#0F0D18]'
                            : isCompleted
                            ? 'bg-emerald-500 text-white'
                            : isDark
                            ? 'bg-white/15 text-white/80'
                            : 'bg-purple-100 text-purple-700'
                        }`}
                      >
                        {isCompleted ? <Check className="h-3.5 w-3.5" /> : s.num}
                      </span>
                      <span className="truncate">{s.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* ==================== RIGHT FORM PANEL ==================== */}
        <div
          className={`flex flex-col items-center justify-center px-7 py-12 sm:px-12 lg:col-span-6 lg:px-16 ${
            isDark ? 'bg-[#050507] text-white' : 'bg-white text-slate-950'
          }`}
        >
          <div className="w-full max-w-[440px]">
            {/* Check Your Inbox Confirmation Screen (Magic Link or Email Signup Confirmation) */}
            {inboxPending ? (
              <div className="text-center">
                <div
                  className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border ${
                    isDark
                      ? 'border-purple-500/30 bg-purple-500/15 text-purple-300'
                      : 'border-purple-200 bg-purple-50 text-purple-600'
                  }`}
                >
                  <Mail className="h-7 w-7" />
                </div>

                <h1 className="mt-6 text-[26px] font-bold tracking-tight sm:text-[30px]">
                  {isAr ? 'افتح بريدك الإلكتروني' : 'Check your inbox'}
                </h1>

                <p
                  className={`mt-3 text-sm leading-relaxed ${
                    isDark ? 'text-[#9A9AA8]' : 'text-slate-600'
                  }`}
                >
                  {inboxPending.kind === 'magic-link'
                    ? isAr
                      ? 'أرسلنا رابط تسجيل دخول سريع (بدون كلمة مرور) إلى:'
                      : 'We sent a one-click sign-in magic link to:'
                    : isAr
                    ? 'أرسلنا رابط تأكيد الحساب إلى:'
                    : 'We sent a confirmation link to activate your account:'}
                </p>

                <div
                  className={`mt-3 inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold ${
                    isDark
                      ? 'border-white/10 bg-white/[0.04] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-900'
                  }`}
                >
                  <span>{inboxPending.email}</span>
                </div>

                <p
                  className={`mt-4 text-xs leading-relaxed ${
                    isDark ? 'text-zinc-500' : 'text-slate-400'
                  }`}
                >
                  {isAr
                    ? 'اضغط على الرابط الموجود في الرسالة ليتم إدخالك تلقائياً إلى لوحة التحكم. تحقق أيضاً من مجلد Spam.'
                    : 'Click the link in the email to enter your dashboard automatically. Check Spam/Junk if you don’t see it.'}
                </p>

                {authError && (
                  <div
                    role="alert"
                    className={`mt-5 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-start text-xs font-medium ${
                      isDark
                        ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    }`}
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{authError}</span>
                  </div>
                )}

                <div className="mt-7 flex flex-col gap-3">
                  {inboxPending.kind === 'magic-link' && (
                    <button
                      type="button"
                      disabled={isResending}
                      onClick={handleResendInboxEmail}
                      className={`inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition disabled:opacity-60 ${
                        isDark
                          ? 'bg-white text-[#070709] hover:bg-neutral-200'
                          : 'bg-[#0B0D12] text-white hover:bg-purple-700'
                      }`}
                    >
                      {isResending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                      <span>{isAr ? 'إعادة إرسال الرابط' : 'Resend magic link'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setInboxPending(null);
                      setAuthError(null);
                    }}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border py-3 text-sm font-semibold transition ${
                      isDark
                        ? 'border-white/12 text-zinc-200 hover:bg-white/[0.05]'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>{isAr ? 'استخدام بريد إلكتروني آخر' : 'Use a different email'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="text-center">
                  <h1 className="text-[28px] font-bold tracking-tight sm:text-[32px]">
                    {isPasswordRecovery
                      ? isAr
                        ? 'تعيين كلمة مرور جديدة'
                        : 'Set New Password'
                      : mode === 'login'
                      ? isAr
                        ? 'تسجيل الدخول'
                        : 'Log In Account'
                      : step === 1
                      ? isAr
                        ? 'إنشاء حساب جديد'
                        : 'Sign Up Account'
                      : step === 2
                      ? isAr
                        ? 'إعداد مساحة العمل'
                        : 'Set Up Workspace'
                      : isAr
                      ? 'إعداد ملفك الشخصي'
                      : 'Complete Profile'}
                  </h1>
                  <p
                    className={`mt-2.5 text-sm ${
                      isDark ? 'text-[#8C8C98]' : 'text-slate-500'
                    }`}
                  >
                    {isPasswordRecovery
                      ? isAr
                        ? 'اختر كلمة مرور جديدة قوية لحسابك.'
                        : 'Choose a strong new password for your account.'
                      : mode === 'login'
                      ? loginMethod === 'magic-link'
                        ? isAr
                          ? 'سجّل دخولك بضغطة واحدة عبر رابط يُرسل لبريدك.'
                          : 'Sign in with a one-click link sent straight to your inbox.'
                        : isAr
                        ? 'أدخل بريدك الإلكتروني وكلمة المرور للمتابعة.'
                        : 'Enter your credentials to access your account.'
                      : step === 1
                      ? isAr
                        ? 'أدخل بياناتك الشخصية أو سجّل مباشرة بحساب Google.'
                        : 'Create your account with Google or Email.'
                      : step === 2
                      ? isAr
                        ? 'اختر اسم شركتك أو فريقك لتوحيد التوقيعات.'
                        : 'Name your team workspace for branded signatures.'
                      : isAr
                      ? 'أضف مسماك الوظيفي لنجهّز لك أول توقيع متحرك.'
                      : 'Tell us your role so we pre-fill your first animated signature.'}
                  </p>
                </div>

                {/* Company Invite Welcome Banner */}
                {inviteInfo && !isPasswordRecovery && (
                  <div
                    className={`mt-5 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs leading-relaxed ${
                      isDark
                        ? 'border-[#0000FF]/40 bg-[#0000FF]/12 text-blue-100'
                        : 'border-[#0000FF]/25 bg-[#0000FF]/5 text-slate-800'
                    }`}
                  >
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#0000FF]" />
                    <span>
                      {isAr
                        ? `تمت دعوتك من شركة ${inviteInfo.companyName || 'فريقك'} (@${inviteInfo.username}) لإنشاء توقيعك الرسمي. سجّل الدخول ببريدك ${inviteInfo.email} للمتابعة.`
                        : `Invited by ${inviteInfo.companyName || 'your company'} (@${inviteInfo.username}) to create your official signature. Sign in with ${inviteInfo.email} to continue.`}
                    </span>
                  </div>
                )}

                {/* Config Notice if .env.local keys are missing */}
                {!supabaseReady && (
                  <div
                    className={`mt-5 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs leading-relaxed ${
                      isDark
                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {isAr
                        ? 'مفاتيح Supabase غير مضافة بعد: أضف VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY في ملف .env.local ثم أعد تشغيل السيرفر.'
                        : 'Supabase env vars not detected yet: add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY to .env.local and restart Vite.'}
                    </span>
                  </div>
                )}

                {/* Global Auth Error Alert */}
                {authError && (
                  <div
                    role="alert"
                    className={`anim-alert-enter mt-5 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs font-medium leading-relaxed ${
                      isDark
                        ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    }`}
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{authError}</span>
                  </div>
                )}

                {/* Account Type Selector on Sign Up (Step 1): Solo vs Company */}
                {!isPasswordRecovery && mode === 'signup' && step === 1 && (
                  <div className="mt-6">
                    <div className={`mb-2 text-[12px] font-semibold ${labelBase}`}>
                      {isAr ? 'اختر نوع الحساب' : 'Choose your account type'}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setAccountType('solo')}
                        className={`group relative rounded-2xl border p-3.5 text-start transition-all ${
                          accountType === 'solo'
                            ? isDark
                              ? 'border-[#0000FF] bg-[#0000FF]/14 ring-1 ring-[#0000FF]/50'
                              : 'border-[#0000FF] bg-[#0000FF]/[0.06] ring-1 ring-[#0000FF]/35'
                            : isDark
                            ? 'border-white/[0.1] bg-[#141418] hover:border-white/20'
                            : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                              accountType === 'solo'
                                ? 'bg-[#0000FF] text-white'
                                : isDark
                                ? 'bg-white/[0.06] text-zinc-300'
                                : 'bg-white text-slate-600'
                            }`}
                          >
                            <User className="h-4 w-4" />
                          </span>
                          {accountType === 'solo' && (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0000FF] text-white">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <div className="mt-2.5 text-[13px] font-extrabold">
                          {isAr ? 'حساب سولو (Solo)' : 'Solo / Creator'}
                        </div>
                        <p
                          className={`mt-0.5 text-[11px] leading-snug ${
                            isDark ? 'text-zinc-400' : 'text-slate-500'
                          }`}
                        >
                          {isAr
                            ? 'للإنفلونسرز والأفراد — كل أدوات التوقيع بدون إدارة فريق'
                            : 'For influencers & individuals — full signature studio'}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAccountType('company')}
                        className={`group relative rounded-2xl border p-3.5 text-start transition-all ${
                          accountType === 'company'
                            ? isDark
                              ? 'border-[#0000FF] bg-[#0000FF]/14 ring-1 ring-[#0000FF]/50'
                              : 'border-[#0000FF] bg-[#0000FF]/[0.06] ring-1 ring-[#0000FF]/35'
                            : isDark
                            ? 'border-white/[0.1] bg-[#141418] hover:border-white/20'
                            : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                              accountType === 'company'
                                ? 'bg-[#0000FF] text-white'
                                : isDark
                                ? 'bg-white/[0.06] text-zinc-300'
                                : 'bg-white text-slate-600'
                            }`}
                          >
                            <Building2 className="h-4 w-4" />
                          </span>
                          {accountType === 'company' && (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0000FF] text-white">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <div className="mt-2.5 text-[13px] font-extrabold">
                          {isAr ? 'حساب شركة (Company)' : 'Company / Team'}
                        </div>
                        <p
                          className={`mt-0.5 text-[11px] leading-snug ${
                            isDark ? 'text-zinc-400' : 'text-slate-500'
                          }`}
                        >
                          {isAr
                            ? 'إدارة مستخدمي الشركة، تثبيت القالب، واستيراد Excel'
                            : 'Manage users, company templates & bulk Excel import'}
                        </p>
                      </button>
                    </div>
                  </div>
                )}

                {/* OAuth Button: Google */}
                {!isPasswordRecovery && (mode === 'login' || step === 1) && (
                  <>
                    <div className="mt-7">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleOAuth('google')}
                        className={`flex w-full items-center justify-center gap-2.5 rounded-xl border py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                          isDark
                            ? 'border-white/[0.12] bg-transparent text-white hover:border-white/25 hover:bg-white/[0.04]'
                            : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {oauthLoading === 'google' ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <GoogleIcon />
                        )}
                        <span>
                          {isAr ? 'المتابعة باستخدام Google' : 'Continue with Google'}
                        </span>
                      </button>
                    </div>

                    {/* Or Divider */}
                    <div className="my-6 flex items-center gap-3.5">
                      <div className={`h-px flex-1 ${isDark ? 'bg-white/[0.09]' : 'bg-slate-200'}`} />
                      <span
                        className={`text-xs font-medium ${
                          isDark ? 'text-zinc-500' : 'text-slate-400'
                        }`}
                      >
                        {isAr ? 'أو بالبريد الإلكتروني' : 'Or with Email'}
                      </span>
                      <div className={`h-px flex-1 ${isDark ? 'bg-white/[0.09]' : 'bg-slate-200'}`} />
                    </div>
                  </>
                )}

                {/* Login Method Toggle: Password vs Magic Link */}
                {!isPasswordRecovery && mode === 'login' && (
                  <div
                    className={`mb-5 grid grid-cols-2 gap-1 rounded-xl border p-1 ${
                      isDark
                        ? 'border-white/[0.08] bg-[#111116]'
                        : 'border-slate-200 bg-slate-100/80'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setLoginMethod('password');
                        setFieldErrors({});
                        setAuthError(null);
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                        loginMethod === 'password'
                          ? isDark
                            ? 'bg-white text-[#0A0A0D] shadow-sm'
                            : 'bg-white text-slate-950 shadow-sm'
                          : isDark
                          ? 'text-zinc-400 hover:text-white'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>{isAr ? 'كلمة المرور' : 'Password'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setLoginMethod('magic-link');
                        setFieldErrors({});
                        setAuthError(null);
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                        loginMethod === 'magic-link'
                          ? isDark
                            ? 'bg-white text-[#0A0A0D] shadow-sm'
                            : 'bg-white text-slate-950 shadow-sm'
                          : isDark
                          ? 'text-zinc-400 hover:text-white'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>{isAr ? 'رابط سريع (Magic Link)' : 'Magic Link'}</span>
                    </button>
                  </div>
                )}

                {/* Main Form */}
                <form onSubmit={handleSubmit} noValidate className="space-y-4.5">
                  {/* Password Recovery Fields */}
                  {isPasswordRecovery && (
                    <div className="mt-6 space-y-4">
                      <div
                        key={`rp1-${shakeTick}`}
                        className={fieldErrors.password ? 'anim-field-shake' : ''}
                      >
                        <label className={`mb-2 block text-[13px] font-medium ${labelBase}`}>
                          {isAr ? 'كلمة المرور الجديدة' : 'New Password'}
                        </label>
                        <div className="relative">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => {
                              setPassword(e.target.value);
                              clearFieldError('password');
                            }}
                            placeholder={isAr ? '8 أحرف على الأقل' : 'At least 8 characters'}
                            aria-invalid={Boolean(fieldErrors.password)}
                            className={`w-full rounded-xl border px-4 py-3 pe-11 text-sm outline-none transition ${getInputClass(Boolean(fieldErrors.password))}`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((s) => !s)}
                            className={`absolute inset-y-0 end-0 flex items-center px-3.5 transition ${
                              isDark
                                ? 'text-zinc-500 hover:text-zinc-200'
                                : 'text-slate-400 hover:text-slate-700'
                            }`}
                            aria-label="Toggle password visibility"
                          >
                            {showPassword ? (
                              <Eye className="h-4.5 w-4.5" />
                            ) : (
                              <EyeOff className="h-4.5 w-4.5" />
                            )}
                          </button>
                        </div>
                        {renderFieldAlert(fieldErrors.password)}
                      </div>

                      <div
                        key={`rp2-${shakeTick}`}
                        className={fieldErrors.confirmPassword ? 'anim-field-shake' : ''}
                      >
                        <label className={`mb-2 block text-[13px] font-medium ${labelBase}`}>
                          {isAr ? 'تأكيد كلمة المرور' : 'Confirm New Password'}
                        </label>
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => {
                            setConfirmPassword(e.target.value);
                            clearFieldError('confirmPassword');
                          }}
                          placeholder={isAr ? 'أعد كتابة كلمة المرور' : 'Re-enter your password'}
                          aria-invalid={Boolean(fieldErrors.confirmPassword)}
                          className={`w-full rounded-xl border px-4 py-3 text-sm outline-none transition ${getInputClass(Boolean(fieldErrors.confirmPassword))}`}
                        />
                        {renderFieldAlert(fieldErrors.confirmPassword)}
                      </div>
                    </div>
                  )}

                  {/* Login & Signup Step 1 Fields */}
                  {!isPasswordRecovery && (mode === 'login' || step === 1) && (
                    <>
                      {mode === 'signup' && (
                        <div className="grid grid-cols-2 gap-3.5">
                          <div
                            key={`fn-${shakeTick}`}
                            className={fieldErrors.firstName ? 'anim-field-shake' : ''}
                          >
                            <label className={`mb-2 block text-[13px] font-medium ${labelBase}`}>
                              {isAr ? 'الاسم الأول' : 'First Name'}
                            </label>
                            <input
                              type="text"
                              value={firstName}
                              onChange={(e) => {
                                setFirstName(e.target.value);
                                clearFieldError('firstName');
                              }}
                              placeholder={isAr ? 'مثال: شريف' : 'eg. John'}
                              aria-invalid={Boolean(fieldErrors.firstName)}
                              className={`w-full rounded-xl border px-4 py-3 text-sm outline-none transition ${getInputClass(Boolean(fieldErrors.firstName))}`}
                            />
                            {renderFieldAlert(fieldErrors.firstName)}
                          </div>
                          <div>
                            <label className={`mb-2 block text-[13px] font-medium ${labelBase}`}>
                              {isAr ? 'الاسم الأخير' : 'Last Name'}
                            </label>
                            <input
                              type="text"
                              value={lastName}
                              onChange={(e) => setLastName(e.target.value)}
                              placeholder={isAr ? 'مثال: عرفات' : 'eg. Francisco'}
                              className={`w-full rounded-xl border px-4 py-3 text-sm outline-none transition ${getInputClass(false)}`}
                            />
                          </div>
                        </div>
                      )}

                      <div
                        key={`em-${shakeTick}`}
                        className={fieldErrors.email ? 'anim-field-shake' : ''}
                      >
                        <label className={`mb-2 block text-[13px] font-medium ${labelBase}`}>
                          {isAr ? 'البريد الإلكتروني' : 'Email'}
                        </label>
                        <input
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            clearFieldError('email');
                          }}
                          placeholder="eg. name@company.com"
                          aria-invalid={Boolean(fieldErrors.email)}
                          className={`w-full rounded-xl border px-4 py-3 text-sm outline-none transition ${getInputClass(Boolean(fieldErrors.email))}`}
                        />
                        {renderFieldAlert(fieldErrors.email)}
                      </div>

                      {/* Password input (shown for Signup Step 1 and Login Password mode) */}
                      {(mode === 'signup' || loginMethod === 'password') ? (
                        <div
                          key={`pw-${shakeTick}`}
                          className={fieldErrors.password ? 'anim-field-shake' : ''}
                        >
                          <div className="mb-2 flex items-center justify-between">
                            <label className={`block text-[13px] font-medium ${labelBase}`}>
                              {isAr ? 'كلمة المرور' : 'Password'}
                            </label>
                            {mode === 'login' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={handleForgotPassword}
                                className={`inline-flex items-center gap-1 text-xs font-semibold transition disabled:opacity-50 ${
                                  isDark
                                    ? 'text-purple-400 hover:text-purple-300'
                                    : 'text-purple-600 hover:text-purple-700'
                                }`}
                              >
                                {isResetSending && <Loader2 className="h-3 w-3 animate-spin" />}
                                <span>{isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}</span>
                              </button>
                            )}
                          </div>
                          <div className="relative">
                            <input
                              type={showPassword ? 'text' : 'password'}
                              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                              value={password}
                              onChange={(e) => {
                                setPassword(e.target.value);
                                clearFieldError('password');
                              }}
                              placeholder={isAr ? 'أدخل كلمة المرور' : 'Enter your password'}
                              aria-invalid={Boolean(fieldErrors.password)}
                              className={`w-full rounded-xl border px-4 py-3 pe-11 text-sm outline-none transition ${getInputClass(Boolean(fieldErrors.password))}`}
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((s) => !s)}
                              className={`absolute inset-y-0 end-0 flex items-center px-3.5 transition ${
                                isDark
                                  ? 'text-zinc-500 hover:text-zinc-200'
                                  : 'text-slate-400 hover:text-slate-700'
                              }`}
                              aria-label="Toggle password visibility"
                            >
                              {showPassword ? (
                                <Eye className="h-4.5 w-4.5" />
                              ) : (
                                <EyeOff className="h-4.5 w-4.5" />
                              )}
                            </button>
                          </div>
                          {renderFieldAlert(fieldErrors.password)}
                          {mode === 'signup' && !fieldErrors.password && (
                            <p
                              className={`mt-2 text-xs transition ${
                                password.length >= 8
                                  ? 'font-medium text-emerald-500'
                                  : isDark
                                  ? 'text-zinc-500'
                                  : 'text-slate-400'
                              }`}
                            >
                              {isAr
                                ? 'يجب أن تتكون من 8 أحرف على الأقل.'
                                : 'Must be at least 8 characters.'}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div
                          className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs leading-relaxed ${
                            isDark
                              ? 'border-purple-500/20 bg-purple-500/[0.08] text-purple-200'
                              : 'border-purple-200 bg-purple-50/80 text-purple-900'
                          }`}
                        >
                          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-purple-500" />
                          <span>
                            {isAr
                              ? 'سنرسل لك رابط دخول فوري وآمن على بريدك الإلكتروني — بدون الحاجة لحفظ كلمة مرور.'
                              : 'We will email you a secure one-click sign-in link — no password needed.'}
                          </span>
                        </div>
                      )}
                    </>
                  )}

                  {/* -------- SIGN UP STEP 2: WORKSPACE / COMPANY PLAN -------- */}
                  {!isPasswordRecovery && mode === 'signup' && step === 2 && (
                    <div className="mt-7 space-y-5">
                      <div
                        key={`ws-${shakeTick}`}
                        className={fieldErrors.workspaceName ? 'anim-field-shake' : ''}
                      >
                        <label className={`mb-2 block text-[13px] font-medium ${labelBase}`}>
                          {accountType === 'company'
                            ? isAr
                              ? 'اسم الشركة'
                              : 'Company Name'
                            : isAr
                            ? 'اسم البراند الشخصي (اختياري)'
                            : 'Personal Brand / Handle (Optional)'}
                        </label>
                        <input
                          type="text"
                          value={workspaceName}
                          onChange={(e) => {
                            setWorkspaceName(e.target.value);
                            clearFieldError('workspaceName');
                          }}
                          placeholder={
                            accountType === 'company'
                              ? isAr
                                ? 'مثال: Lumina Tech'
                                : 'eg. Lumina Tech'
                              : isAr
                              ? 'مثال: Sherif Studio'
                              : 'eg. Sherif Studio'
                          }
                          aria-invalid={Boolean(fieldErrors.workspaceName)}
                          className={`w-full rounded-xl border px-4 py-3 text-sm outline-none transition ${getInputClass(Boolean(fieldErrors.workspaceName))}`}
                        />
                        {renderFieldAlert(fieldErrors.workspaceName)}
                      </div>

                      {accountType === 'company' ? (
                        <div>
                          <label className={`mb-2 block text-[13px] font-medium ${labelBase}`}>
                            {isAr
                              ? 'اختر باقة الشركة (حد عدد المستخدمين)'
                              : 'Choose Company Plan (User Seat Limit)'}
                          </label>
                          <div className="space-y-2.5">
                            {COMPANY_PLAN_TIERS.map((tier) => {
                              const selected = companyPlanName === tier.planName;
                              return (
                                <button
                                  key={tier.planName}
                                  type="button"
                                  onClick={() => setCompanyPlanName(tier.planName)}
                                  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-start transition ${
                                    selected
                                      ? 'border-[#0000FF] bg-[#0000FF]/12 ring-1 ring-[#0000FF]/45'
                                      : isDark
                                      ? 'border-white/10 bg-[#141418] hover:border-white/20'
                                      : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-extrabold">
                                        {tier.planName}
                                      </span>
                                      <span className="rounded-full bg-[#0000FF]/15 px-2 py-0.5 text-[10px] font-bold text-[#7C8CFF]">
                                        {isAr
                                          ? `حتى ${tier.seatLimit} مستخدم`
                                          : `Up to ${tier.seatLimit} users`}
                                      </span>
                                    </div>
                                    <p
                                      className={`mt-0.5 text-[11px] ${
                                        isDark ? 'text-zinc-400' : 'text-slate-500'
                                      }`}
                                    >
                                      {isAr ? tier.taglineAr : tier.taglineEn}
                                    </p>
                                  </div>
                                  <span className="shrink-0 text-xs font-bold">
                                    {isAr ? tier.priceLabelAr : tier.priceLabel}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`rounded-xl border p-3.5 text-xs leading-relaxed ${
                            isDark
                              ? 'border-white/10 bg-[#141418] text-zinc-300'
                              : 'border-slate-200 bg-slate-50 text-slate-600'
                          }`}
                        >
                          {isAr
                            ? 'حساب السولو يفتح لك كل قوالب التوقيع والأنميشن وبيانات السوشيال والتصدير للبريد، بدون قسم إدارة فريق.'
                            : 'Your Solo account includes every animated signature template, Info & Data controls, and Mail export — built for individuals & creators.'}
                        </div>
                      )}
                    </div>
                  )}

                  {/* -------- SIGN UP STEP 3: PROFILE -------- */}
                  {!isPasswordRecovery && mode === 'signup' && step === 3 && (
                    <div className="mt-7 space-y-5">
                      <div>
                        <label className={`mb-2 block text-[13px] font-medium ${labelBase}`}>
                          {isAr ? 'المسمى الوظيفي' : 'Your Job Title'}
                        </label>
                        <input
                          type="text"
                          value={jobTitle}
                          onChange={(e) => setJobTitle(e.target.value)}
                          placeholder={
                            isAr ? 'مثال: مدير التسويق' : 'eg. Founder & Creative Director'
                          }
                          className={`w-full rounded-xl border px-4 py-3 text-sm outline-none transition ${getInputClass(false)}`}
                        />
                      </div>
                      <div
                        className={`flex items-center gap-3 rounded-xl border p-4 text-xs ${
                          isDark
                            ? 'border-purple-500/25 bg-purple-500/10 text-purple-200'
                            : 'border-purple-200 bg-purple-50 text-purple-900'
                        }`}
                      >
                        <Sparkles className="h-4.5 w-4.5 shrink-0 text-purple-500" />
                        <span>
                          {isAr
                            ? 'سنقوم بتجهيز أول توقيع متحرك لك ببياناتك تلقائياً فور الدخول!'
                            : 'We will pre-fill your first animated email signature automatically!'}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Primary CTA Button */}
                  <button
                    type="submit"
                    disabled={isBusy}
                    className={`mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      isDark
                        ? 'bg-white text-[#070709] hover:bg-neutral-200'
                        : 'bg-[#0B0D12] text-white shadow-md shadow-slate-950/15 hover:bg-purple-700'
                    }`}
                  >
                    {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>
                      {isPasswordRecovery
                        ? isAr
                          ? 'حفظ كلمة المرور الجديدة'
                          : 'Save New Password'
                        : mode === 'login'
                        ? loginMethod === 'magic-link'
                          ? isAr
                            ? 'إرسال رابط الدخول السريع'
                            : 'Send Magic Link'
                          : isAr
                          ? 'تسجيل الدخول'
                          : 'Log In'
                        : step === 1
                        ? isAr
                          ? 'متابعة ←'
                          : 'Continue →'
                        : step === 2
                        ? isAr
                          ? 'متابعة ←'
                          : 'Continue →'
                        : isAr
                        ? 'إنشاء الحساب والدخول ✨'
                        : 'Create Account & Launch ✨'}
                    </span>
                  </button>
                </form>

                {/* Bottom Switcher */}
                {!isPasswordRecovery && (
                  <p
                    className={`mt-6 text-center text-[13px] ${
                      isDark ? 'text-[#8A8A96]' : 'text-slate-500'
                    }`}
                  >
                    {mode === 'signup' ? (
                      <>
                        {isAr ? 'لديك حساب بالفعل؟ ' : 'Already have an account? '}
                        <button
                          type="button"
                          onClick={() => {
                            setMode('login');
                            setStep(1);
                            setFieldErrors({});
                            setAuthError(null);
                          }}
                          className={`font-bold transition hover:underline ${
                            isDark ? 'text-white' : 'text-slate-950'
                          }`}
                        >
                          {isAr ? 'تسجيل الدخول' : 'Log in'}
                        </button>
                      </>
                    ) : (
                      <>
                        {isAr ? 'ليس لديك حساب؟ ' : "Don't have an account? "}
                        <button
                          type="button"
                          onClick={() => {
                            setMode('signup');
                            setStep(1);
                            setFieldErrors({});
                            setAuthError(null);
                          }}
                          className={`font-bold transition hover:underline ${
                            isDark ? 'text-white' : 'text-slate-950'
                          }`}
                        >
                          {isAr ? 'إنشاء حساب' : 'Sign up'}
                        </button>
                      </>
                    )}
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
