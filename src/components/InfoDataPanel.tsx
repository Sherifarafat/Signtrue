import React, { useState } from 'react';
import {
  User,
  Briefcase,
  Mail,
  Phone,
  Building2,
  Upload,
  Trash2,
  Link2,
  Plus,
  Linkedin,
  Instagram,
  Youtube,
  Github,
  MessageCircle,
  Globe,
  Image as ImageIcon,
  X,
  Palette,
  Share2,
  Camera,
  Type,
  Crop,
} from 'lucide-react';
import type {
  AvatarShape,
  CustomLink,
  IconColorMode,
  SignatureConfig,
  SocialLink,
} from '../types/signature';
import { ACCENT_SWATCHES } from '../data/presets';
import { VerifiedBadgeIcon } from './VerifiedBadgeIcon';
import { ImageCropModal } from './ImageCropModal';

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
        bg: '#0000FF',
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
  const [activeTab, setActiveTab] = useState<'personal' | 'social' | 'custom'>('personal');
  const customLinks = config.customLinks ?? [];
  const [dragField, setDragField] = useState<'avatarUrl' | 'logoUrl' | null>(null);
  const [cropSourceUrl, setCropSourceUrl] = useState<string | null>(null);

  const updateField = <K extends keyof SignatureConfig>(key: K, value: SignatureConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const readImageFile = (file: File, field: 'avatarUrl' | 'logoUrl') => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        if (field === 'avatarUrl') {
          // Open interactive Crop Editor popup for Profile Photo
          setCropSourceUrl(dataUrl);
          return;
        }
        setConfig((prev) => ({
          ...prev,
          logoUrl: dataUrl,
          showLogo: true,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'avatarUrl' | 'logoUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readImageFile(file, field);
    e.target.value = '';
  };

  const handleImageDrop = (
    e: React.DragEvent<HTMLElement>,
    field: 'avatarUrl' | 'logoUrl'
  ) => {
    e.preventDefault();
    setDragField(null);
    const file = e.dataTransfer.files?.[0];
    if (file) readImageFile(file, field);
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

  const handleCustomLinkIconUpload = (
    id: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        handleCustomLinkChange(id, { iconUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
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
    <div className="mx-auto max-w-3xl space-y-4 pb-6">
      {/* ============================================================
          PINNED TOP 3-TAB BAR
         ============================================================ */}
      <div
        className={`sticky top-0 z-20 -mx-1 rounded-2xl border p-1.5 shadow-lg backdrop-blur-xl transition-colors ${
          isDark
            ? 'border-white/[0.09] bg-[#13141B]/95 shadow-black/40'
            : 'border-slate-200/90 bg-white/95 shadow-slate-900/5'
        }`}
      >
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              {
                id: 'personal' as const,
                label: isAr ? 'البيانات والصور' : 'Personal',
                icon: User,
              },
              {
                id: 'social' as const,
                label: isAr ? 'السوشيال' : 'Social Media',
                icon: Share2,
                count: enabledSocialCount,
              },
              {
                id: 'custom' as const,
                label: isAr ? 'روابط مخصصة' : 'Custom Links',
                icon: Link2,
                count: enabledCustomCount,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                  isActive
                    ? isDark
                      ? 'bg-[#252732] text-white shadow-xs ring-1 ring-white/10'
                      : 'bg-slate-900 text-white shadow-xs'
                    : isDark
                    ? 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
                {'count' in tab && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                      isActive
                        ? 'bg-white/15 text-white'
                        : isDark
                        ? 'bg-white/[0.06] text-zinc-400'
                        : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ============================================================
          TAB 1: PERSONAL & COMPANY INFO
         ============================================================ */}
      {activeTab === 'personal' && (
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Personal Photo Card */}
            <div
              className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${subSurface}`}
            >
              {/* Card Header */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                      isDark ? 'bg-white/[0.06] text-zinc-200' : 'bg-slate-200/70 text-slate-700'
                    }`}
                  >
                    <Camera className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-[13px] font-bold">
                    {isAr ? 'الصورة الشخصية' : 'Profile Photo'}
                  </span>
                </div>
                <ToggleSwitch
                  checked={config.showAvatar}
                  onChange={(v) => updateField('showAvatar', v)}
                  isDark={isDark}
                  ariaLabel={isAr ? 'إظهار الصورة الشخصية' : 'Show profile photo'}
                />
              </div>

              {/* Interactive Preview / Drag-and-Drop Stage */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragField('avatarUrl');
                }}
                onDragLeave={() => setDragField((prev) => (prev === 'avatarUrl' ? null : prev))}
                onDrop={(e) => handleImageDrop(e, 'avatarUrl')}
                className={`group relative mt-3.5 flex h-32 w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed transition-all ${
                  dragField === 'avatarUrl'
                    ? 'border-[#0000FF] bg-[#0000FF]/10 ring-2 ring-[#0000FF]/25'
                    : config.avatarUrl
                    ? isDark
                      ? 'border-white/10 bg-[#0D0E13]'
                      : 'border-slate-200/90 bg-white'
                    : isDark
                    ? 'border-white/15 bg-[#0D0E13]/70 hover:border-white/30 hover:bg-[#11131A]'
                    : 'border-slate-300 bg-white/80 hover:border-slate-400 hover:bg-white'
                } ${!config.showAvatar ? 'opacity-45 grayscale' : ''}`}
              >
                {config.avatarUrl ? (
                  <>
                    <div
                      className={`h-20 w-20 overflow-hidden border shadow-sm transition-all ${
                        config.avatarShape === 'circle'
                          ? 'rounded-full'
                          : config.avatarShape === 'rounded'
                          ? 'rounded-2xl'
                          : 'rounded-none'
                      } ${isDark ? 'border-white/15' : 'border-slate-200'}`}
                    >
                      <img
                        src={config.avatarUrl}
                        alt={config.fullName || 'Avatar'}
                        referrerPolicy="no-referrer"
                        crossOrigin="anonymous"
                        className="h-full w-full object-cover"
                      />
                    </div>

                    {/* Clean Action Pill Bar */}
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCropSourceUrl(config.avatarUrl)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                          isDark
                            ? 'border-white/10 bg-white/[0.06] text-zinc-100 hover:border-[#0000FF]/50 hover:bg-[#0000FF]/15'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#0000FF]/40 hover:bg-[#0000FF]/5'
                        }`}
                        title={isAr ? 'قص وضبط الصورة' : 'Crop & adjust photo'}
                      >
                        <Crop className="h-3 w-3 text-[#0000FF]" />
                        <span>{isAr ? 'قص' : 'Crop'}</span>
                      </button>
                      <label
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                          isDark
                            ? 'border-white/10 bg-white/[0.06] text-zinc-100 hover:bg-white/[0.12]'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Upload className="h-3 w-3 text-indigo-500" />
                        <span>{isAr ? 'تغيير' : 'Replace'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleImageUpload(e, 'avatarUrl')}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => updateField('avatarUrl', '')}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                          isDark
                            ? 'border-white/10 text-zinc-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-400'
                            : 'border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600'
                        }`}
                        title={isAr ? 'حذف الصورة' : 'Remove photo'}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </>
                ) : (
                  <label className="flex h-full w-full cursor-pointer flex-col items-center justify-center px-3 text-center">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-xl transition group-hover:scale-105 ${
                        isDark
                          ? 'bg-white/[0.06] text-indigo-400'
                          : 'bg-indigo-50 text-indigo-600'
                      }`}
                    >
                      <Upload className="h-4 w-4" />
                    </span>
                    <span className="mt-2 text-xs font-semibold">
                      {isAr ? 'ارفع صورتك أو اسحبها هنا' : 'Upload or drag photo'}
                    </span>
                    <span className={`mt-0.5 text-[10px] ${mutedText}`}>
                      PNG, JPG, WebP
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e, 'avatarUrl')}
                    />
                  </label>
                )}
              </div>

              {/* Footer: Clean Segmented Shape Selector */}
              <div
                className={`mt-3 grid grid-cols-3 gap-1 rounded-xl border p-1 ${
                  isDark
                    ? 'border-white/[0.07] bg-[#0D0E13]'
                    : 'border-slate-200/80 bg-white'
                }`}
              >
                {(
                  [
                    {
                      id: 'circle' as AvatarShape,
                      label: isAr ? 'دائرة' : 'Circle',
                      radiusClass: 'rounded-full',
                    },
                    {
                      id: 'square' as AvatarShape,
                      label: isAr ? 'شارب' : 'Sharp',
                      radiusClass: 'rounded-none',
                    },
                    {
                      id: 'rounded' as AvatarShape,
                      label: isAr ? 'كيرف' : 'Curved',
                      radiusClass: 'rounded-[4px]',
                    },
                  ] as const
                ).map((sh) => {
                  const active = config.avatarShape === sh.id;
                  return (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() => updateField('avatarShape', sh.id)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-bold transition ${
                        active
                          ? isDark
                            ? 'bg-white text-[#0B0D12] shadow-xs'
                            : 'bg-slate-900 text-white shadow-xs'
                          : isDark
                          ? 'text-zinc-400 hover:text-zinc-200'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      <span
                        className={`h-2.5 w-2.5 shrink-0 border-[1.75px] border-current ${sh.radiusClass}`}
                      />
                      <span>{sh.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Company Logo Card */}
            <div
              className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${subSurface}`}
            >
              {/* Card Header */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                      isDark ? 'bg-white/[0.06] text-zinc-200' : 'bg-slate-200/70 text-slate-700'
                    }`}
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-[13px] font-bold">
                    {isAr ? 'لوجو الشركة' : 'Company Logo'}
                  </span>
                </div>
                <ToggleSwitch
                  checked={config.showLogo}
                  onChange={(v) => updateField('showLogo', v)}
                  isDark={isDark}
                  ariaLabel={isAr ? 'إظهار لوجو الشركة' : 'Show company logo'}
                />
              </div>

              {/* Interactive Preview / Drag-and-Drop Stage */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragField('logoUrl');
                }}
                onDragLeave={() => setDragField((prev) => (prev === 'logoUrl' ? null : prev))}
                onDrop={(e) => handleImageDrop(e, 'logoUrl')}
                className={`group relative mt-3.5 flex h-32 w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed transition-all ${
                  dragField === 'logoUrl'
                    ? 'border-[#0000FF] bg-[#0000FF]/10 ring-2 ring-[#0000FF]/25'
                    : config.logoUrl
                    ? isDark
                      ? 'border-white/10 bg-[#0D0E13]'
                      : 'border-slate-200/90 bg-white'
                    : isDark
                    ? 'border-white/15 bg-[#0D0E13]/70 hover:border-white/30 hover:bg-[#11131A]'
                    : 'border-slate-300 bg-white/80 hover:border-slate-400 hover:bg-white'
                } ${!config.showLogo ? 'opacity-45 grayscale' : ''}`}
              >
                {config.logoUrl ? (
                  <>
                    <div className="flex h-16 max-w-[160px] items-center justify-center px-3">
                      <img
                        src={config.logoUrl}
                        alt={config.company || 'Company Logo'}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>

                    {/* Clean Action Pill Bar */}
                    <div className="mt-3 flex items-center gap-1.5">
                      <label
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                          isDark
                            ? 'border-white/10 bg-white/[0.06] text-zinc-100 hover:bg-white/[0.12]'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Upload className="h-3 w-3 text-indigo-500" />
                        <span>{isAr ? 'تغيير' : 'Replace'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleImageUpload(e, 'logoUrl')}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => updateField('logoUrl', '')}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                          isDark
                            ? 'border-white/10 text-zinc-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-400'
                            : 'border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600'
                        }`}
                        title={isAr ? 'حذف اللوجو' : 'Remove logo'}
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>{isAr ? 'حذف' : 'Remove'}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <label className="flex h-full w-full cursor-pointer flex-col items-center justify-center px-3 text-center">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-xl transition group-hover:scale-105 ${
                        isDark
                          ? 'bg-white/[0.06] text-indigo-400'
                          : 'bg-indigo-50 text-indigo-600'
                      }`}
                    >
                      <Upload className="h-4 w-4" />
                    </span>
                    <span className="mt-2 text-xs font-semibold">
                      {isAr ? 'ارفع اللوجو أو اسحبه هنا' : 'Upload or drag logo'}
                    </span>
                    <span className={`mt-0.5 text-[10px] ${mutedText}`}>
                      {isAr ? 'PNG أو SVG شفاف' : 'Transparent PNG or SVG'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e, 'logoUrl')}
                    />
                  </label>
                )}
              </div>

              {/* Footer: Matching Compact Logo Text Input */}
              <div
                className={`mt-3 flex items-center gap-2 rounded-xl border px-2.5 py-1.5 ${
                  isDark
                    ? 'border-white/[0.07] bg-[#0D0E13]'
                    : 'border-slate-200/80 bg-white'
                }`}
              >
                <Type className={`h-3.5 w-3.5 shrink-0 ${mutedText}`} />
                <input
                  type="text"
                  value={config.logoText}
                  onChange={(e) => updateField('logoText', e.target.value)}
                  placeholder={isAr ? 'نص اللوجو البديل (اسم الشركة)' : 'Logo text fallback (company name)'}
                  className={`w-full bg-transparent text-[11px] font-semibold outline-none ${
                    isDark
                      ? 'text-zinc-200 placeholder-zinc-500'
                      : 'text-slate-800 placeholder-slate-400'
                  }`}
                />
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
                      logoText: nextCompany.trim().toUpperCase(),
                    }));
                  }}
                  placeholder={isAr ? 'أدخل اسم شركتك' : 'Enter your company name'}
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
                    ? 'bg-[#0B5CFF]/15'
                    : isDark
                    ? 'bg-white/[0.06] opacity-60'
                    : 'bg-slate-200/80 opacity-60'
                }`}
              >
                <VerifiedBadgeIcon className="h-5 w-5" />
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
      )}

      {/* ============================================================
          TAB 2: SOCIAL MEDIA LINKS
         ============================================================ */}
      {activeTab === 'social' && (
      <section className={`overflow-hidden rounded-3xl border transition-colors ${cardSurface}`}>
        <div className="p-5">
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

            {/* Social Icon Color Mode Selector (Default Colored | Black | Custom Brand Color) */}
            {(() => {
              const socialMode: IconColorMode = config.socialIconStyle ?? 'brand';
              const socialColor = config.socialIconColor ?? config.accentColor;
              return (
                <div className={`mb-3.5 rounded-2xl border p-3 ${subSurface}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${mutedText}`}>
                      <Palette className="h-3.5 w-3.5 text-indigo-500" />
                      <span>{isAr ? 'لون أيقونات السوشيال' : 'Icon Color Style'}</span>
                    </span>

                    <div
                      className={`inline-flex items-center rounded-xl border p-0.5 ${
                        isDark ? 'border-white/[0.08] bg-[#121318]' : 'border-slate-200 bg-white'
                      }`}
                    >
                      {(
                        [
                          {
                            id: 'brand' as IconColorMode,
                            label: isAr ? 'ملون (الافتراضي)' : 'Default',
                            dot: 'linear-gradient(135deg, #0A66C2, #E1306C, #22C55E)',
                          },
                          {
                            id: 'black' as IconColorMode,
                            label: isAr ? 'أسود' : 'Black',
                            dot: '#111827',
                          },
                          {
                            id: 'custom' as IconColorMode,
                            label: isAr ? 'لون الهوية' : 'Brand Color',
                            dot: socialColor,
                          },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateField('socialIconStyle', opt.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                            socialMode === opt.id
                              ? isDark
                                ? 'bg-white text-[#0B0D12] shadow-xs'
                                : 'bg-slate-900 text-white shadow-xs'
                              : isDark
                              ? 'text-zinc-400 hover:text-zinc-200'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/15"
                            style={{ background: opt.dot }}
                          />
                          <span>{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {socialMode === 'custom' && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed pt-2.5 border-white/10">
                      {ACCENT_SWATCHES.map((col) => (
                        <button
                          key={`soc-col-${col}`}
                          type="button"
                          onClick={() => updateField('socialIconColor', col)}
                          className={`h-6 w-6 rounded-full border-2 transition ${
                            socialColor.toLowerCase() === col.toLowerCase()
                              ? isDark
                                ? 'scale-110 border-white'
                                : 'scale-110 border-slate-950'
                              : 'border-transparent opacity-80 hover:scale-105 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: col }}
                          aria-label={col}
                        />
                      ))}
                      <label
                        className={`ms-auto inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                          isDark
                            ? 'border-white/10 bg-[#121318] text-zinc-200'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <input
                          type="color"
                          value={socialColor}
                          onChange={(e) => updateField('socialIconColor', e.target.value)}
                          className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                        />
                        <span className="font-mono uppercase">{socialColor}</span>
                      </label>
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="space-y-2.5">
              {config.socialLinks.map((soc, idx) => {
                const meta = renderSocialBadge(soc.id);
                const socialMode: IconColorMode = config.socialIconStyle ?? 'brand';
                const socialColor = config.socialIconColor ?? config.accentColor;
                const badgeBg =
                  socialMode === 'black'
                    ? '#111827'
                    : socialMode === 'custom'
                    ? socialColor
                    : meta.bg;

                return (
                  <div
                    key={soc.id}
                    className={`flex flex-wrap items-center gap-2.5 rounded-2xl border px-3 py-2.5 transition sm:flex-nowrap ${subSurface} ${
                      !soc.enabled ? 'opacity-65' : ''
                    }`}
                  >
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl shadow-xs transition-colors"
                      style={{ background: badgeBg }}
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
        </div>
      </section>
      )}

      {/* ============================================================
          TAB 3: CUSTOM LINKS
         ============================================================ */}
      {activeTab === 'custom' && (
      <section className={`overflow-hidden rounded-3xl border transition-colors ${cardSurface}`}>
        <div className="p-5">
          <div>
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

            {/* Custom Links Icon Color Mode Selector (Default Colored | Black | Custom Brand Color) */}
            {(() => {
              const customMode: IconColorMode = config.customLinkIconStyle ?? 'brand';
              const customColor = config.customLinkIconColor ?? config.accentColor;
              return (
                <div className={`mb-3.5 rounded-2xl border p-3 ${subSurface}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${mutedText}`}>
                      <Palette className="h-3.5 w-3.5 text-indigo-500" />
                      <span>{isAr ? 'لون أيقونات الروابط المخصصة' : 'Custom Link Icon Style'}</span>
                    </span>

                    <div
                      className={`inline-flex items-center rounded-xl border p-0.5 ${
                        isDark ? 'border-white/[0.08] bg-[#121318]' : 'border-slate-200 bg-white'
                      }`}
                    >
                      {(
                        [
                          {
                            id: 'brand' as IconColorMode,
                            label: isAr ? 'ملون (الافتراضي)' : 'Default',
                            dot: 'linear-gradient(135deg, #0000FF, #0EA5E9, #10B981)',
                          },
                          {
                            id: 'black' as IconColorMode,
                            label: isAr ? 'أسود' : 'Black',
                            dot: '#111827',
                          },
                          {
                            id: 'custom' as IconColorMode,
                            label: isAr ? 'لون الهوية' : 'Brand Color',
                            dot: customColor,
                          },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateField('customLinkIconStyle', opt.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                            customMode === opt.id
                              ? isDark
                                ? 'bg-white text-[#0B0D12] shadow-xs'
                                : 'bg-slate-900 text-white shadow-xs'
                              : isDark
                              ? 'text-zinc-400 hover:text-zinc-200'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/15"
                            style={{ background: opt.dot }}
                          />
                          <span>{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {customMode === 'custom' && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed pt-2.5 border-white/10">
                      {ACCENT_SWATCHES.map((col) => (
                        <button
                          key={`cl-col-${col}`}
                          type="button"
                          onClick={() => updateField('customLinkIconColor', col)}
                          className={`h-6 w-6 rounded-full border-2 transition ${
                            customColor.toLowerCase() === col.toLowerCase()
                              ? isDark
                                ? 'scale-110 border-white'
                                : 'scale-110 border-slate-950'
                              : 'border-transparent opacity-80 hover:scale-105 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: col }}
                          aria-label={col}
                        />
                      ))}
                      <label
                        className={`ms-auto inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                          isDark
                            ? 'border-white/10 bg-[#121318] text-zinc-200'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <input
                          type="color"
                          value={customColor}
                          onChange={(e) => updateField('customLinkIconColor', e.target.value)}
                          className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                        />
                        <span className="font-mono uppercase">{customColor}</span>
                      </label>
                    </div>
                  )}
                </div>
              );
            })()}

            {customLinks.length === 0 ? (
              <div
                className={`flex flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-6 text-center ${
                  isDark ? 'border-white/10 bg-white/[0.02]' : 'border-slate-300 bg-slate-50/70'
                }`}
              >
                <Link2 className={`h-5 w-5 ${mutedText}`} />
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
                {customLinks.map((link) => {
                  const customMode: IconColorMode = config.customLinkIconStyle ?? 'brand';
                  const customColor = config.customLinkIconColor ?? config.accentColor;
                  const resolvedColor =
                    customMode === 'black'
                      ? '#111827'
                      : customMode === 'custom'
                      ? customColor
                      : config.accentColor;

                  return (
                    <div
                      key={link.id}
                      className={`flex flex-wrap items-center gap-2.5 rounded-2xl border p-3 transition sm:flex-nowrap ${subSurface} ${
                        !link.enabled ? 'opacity-65' : ''
                      }`}
                    >
                      {/* Clickable Custom Icon Upload / Preview Slot */}
                      <div className="relative shrink-0">
                        <label
                          title={
                            isAr
                              ? 'ارفع أيقونة مخصصة (أو اترك الافتراضية)'
                              : 'Upload custom icon (or keep default link icon)'
                          }
                          className="group relative flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-xl border transition hover:scale-105"
                          style={
                            link.iconUrl
                              ? {
                                  borderColor:
                                    customMode === 'custom'
                                      ? `${customColor}66`
                                      : customMode === 'black'
                                      ? '#11182744'
                                      : isDark
                                      ? 'rgba(255,255,255,0.12)'
                                      : '#E2E8F0',
                                  backgroundColor:
                                    customMode === 'custom'
                                      ? `${customColor}14`
                                      : isDark
                                      ? '#121318'
                                      : '#FFFFFF',
                                }
                              : {
                                  borderColor: `${resolvedColor}35`,
                                  backgroundColor:
                                    customMode === 'black'
                                      ? '#111827'
                                      : `${resolvedColor}18`,
                                  color: customMode === 'black' ? '#FFFFFF' : resolvedColor,
                                }
                          }
                        >
                          {link.iconUrl ? (
                            <img
                              src={link.iconUrl}
                              alt={link.label || 'Link icon'}
                              className="h-5 w-5 object-contain"
                              style={
                                customMode === 'black'
                                  ? { filter: isDark ? 'brightness(0) invert(1)' : 'brightness(0)' }
                                  : undefined
                              }
                            />
                          ) : (
                            <Link2 className="h-4 w-4" />
                          )}
                          <span className="absolute inset-0 flex items-center justify-center bg-black/55 opacity-0 transition group-hover:opacity-100">
                            <Upload className="h-3.5 w-3.5 text-white" />
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleCustomLinkIconUpload(link.id, e)}
                            className="hidden"
                          />
                        </label>

                        {link.iconUrl && (
                          <button
                            type="button"
                            onClick={() => handleCustomLinkChange(link.id, { iconUrl: undefined })}
                            title={isAr ? 'إرجاع الأيقونة الافتراضية' : 'Reset to default link icon'}
                            className="absolute -end-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-white shadow-xs transition hover:bg-rose-600"
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </div>

                      <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-[135px_1fr]">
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
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
      )}

      {/* Interactive Profile Photo Crop Editor Popup */}
      {cropSourceUrl && (
        <ImageCropModal
          imageSrc={cropSourceUrl}
          initialShape={config.avatarShape}
          isDark={isDark}
          isAr={isAr}
          onCancel={() => setCropSourceUrl(null)}
          onApply={(croppedDataUrl, nextShape) => {
            setConfig((prev) => ({
              ...prev,
              avatarUrl: croppedDataUrl,
              avatarShape: nextShape,
              showAvatar: true,
            }));
            setCropSourceUrl(null);
          }}
        />
      )}
    </div>
  );
};
