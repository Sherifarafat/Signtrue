import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Check,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import type { AuthMode, AuthUser, Language, ThemeMode } from '../types/signature';

interface AuthPageProps {
  lang: Language;
  setLang: (l: Language) => void;
  mode: AuthMode;
  setMode: (m: AuthMode) => void;
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  onBack: () => void;
  onAuthSuccess: (user: AuthUser) => void;
}

interface FieldErrors {
  firstName?: string;
  email?: string;
  password?: string;
  workspaceName?: string;
}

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

const GithubIcon = ({ dark }: { dark: boolean }) => (
  <svg
    className={`h-4.5 w-4.5 ${dark ? 'fill-white' : 'fill-slate-900'}`}
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"
    />
  </svg>
);

export const AuthPage: React.FC<AuthPageProps> = ({
  lang,
  setLang,
  mode,
  setMode,
  theme,
  setTheme,
  onBack,
  onAuthSuccess,
}) => {
  const isDark = theme === 'dark';
  const isAr = lang === 'ar';

  // Onboarding step (1, 2, 3) for Sign Up flow
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Form state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Step 2 & 3 state
  const [workspaceName, setWorkspaceName] = useState('');
  const [teamSize, setTeamSize] = useState<'Solo' | '2-10' | '11-50' | '50+'>('2-10');
  const [jobTitle, setJobTitle] = useState('');

  // Modern inline field errors + shake key + floating toast
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [shakeTick, setShakeTick] = useState(0);
  const [toast, setToast] = useState<{ type: 'info' | 'success'; text: string } | null>(null);

  const showToast = (type: 'info' | 'success', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3600);
  };

  const clearFieldError = (field: keyof FieldErrors) => {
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

  const handleOAuth = (provider: 'Google' | 'Github') => {
    onAuthSuccess({
      firstName: provider === 'Google' ? 'Alex' : 'Dev',
      lastName: 'Morgan',
      email: `alex@${provider.toLowerCase()}.com`,
      workspaceName: 'Lumina Studio',
      role: 'Product Designer',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: FieldErrors = {};

    if (mode === 'login') {
      if (!email.trim()) {
        errors.email = isAr ? 'يرجى كتابة بريدك الإلكتروني.' : 'Please enter your email address.';
      } else if (!EMAIL_REGEX.test(email.trim())) {
        errors.email = isAr
          ? 'صيغة البريد الإلكتروني غير صحيحة (مثال: name@domain.com).'
          : 'Enter a valid email like name@domain.com.';
      }

      if (!password.trim()) {
        errors.password = isAr ? 'يرجى إدخال كلمة المرور.' : 'Please enter your password.';
      }

      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors);
        setShakeTick((k) => k + 1);
        return;
      }

      const nameGuess = email.split('@')[0]?.replace(/[._-]+/g, ' ') || 'User';
      const parts = nameGuess.split(' ');
      onAuthSuccess({
        firstName: parts[0] ? parts[0][0].toUpperCase() + parts[0].slice(1) : 'Welcome',
        lastName: parts[1] ? parts[1][0].toUpperCase() + parts[1].slice(1) : '',
        email: email.trim(),
        workspaceName: 'CustomEsignature Workspace',
      });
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
      if (!workspaceName.trim()) {
        setFieldErrors({
          workspaceName: isAr ? 'أدخل اسم مساحة العمل أو الشركة.' : 'Give your workspace a name.',
        });
        setShakeTick((k) => k + 1);
        return;
      }
      setFieldErrors({});
      setStep(3);
      return;
    }

    onAuthSuccess({
      firstName: firstName.trim() || 'John',
      lastName: lastName.trim() || 'Francisco',
      email: email.trim() || 'john@company.com',
      workspaceName: workspaceName.trim() || 'My Studio',
      role: jobTitle.trim() || 'Founder',
    });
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
        isDark ? 'bg-[#141821]' : 'bg-[#EEEBF7]'
      }`}
    >
      {/* Floating Modern Toast */}
      {toast && (
        <div className="anim-alert-enter fixed bottom-6 left-1/2 z-40 -translate-x-1/2">
          <div
            className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-2xl backdrop-blur-xl ${
              isDark
                ? 'border-purple-400/25 bg-[#12101B]/95 text-white'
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
            : 'border-purple-200/70 bg-white shadow-[0_35px_90px_-20px_rgba(109,40,217,0.18)]'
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
              {/* Brand Mark */}
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full border-[3.5px] ${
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
              </div>

              <h2 className="mt-6 text-2xl font-bold tracking-tight sm:text-[30px]">
                {mode === 'signup'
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
                {mode === 'signup'
                  ? isAr
                    ? 'أكمل هذه الخطوات البسيطة لإنشاء حسابك وتصميم توقيعك المتحرك.'
                    : 'Complete these easy steps to register your account.'
                  : isAr
                  ? 'سجّل دخولك للوصول إلى توقيعاتك المتحركة ولوحة تحكم فريقك.'
                  : 'Sign in to manage your animated signatures and team analytics.'}
              </p>

              {/* 3 Stacked Onboarding Step Pills */}
              <div className="mt-9 w-full space-y-3">
                {steps.map((s) => {
                  const isActive = mode === 'signup' ? step === s.num : s.num === 1;
                  const isCompleted = mode === 'signup' && step > s.num;

                  return (
                    <button
                      key={s.num}
                      type="button"
                      onClick={() => {
                        if (mode === 'signup') setStep(s.num);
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

        {/* ==================== RIGHT FORM PANEL (CLEAN — NO TOP HEADER) ==================== */}
        <div
          className={`flex flex-col items-center justify-center px-7 py-12 sm:px-12 lg:col-span-6 lg:px-16 ${
            isDark ? 'bg-[#050507] text-white' : 'bg-white text-slate-950'
          }`}
        >
          <div className="w-full max-w-[440px]">
            <div className="text-center">
              <h1 className="text-[28px] font-bold tracking-tight sm:text-[32px]">
                {mode === 'login'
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
                {mode === 'login'
                  ? isAr
                    ? 'أدخل بريدك الإلكتروني وكلمة المرور للمتابعة.'
                    : 'Enter your credentials to access your account.'
                  : step === 1
                  ? isAr
                    ? 'أدخل بياناتك الشخصية لإنشاء حسابك.'
                    : 'Enter your personal data to create your account.'
                  : step === 2
                  ? isAr
                    ? 'اختر اسم شركتك أو فريقك لتوحيد التوقيعات.'
                    : 'Name your team workspace for branded signatures.'
                  : isAr
                  ? 'أضف مسماك الوظيفي لنجهّز لك أول توقيع متحرك.'
                  : 'Tell us your role so we pre-fill your first animated signature.'}
              </p>
            </div>

            {/* OAuth Buttons */}
            {(mode === 'login' || step === 1) && (
              <>
                <div className="mt-8 grid grid-cols-2 gap-3.5">
                  <button
                    type="button"
                    onClick={() => handleOAuth('Google')}
                    className={`flex items-center justify-center gap-2.5 rounded-xl border py-3 text-sm font-semibold transition ${
                      isDark
                        ? 'border-white/[0.12] bg-transparent text-white hover:border-white/25 hover:bg-white/[0.04]'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <GoogleIcon />
                    <span>Google</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOAuth('Github')}
                    className={`flex items-center justify-center gap-2.5 rounded-xl border py-3 text-sm font-semibold transition ${
                      isDark
                        ? 'border-white/[0.12] bg-transparent text-white hover:border-white/25 hover:bg-white/[0.04]'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <GithubIcon dark={isDark} />
                    <span>Github</span>
                  </button>
                </div>

                {/* Or Divider */}
                <div className="my-7 flex items-center gap-3.5">
                  <div className={`h-px flex-1 ${isDark ? 'bg-white/[0.09]' : 'bg-slate-200'}`} />
                  <span className={`text-xs font-medium ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                    {isAr ? 'أو' : 'Or'}
                  </span>
                  <div className={`h-px flex-1 ${isDark ? 'bg-white/[0.09]' : 'bg-slate-200'}`} />
                </div>
              </>
            )}

            {/* Form with noValidate to replace old browser popup alerts with modern inline alerts */}
            <form onSubmit={handleSubmit} noValidate className="space-y-4.5">
              {(mode === 'login' || step === 1) && (
                <>
                  {mode === 'signup' && (
                    <div className="grid grid-cols-2 gap-3.5">
                      <div key={`fn-${shakeTick}`} className={fieldErrors.firstName ? 'anim-field-shake' : ''}>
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

                  <div key={`em-${shakeTick}`} className={fieldErrors.email ? 'anim-field-shake' : ''}>
                    <label className={`mb-2 block text-[13px] font-medium ${labelBase}`}>
                      {isAr ? 'البريد الإلكتروني' : 'Email'}
                    </label>
                    <input
                      type="email"
                      inputMode="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError('email');
                      }}
                      placeholder="eg. johnfrans@gmail.com"
                      aria-invalid={Boolean(fieldErrors.email)}
                      className={`w-full rounded-xl border px-4 py-3 text-sm outline-none transition ${getInputClass(Boolean(fieldErrors.email))}`}
                    />
                    {renderFieldAlert(fieldErrors.email)}
                  </div>

                  <div key={`pw-${shakeTick}`} className={fieldErrors.password ? 'anim-field-shake' : ''}>
                    <div className="mb-2 flex items-center justify-between">
                      <label className={`block text-[13px] font-medium ${labelBase}`}>
                        {isAr ? 'كلمة المرور' : 'Password'}
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() =>
                            showToast(
                              'info',
                              isAr
                                ? 'تم إرسال رابط استعادة كلمة المرور لبريدك الإلكتروني.'
                                : 'Password reset link sent to your inbox.'
                            )
                          }
                          className={`text-xs font-semibold transition ${
                            isDark
                              ? 'text-purple-400 hover:text-purple-300'
                              : 'text-purple-600 hover:text-purple-700'
                          }`}
                        >
                          {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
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
                        {showPassword ? <Eye className="h-4.5 w-4.5" /> : <EyeOff className="h-4.5 w-4.5" />}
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
                </>
              )}

              {/* -------- SIGN UP STEP 2: WORKSPACE -------- */}
              {mode === 'signup' && step === 2 && (
                <div className="mt-7 space-y-5">
                  <div
                    key={`ws-${shakeTick}`}
                    className={fieldErrors.workspaceName ? 'anim-field-shake' : ''}
                  >
                    <label className={`mb-2 block text-[13px] font-medium ${labelBase}`}>
                      {isAr ? 'اسم مساحة العمل / الشركة' : 'Workspace / Company Name'}
                    </label>
                    <input
                      type="text"
                      value={workspaceName}
                      onChange={(e) => {
                        setWorkspaceName(e.target.value);
                        clearFieldError('workspaceName');
                      }}
                      placeholder={isAr ? 'مثال: Lumina Studio' : 'eg. Lumina Studio'}
                      aria-invalid={Boolean(fieldErrors.workspaceName)}
                      className={`w-full rounded-xl border px-4 py-3 text-sm outline-none transition ${getInputClass(Boolean(fieldErrors.workspaceName))}`}
                    />
                    {renderFieldAlert(fieldErrors.workspaceName)}
                  </div>
                  <div>
                    <label className={`mb-2 block text-[13px] font-medium ${labelBase}`}>
                      {isAr ? 'حجم الفريق' : 'Team Size'}
                    </label>
                    <div className="grid grid-cols-4 gap-2.5">
                      {(['Solo', '2-10', '11-50', '50+'] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setTeamSize(sz)}
                          className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                            teamSize === sz
                              ? isDark
                                ? 'border-white bg-white text-black'
                                : 'border-purple-600 bg-purple-600 text-white'
                              : isDark
                              ? 'border-white/10 bg-[#141418] text-zinc-400 hover:text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* -------- SIGN UP STEP 3: PROFILE -------- */}
              {mode === 'signup' && step === 3 && (
                <div className="mt-7 space-y-5">
                  <div>
                    <label className={`mb-2 block text-[13px] font-medium ${labelBase}`}>
                      {isAr ? 'المسمى الوظيفي' : 'Your Job Title'}
                    </label>
                    <input
                      type="text"
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder={isAr ? 'مثال: مدير التسويق' : 'eg. Founder & Creative Director'}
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
                className={`mt-3 w-full rounded-xl py-3.5 text-sm font-bold transition ${
                  isDark
                    ? 'bg-white text-[#070709] hover:bg-neutral-200'
                    : 'bg-[#0B0D12] text-white shadow-md shadow-slate-950/15 hover:bg-purple-700'
                }`}
              >
                {mode === 'login'
                  ? isAr
                    ? 'تسجيل الدخول'
                    : 'Log In'
                  : step === 1
                  ? isAr
                    ? 'إنشاء الحساب'
                    : 'Sign Up'
                  : step === 2
                  ? isAr
                    ? 'متابعة ←'
                    : 'Continue →'
                  : isAr
                  ? 'الدخول إلى الاستوديو ✨'
                  : 'Launch Signature Studio ✨'}
              </button>
            </form>

            {/* Bottom Switcher */}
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
          </div>
        </div>
      </div>
    </div>
  );
};
