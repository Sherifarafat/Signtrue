import React from 'react';
import {
  User,
  Briefcase,
  Mail,
  Phone,
  Building2,
  Upload,
  Trash2,
  BadgeCheck,
  Link2,
  Plus,
  ExternalLink,
  Linkedin,
  Instagram,
  Youtube,
  Github,
  MessageCircle,
  Globe,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import type { CustomLink, SignatureConfig, SocialLink } from '../types/signature';
import { CURATED_AVATARS } from '../data/presets';

interface InfoDataPanelProps {
  config: SignatureConfig;
  setConfig: React.Dispatch<React.SetStateAction<SignatureConfig>>;
  isDark: boolean;
  isAr: boolean;
}

function ToggleSwitch({
  checked,
  onChange,
  isDark,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  isDark: boolean;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
        checked
          ? 'border-indigo-500 bg-indigo-600'
          : isDark
          ? 'border-white/10 bg-[#252731]'
          : 'border-slate-300 bg-slate-200'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4.5 w-4.5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-5 rtl:-translate-x-5' : 'translate-x-0.5 rtl:-translate-x-0.5'
        }`}
      />
    </button>
  );
}

function renderSocialBadge(id: SocialLink['id']) {
  switch (id) {
    case 'linkedin':
      return {
        bg: '#0A66C2',
        icon: <Linkedin className="h-3.5 w-3.5 text-white" />,
        placeholder: 'https://linkedin.com/in/username',
      };
    case 'x':
      return {
        bg: '#111827',
        icon: <span className="text-[11px] font-black leading-none text-white">𝕏</span>,
        placeholder: 'https://x.com/username',
      };
    case 'instagram':
      return {
        bg: 'linear-gradient(135deg, #F58529, #DD2A7B, #8134AF)',
        icon: <Instagram className="h-3.5 w-3.5 text-white" />,
        placeholder: 'https://instagram.com/username',
      };
    case 'youtube':
      return {
        bg: '#EF4444',
        icon: <Youtube className="h-3.5 w-3.5 text-white" />,
        placeholder: 'https://youtube.com/@channel',
      };
    case 'github':
      return {
        bg: '#18181B',
        icon: <Github className="h-3.5 w-3.5 text-white" />,
        placeholder: 'https://github.com/username',
      };
    case 'behance':
      return {
        bg: '#1769FF',
        icon: <span className="text-[10px] font-extrabold leading-none text-white">Bē</span>,
        placeholder: 'https://behance.net/username',
      };
    case 'whatsapp':
      return {
        bg: '#22C55E',
        icon: <MessageCircle className="h-3.5 w-3.5 text-white" />,
        placeholder: 'https://wa.me/201000000000',
      };
    default:
      return {
        bg: '#4F46E5',
        icon: <Globe className="h-3.5 w-3.5 text-white" />,
        placeholder: 'https://example.com',
      };
  }
}

export const InfoDataPanel: React.FC<InfoDataPanelProps> = ({
  config,
  setConfig,
  isDark,
  isAr,
}) => {
  const customLinks = config.customLinks ?? [];

  const updateField = <K extends keyof SignatureConfig>(key: K, value: SignatureConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'avatarUrl' | 'logoUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        setConfig((prev) => ({
          ...prev,
          [field]: dataUrl,
          ...(field === 'avatarUrl' ? { showAvatar: true } : { showLogo: true }),
        }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSocialChange = (index: number, patch: Partial<SocialLink>) => {
    setConfig((prev) => {
      const next = [...prev.socialLinks];
      next[index] = { ...next[index], ...patch };
      return { ...prev, socialLinks: next };
    });
  };

  const handleAddCustomLink = () => {
    const newLink: CustomLink = {
      id: `custom-${Date.now()}`,
      label: '',
      url: 'https://',
      enabled: true,
    };
    setConfig((prev) => ({
      ...prev,
      customLinks: [...(prev.customLinks ?? []), newLink],
    }));
  };

  const handleCustomLinkChange = (id: string, patch: Partial<CustomLink>) => {
    setConfig((prev) => ({
      ...prev,
      customLinks: (prev.customLinks ?? []).map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  };

  const handleDeleteCustomLink = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      customLinks: (prev.customLinks ?? []).filter((item) => item.id !== id),
    }));
  };

  const enabledSocialCount = config.socialLinks.filter((s) => s.enabled).length;
  const enabledCustomCount = customLinks.filter((c) => c.enabled).length;

  // Theme tokens matching TeamDashboard
  const cardSurface = isDark
    ? 'border-white/[0.08] bg-[#15161C]'
    : 'border-slate-200/90 bg-white shadow-2xs';
  const subSurface = isDark
    ? 'border-white/[0.07] bg-[#101116]'
    : 'border-slate-200/80 bg-slate-50/75';
  const inputSurface = isDark
    ? 'border-white/[0.09] bg-[#0D0E13] text-white placeholder:text-zinc-500 focus:border-indigo-500/80 focus:bg-[#12131A]'
    : 'border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white';
  const labelText = isDark ? 'text-zinc-300' : 'text-slate-700';
  const mutedText = isDark ? 'text-[#848694]' : 'text-slate-500';
  const dividerLine = isDark ? 'border-white/[0.07]' : 'border-slate-200/80';

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-8">
      {/* ============================================================
          SECTION 1: PERSONAL & COMPANY INFO
         ============================================================ */}
      <section className={`overflow-hidden rounded-3xl border transition-colors ${cardSurface}`}>
        {/* Card Header */}
        <div className={`flex items-center justify-between gap-3 border-b px-5 py-4 ${dividerLine}`}>
          <div className="flex items-center gap-3">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                isDark
                  ? 'bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-500/25'
                  : 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/80'
              }`}
            >
              01
            </span>
            <div>
              <h2 className="text-sm font-bold tracking-tight">
                {isAr ? 'البيانات الشخصية والشركة' : 'Personal & Company Info'}
              </h2>
              <p className={`text-[11.5px] ${mutedText}`}>
                {isAr
                  ? 'الاسم، المسمى الوظيفي، بيانات التواصل، الصورة الشخصية، ولوجو الشركة'
                  : 'Name, job title, contact details, profile photo, company logo & verification'}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-5 p-5">
          {/* Media Uploads Row: Profile Photo + Company Logo */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {/* Personal Photo Card */}
            <div className={`rounded-2xl border p-3.5 ${subSurface}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">
                  {isAr ? 'الصورة الشخصية' : 'Profile Photo'}
                </span>
                <ToggleSwitch
                  checked={config.showAvatar}
                  onChange={(v) => updateField('showAvatar', v)}
                  isDark={isDark}
                  ariaLabel={isAr ? 'إظهار الصورة الشخصية' : 'Show profile photo'}
                />
              </div>

              <div className="mt-3 flex items-center gap-3">
                <div
                  className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border ${
                    isDark ? 'border-white/10 bg-[#1B1D26]' : 'border-slate-200 bg-white'
                  } ${!config.showAvatar ? 'opacity-40 grayscale' : ''}`}
                >
                  {config.avatarUrl ? (
                    <img
                      src={config.avatarUrl}
                      alt={config.fullName || 'Avatar'}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <User className={`h-5 w-5 ${mutedText}`} />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <label
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      isDark
                        ? 'border-white/10 bg-white/[0.05] text-zinc-100 hover:bg-white/[0.1]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5 text-indigo-500" />
                    <span>{isAr ? 'رفع صورة' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e, 'avatarUrl')}
                    />
                  </label>

                  {/* Quick Curated Avatar Picker */}
                  <div className="flex items-center gap-1.5">
                    {CURATED_AVATARS.map((av) => (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            avatarUrl: av.url,
                            showAvatar: true,
                          }))
                        }
                        title={av.label}
                        className={`h-6 w-6 overflow-hidden rounded-lg border transition ${
                          config.avatarUrl === av.url
                            ? 'scale-105 border-indigo-500 ring-2 ring-indigo-500/30'
                            : isDark
                            ? 'border-white/10 opacity-70 hover:opacity-100'
                            : 'border-slate-200 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img src={av.url} alt={av.label} className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Company Logo Card */}
            <div className={`rounded-2xl border p-3.5 ${subSurface}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">
                  {isAr ? 'لوجو الشركة' : 'Company Logo'}
                </span>
                <ToggleSwitch
                  checked={config.showLogo}
                  onChange={(v) => updateField('showLogo', v)}
                  isDark={isDark}
                  ariaLabel={isAr ? 'إظهار لوجو الشركة' : 'Show company logo'}
                />
              </div>

              <div className="mt-3 flex items-center gap-3">
                <div
                  className={`relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border p-1.5 ${
                    isDark ? 'border-white/10 bg-[#1B1D26]' : 'border-slate-200 bg-white'
                  } ${!config.showLogo ? 'opacity-40 grayscale' : ''}`}
                >
                  {config.logoUrl ? (
                    <img
                      src={config.logoUrl}
                      alt={config.company || 'Company Logo'}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-center">
                      <ImageIcon className={`h-4 w-4 ${mutedText}`} />
                      <span className={`mt-0.5 max-w-[44px] truncate text-[9px] font-bold ${mutedText}`}>
                        {config.logoText || config.company || 'LOGO'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        isDark
                          ? 'border-white/10 bg-white/[0.05] text-zinc-100 hover:bg-white/[0.1]'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Upload className="h-3.5 w-3.5 text-indigo-500" />
                      <span>{isAr ? 'رفع اللوجو' : 'Upload Logo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImageUpload(e, 'logoUrl')}
                      />
                    </label>

                    {config.logoUrl && (
                      <button
                        type="button"
                        onClick={() => updateField('logoUrl', '')}
                        title={isAr ? 'حذف اللوجو' : 'Remove logo'}
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                          isDark
                            ? 'border-white/10 text-zinc-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-400'
                            : 'border-slate-200 text-slate-400 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600'
                        }`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <p className={`text-[11px] leading-snug ${mutedText}`}>
                    {isAr ? 'PNG أو SVG بخلفية شفافة' : 'PNG, JPG, or transparent SVG'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Text Inputs Grid */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {/* Full Name */}
            <label className="block">
              <span className={`mb-1.5 block text-xs font-semibold ${labelText}`}>
                {isAr ? 'الاسم الكامل' : 'Full Name'}
              </span>
              <div className="relative">
                <User
                  className={`pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 ${mutedText}`}
                />
                <input
                  type="text"
                  value={config.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  placeholder={isAr ? 'مثال: شريف عرفات' : 'e.g. Sherif Arafat'}
                  className={`w-full rounded-xl border py-2.5 pe-3 ps-9 text-sm font-medium transition focus:outline-none ${inputSurface}`}
                />
              </div>
            </label>

            {/* Job Title */}
            <label className="block">
              <span className={`mb-1.5 block text-xs font-semibold ${labelText}`}>
                {isAr ? 'المسمى الوظيفي (Title)' : 'Job Title'}
              </span>
              <div className="relative">
                <Briefcase
                  className={`pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 ${mutedText}`}
                />
                <input
                  type="text"
                  value={config.jobTitle}
                  onChange={(e) => updateField('jobTitle', e.target.value)}
                  placeholder={isAr ? 'مثال: مدير التصميم والمنتجات' : 'e.g. VP / Product Director'}
                  className={`w-full rounded-xl border py-2.5 pe-3 ps-9 text-sm font-medium transition focus:outline-none ${inputSurface}`}
                />
              </div>
            </label>

            {/* Email */}
            <label className="block">
              <span className={`mb-1.5 block text-xs font-semibold ${labelText}`}>
                {isAr ? 'البريد الإلكتروني' : 'Email Address'}
              </span>
              <div className="relative">
                <Mail
                  className={`pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 ${mutedText}`}
                />
                <input
                  type="email"
                  value={config.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  placeholder="name@company.com"
                  dir="ltr"
                  className={`w-full rounded-xl border py-2.5 pe-3 ps-9 text-sm font-medium transition focus:outline-none ${inputSurface}`}
                />
              </div>
            </label>

            {/* Phone */}
            <label className="block">
              <span className={`mb-1.5 block text-xs font-semibold ${labelText}`}>
                {isAr ? 'رقم التليفون' : 'Phone Number'}
              </span>
              <div className="relative">
                <Phone
                  className={`pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 ${mutedText}`}
                />
                <input
                  type="tel"
                  value={config.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder="+20 100 000 0000"
                  dir="ltr"
                  className={`w-full rounded-xl border py-2.5 pe-3 ps-9 text-sm font-medium transition focus:outline-none ${inputSurface}`}
                />
              </div>
            </label>

            {/* Company Name */}
            <label className="block sm:col-span-2">
              <span className={`mb-1.5 block text-xs font-semibold ${labelText}`}>
                {isAr ? 'اسم الشركة' : 'Company Name'}
              </span>
              <div className="relative">
                <Building2
                  className={`pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 ${mutedText}`}
                />
                <input
                  type="text"
                  value={config.company}
                  onChange={(e) => {
                    const nextCompany = e.target.value;
                    setConfig((prev) => ({
                      ...prev,
                      company: nextCompany,
                      logoText: nextCompany.trim() ? nextCompany.trim().toUpperCase() : prev.logoText,
                    }));
                  }}
                  placeholder={isAr ? 'مثال: Ashtar Studio' : 'e.g. Ashtar Studio'}
                  className={`w-full rounded-xl border py-2.5 pe-3 ps-9 text-sm font-medium transition focus:outline-none ${inputSurface}`}
                />
              </div>
            </label>
          </div>

          {/* Verified Badge Toggle Row */}
          <div
            className={`flex items-center justify-between gap-4 rounded-2xl border px-4 py-3.5 transition ${
              config.showVerifiedBadge
                ? isDark
                  ? 'border-sky-500/30 bg-sky-500/[0.08]'
                  : 'border-sky-200 bg-sky-50/70'
                : subSurface
            }`}
          >
            <div className="flex items-center gap-3">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  config.showVerifiedBadge
                    ? 'bg-sky-500 text-white shadow-xs shadow-sky-500/30'
                    : isDark
                    ? 'bg-white/[0.06] text-zinc-400'
                    : 'bg-slate-200/80 text-slate-500'
                }`}
              >
                <BadgeCheck className="h-5 w-5" />
              </span>
              <div>
                <div className="text-xs font-bold">
                  {isAr ? 'علامة التوثيق (Verified Badge)' : 'Verification Badge'}
                </div>
                <p className={`mt-0.5 text-[11px] ${mutedText}`}>
                  {isAr
                    ? 'إظهار شارة التوثيق الزرقاء بجانب اسمك داخل التوقيع'
                    : 'Show a verified checkmark badge next to your name in the signature'}
                </p>
              </div>
            </div>

            <ToggleSwitch
              checked={Boolean(config.showVerifiedBadge)}
              onChange={(v) => updateField('showVerifiedBadge', v)}
              isDark={isDark}
              ariaLabel={isAr ? 'تفعيل علامة التوثيق' : 'Toggle verification badge'}
            />
          </div>
        </div>
      </section>

      {/* ============================================================
          SECTION 2: QUICK LINKS (SOCIAL MEDIA + CUSTOM LINKS)
         ============================================================ */}
      <section className={`overflow-hidden rounded-3xl border transition-colors ${cardSurface}`}>
        {/* Card Header */}
        <div className={`flex items-center justify-between gap-3 border-b px-5 py-4 ${dividerLine}`}>
          <div className="flex items-center gap-3">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                isDark
                  ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/25'
                  : 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/80'
              }`}
            >
              02
            </span>
            <div>
              <h2 className="text-sm font-bold tracking-tight">
                {isAr ? 'الروابط السريعة (سوشيال ميديا ولينك مخصص)' : 'Quick Links & Social Media'}
              </h2>
              <p className={`text-[11.5px] ${mutedText}`}>
                {isAr
                  ? 'أضف حسابات السوشيال ميديا أو روابط مخصصة وتحكم في إظهار وإخفاء كل رابط'
                  : 'Manage social media profiles & custom links with individual on/off toggles'}
              </p>
            </div>
          </div>

          <span
            className={`shrink-0 rounded-xl px-2.5 py-1 text-[11px] font-bold ${
              isDark ? 'bg-white/[0.06] text-zinc-300' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {enabledSocialCount + enabledCustomCount} {isAr ? 'مفعّل' : 'active'}
          </span>
        </div>

        <div className="space-y-6 p-5">
          {/* Sub-part A: Social Media Links */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className={`text-xs font-bold uppercase tracking-wider ${mutedText}`}>
                {isAr ? 'حسابات السوشيال ميديا' : 'Social Media Links'}
              </span>
              <span className={`text-[11px] font-semibold ${mutedText}`}>
                {enabledSocialCount}/{config.socialLinks.length}
              </span>
            </div>

            <div className="space-y-2.5">
              {config.socialLinks.map((soc, idx) => {
                const meta = renderSocialBadge(soc.id);
                return (
                  <div
                    key={soc.id}
                    className={`flex flex-wrap items-center gap-2.5 rounded-2xl border px-3 py-2.5 transition sm:flex-nowrap ${subSurface} ${
                      !soc.enabled ? 'opacity-65' : ''
                    }`}
                  >
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl shadow-xs"
                      style={{ background: meta.bg }}
                    >
                      {meta.icon}
                    </span>

                    <span className="w-20 shrink-0 text-xs font-bold">{soc.label}</span>

                    <input
                      type="url"
                      value={soc.url}
                      onChange={(e) => handleSocialChange(idx, { url: e.target.value })}
                      placeholder={meta.placeholder}
                      dir="ltr"
                      className={`min-w-0 flex-1 rounded-xl border px-3 py-1.5 text-xs font-medium transition focus:outline-none ${inputSurface}`}
                    />

                    <ToggleSwitch
                      checked={soc.enabled}
                      onChange={(next) => handleSocialChange(idx, { enabled: next })}
                      isDark={isDark}
                      ariaLabel={`Toggle ${soc.label}`}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sub-part B: Custom Links */}
          <div className={`border-t pt-5 ${dividerLine}`}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-indigo-500" />
                <span className={`text-xs font-bold uppercase tracking-wider ${mutedText}`}>
                  {isAr ? 'روابط مخصصة (Custom Links)' : 'Custom Links'}
                </span>
              </div>

              <button
                type="button"
                onClick={handleAddCustomLink}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  isDark
                    ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isAr ? 'إضافة لينك مخصص' : 'Add Custom Link'}</span>
              </button>
            </div>

            {customLinks.length === 0 ? (
              <div
                className={`flex flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-6 text-center ${
                  isDark ? 'border-white/10 bg-white/[0.02]' : 'border-slate-300 bg-slate-50/70'
                }`}
              >
                <ExternalLink className={`h-5 w-5 ${mutedText}`} />
                <p className={`mt-2 text-xs font-medium ${mutedText}`}>
                  {isAr
                    ? 'لا توجد روابط مخصصة بعد. أضف رابط موقعك، بورتفوليو، أو حجز اجتماع.'
                    : 'No custom links yet. Add your portfolio, website, or booking page.'}
                </p>
                <button
                  type="button"
                  onClick={handleAddCustomLink}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-indigo-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isAr ? 'أضف أول رابط' : 'Add First Link'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {customLinks.map((link) => (
                  <div
                    key={link.id}
                    className={`flex flex-wrap items-center gap-2.5 rounded-2xl border p-3 transition sm:flex-nowrap ${subSurface} ${
                      !link.enabled ? 'opacity-65' : ''
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        isDark
                          ? 'bg-indigo-500/15 text-indigo-300'
                          : 'bg-indigo-50 text-indigo-600'
                      }`}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </span>

                    <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-[145px_1fr]">
                      <input
                        type="text"
                        value={link.label}
                        onChange={(e) => handleCustomLinkChange(link.id, { label: e.target.value })}
                        placeholder={isAr ? 'اسم الرابط (مثال: موقعي)' : 'Label (e.g. Portfolio)'}
                        className={`w-full rounded-xl border px-3 py-1.5 text-xs font-semibold transition focus:outline-none ${inputSurface}`}
                      />
                      <input
                        type="url"
                        value={link.url}
                        onChange={(e) => handleCustomLinkChange(link.id, { url: e.target.value })}
                        placeholder="https://example.com"
                        dir="ltr"
                        className={`w-full rounded-xl border px-3 py-1.5 text-xs font-medium transition focus:outline-none ${inputSurface}`}
                      />
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <ToggleSwitch
                        checked={link.enabled}
                        onChange={(next) => handleCustomLinkChange(link.id, { enabled: next })}
                        isDark={isDark}
                        ariaLabel={`Toggle ${link.label || 'custom link'}`}
                      />
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomLink(link.id)}
                        title={isAr ? 'حذف الرابط' : 'Delete link'}
                        className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                          isDark
                            ? 'border-white/[0.08] text-zinc-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-400'
                            : 'border-slate-200 text-slate-400 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600'
                        }`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
