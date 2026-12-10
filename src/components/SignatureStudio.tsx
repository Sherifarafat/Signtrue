import React, { useState } from 'react';
import {
  LayoutTemplate,
  User,
  Sparkles,
  Share2,
  Palette,
  Copy,
  Check,
  Code2,
  Download,
  Save,
  RotateCcw,
  Sun,
  Moon,
  Smartphone,
  Mail,
  Upload,
  HelpCircle,
  X,
  FileCode,
} from 'lucide-react';
import type {
  AvatarAnimation,
  AvatarShape,
  CtaAnimation,
  EmailClientMode,
  Language,
  SignatureConfig,
  SignatureFont,
  SocialAnimation,
} from '../types/signature';
import { getT } from '../data/i18n';
import { ACCENT_SWATCHES, CURATED_AVATARS, TEMPLATE_CATALOG } from '../data/presets';
import { SignaturePreview } from './SignaturePreview';
import {
  copyRichSignatureToClipboard,
  generateAnimatedSvgCard,
  generateEmailSignatureHtml,
  triggerFileDownload,
} from '../utils/htmlGenerator';

interface SignatureStudioProps {
  lang: Language;
  config: SignatureConfig;
  setConfig: React.Dispatch<React.SetStateAction<SignatureConfig>>;
  onSaveSignature: (sig: SignatureConfig) => void;
}

type StudioTab = 'templates' | 'details' | 'motion' | 'social' | 'design';

export const SignatureStudio: React.FC<SignatureStudioProps> = ({
  lang,
  config,
  setConfig,
  onSaveSignature,
}) => {
  const t = getT(lang);
  const [activeTab, setActiveTab] = useState<StudioTab>('details');
  const [clientMode, setClientMode] = useState<EmailClientMode>('gmail');
  const [darkInbox, setDarkInbox] = useState(false);
  const [replayKey, setReplayKey] = useState(0);

  // Feedback states
  const [copiedRich, setCopiedRich] = useState(false);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [installTab, setInstallTab] = useState<'gmail' | 'apple' | 'outlook'>('gmail');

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
        updateField(field, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCopyRich = async () => {
    const html = generateEmailSignatureHtml(config);
    await copyRichSignatureToClipboard(html);
    setCopiedRich(true);
    setTimeout(() => setCopiedRich(false), 2600);
  };

  const handleCopyRawHtml = async () => {
    const html = generateEmailSignatureHtml(config);
    await navigator.clipboard.writeText(html);
    setCopiedHtml(true);
    setTimeout(() => setCopiedHtml(false), 2200);
  };

  const handleDownloadHtml = () => {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${config.fullName} — Email Signature</title></head><body style="padding:24px;background:#ffffff;">${generateEmailSignatureHtml(config)}</body></html>`;
    const slug = config.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'signature';
    triggerFileDownload(html, `${slug}-esignature.html`, 'text/html;charset=utf-8');
  };

  const handleDownloadSvg = () => {
    const svg = generateAnimatedSvgCard(config);
    const slug = config.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'signature';
    triggerFileDownload(svg, `${slug}-animated-card.svg`, 'image/svg+xml;charset=utf-8');
  };

  const handleSave = () => {
    onSaveSignature({
      ...config,
      updatedAt: lang === 'ar' ? 'الآن' : 'Just now',
      status: 'active',
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  const tabs: { id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'templates', label: t.studio.tabs.templates, icon: LayoutTemplate },
    { id: 'details', label: t.studio.tabs.details, icon: User },
    { id: 'motion', label: t.studio.tabs.motion, icon: Sparkles },
    { id: 'social', label: t.studio.tabs.social, icon: Share2 },
    { id: 'design', label: t.studio.tabs.design, icon: Palette },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F6F7FB]">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Studio Top Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl">
              {t.studio.title}
            </h1>
            <p className="text-xs text-slate-500 sm:text-sm">{t.studio.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowInstallModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
            >
              <HelpCircle className="h-3.5 w-3.5 text-indigo-600" />
              <span>{t.studio.actions.installGuide}</span>
            </button>

            <button
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition hover:border-indigo-300 hover:text-indigo-700"
            >
              {savedNotice ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Save className="h-3.5 w-3.5 text-indigo-600" />
              )}
              <span>{savedNotice ? t.studio.actions.savedDashboard : t.studio.actions.saveDashboard}</span>
            </button>

            <button
              onClick={handleCopyRich}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm shadow-indigo-500/25 transition hover:bg-indigo-700 sm:text-sm"
            >
              {copiedRich ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copiedRich ? t.studio.actions.copiedRich : t.studio.actions.copyRich}</span>
            </button>
          </div>
        </div>

        {/* Main 2-Column Studio Grid */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* LEFT WORKBENCH CONTROLS */}
          <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs lg:col-span-5">
            {/* Horizontal Tab Bar */}
            <div className="flex overflow-x-auto border-b border-slate-100 bg-slate-50/70 p-2">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                      active
                        ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200/70'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Panel Body */}
            <div className="max-h-[680px] space-y-5 overflow-y-auto p-5">
              {/* -------- TAB 1: TEMPLATES -------- */}
              {activeTab === 'templates' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {TEMPLATE_CATALOG.map((tpl) => {
                    const selected = config.template === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        onClick={() => {
                          updateField('template', tpl.id);
                          setReplayKey((k) => k + 1);
                        }}
                        className={`rounded-2xl border p-4 text-start transition ${
                          selected
                            ? 'border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-500/20'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold text-slate-950">
                            {lang === 'ar' ? tpl.nameAr : tpl.nameEn}
                          </span>
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: tpl.accent }}
                          />
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                          {lang === 'ar' ? tpl.descAr : tpl.descEn}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* -------- TAB 2: DETAILS -------- */}
              {activeTab === 'details' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-xs font-bold text-slate-700">
                        {t.studio.fields.fullName}
                      </span>
                      <input
                        type="text"
                        value={config.fullName}
                        onChange={(e) => updateField('fullName', e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-bold text-slate-700">
                        {t.studio.fields.jobTitle}
                      </span>
                      <input
                        type="text"
                        value={config.jobTitle}
                        onChange={(e) => updateField('jobTitle', e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-xs font-bold text-slate-700">
                        {t.studio.fields.company}
                      </span>
                      <input
                        type="text"
                        value={config.company}
                        onChange={(e) => updateField('company', e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-bold text-slate-700">
                        {t.studio.fields.department}
                      </span>
                      <input
                        type="text"
                        value={config.department}
                        onChange={(e) => updateField('department', e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-xs font-bold text-slate-700">
                        {t.studio.fields.email}
                      </span>
                      <input
                        type="email"
                        value={config.email}
                        onChange={(e) => updateField('email', e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-bold text-slate-700">
                        {t.studio.fields.phone}
                      </span>
                      <input
                        type="text"
                        value={config.phone}
                        onChange={(e) => updateField('phone', e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-xs font-bold text-slate-700">
                        {t.studio.fields.website}
                      </span>
                      <input
                        type="text"
                        value={config.website}
                        onChange={(e) => updateField('website', e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-bold text-slate-700">
                        {t.studio.fields.location}
                      </span>
                      <input
                        type="text"
                        value={config.location}
                        onChange={(e) => updateField('location', e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </label>
                  </div>

                  {/* Animated Handwritten Sign-Off */}
                  <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-indigo-950">
                        {t.studio.fields.showSignOff}
                      </span>
                      <input
                        type="checkbox"
                        checked={config.showSignOff}
                        onChange={(e) => {
                          updateField('showSignOff', e.target.checked);
                          setReplayKey((k) => k + 1);
                        }}
                        className="h-4 w-4 accent-indigo-600"
                      />
                    </div>
                    {config.showSignOff && (
                      <input
                        type="text"
                        value={config.signOffText}
                        onChange={(e) => updateField('signOffText', e.target.value)}
                        placeholder="Warm regards, Elena"
                        className="mt-2.5 w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                    )}
                  </div>
                </div>
              )}

              {/* -------- TAB 3: MEDIA & AI MOTION -------- */}
              {activeTab === 'motion' && (
                <div className="space-y-5">
                  {/* Profile Photo Section */}
                  <div className="rounded-2xl border border-slate-200/80 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900">
                        {t.studio.fields.showAvatar}
                      </span>
                      <input
                        type="checkbox"
                        checked={config.showAvatar}
                        onChange={(e) => updateField('showAvatar', e.target.checked)}
                        className="h-4 w-4 accent-indigo-600"
                      />
                    </div>

                    {config.showAvatar && (
                      <div className="mt-4 space-y-4">
                        {/* Preset Avatars + Upload */}
                        <div className="flex flex-wrap items-center gap-2">
                          {CURATED_AVATARS.map((av) => (
                            <button
                              key={av.id}
                              onClick={() => updateField('avatarUrl', av.url)}
                              className={`h-11 w-11 overflow-hidden rounded-xl border-2 transition ${
                                config.avatarUrl === av.url
                                  ? 'scale-105 border-indigo-600'
                                  : 'border-slate-200 opacity-75 hover:opacity-100'
                              }`}
                            >
                              <img src={av.url} alt={av.label} className="h-full w-full object-cover" />
                            </button>
                          ))}
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:border-indigo-400 hover:text-indigo-700">
                            <Upload className="h-3.5 w-3.5" />
                            <span>{t.studio.fields.uploadPhoto}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleImageUpload(e, 'avatarUrl')}
                            />
                          </label>
                        </div>

                        {/* Size Slider */}
                        <div>
                          <div className="flex justify-between text-xs font-semibold text-slate-600">
                            <span>{t.studio.fields.avatarSize}</span>
                            <span>{config.avatarSize}px</span>
                          </div>
                          <input
                            type="range"
                            min={54}
                            max={102}
                            value={config.avatarSize}
                            onChange={(e) => updateField('avatarSize', Number(e.target.value))}
                            className="mt-1.5 w-full accent-indigo-600"
                          />
                        </div>

                        {/* Shape */}
                        <div>
                          <span className="text-xs font-bold text-slate-700">
                            {t.studio.fields.avatarShape}
                          </span>
                          <div className="mt-1.5 grid grid-cols-3 gap-2">
                            {(['circle', 'rounded', 'square'] as AvatarShape[]).map((sh) => (
                              <button
                                key={sh}
                                onClick={() => updateField('avatarShape', sh)}
                                className={`rounded-xl border py-1.5 text-xs font-semibold capitalize transition ${
                                  config.avatarShape === sh
                                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                {sh}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Avatar Animation */}
                        <div>
                          <span className="text-xs font-bold text-slate-700">
                            {t.studio.fields.avatarAnimation}
                          </span>
                          <div className="mt-1.5 grid grid-cols-5 gap-1.5">
                            {(['none', 'pulse', 'float', 'shimmer', 'spin'] as AvatarAnimation[]).map(
                              (anim) => (
                                <button
                                  key={anim}
                                  onClick={() => {
                                    updateField('avatarAnimation', anim);
                                    setReplayKey((k) => k + 1);
                                  }}
                                  className={`rounded-xl border py-1.5 text-[11px] font-bold capitalize transition ${
                                    config.avatarAnimation === anim
                                      ? 'border-indigo-600 bg-indigo-600 text-white'
                                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                  }`}
                                >
                                  {anim}
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* AI Brand Logo Badge Section */}
                  <div className="rounded-2xl border border-slate-200/80 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900">
                        {t.studio.fields.showLogo}
                      </span>
                      <input
                        type="checkbox"
                        checked={config.showLogo}
                        onChange={(e) => updateField('showLogo', e.target.checked)}
                        className="h-4 w-4 accent-indigo-600"
                      />
                    </div>

                    {config.showLogo && (
                      <div className="mt-3 space-y-3">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={config.logoText}
                            onChange={(e) => updateField('logoText', e.target.value)}
                            placeholder="BRAND"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                          />
                          <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
                            <Upload className="h-3.5 w-3.5" />
                            <span>{t.studio.fields.uploadLogo}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleImageUpload(e, 'logoUrl')}
                            />
                          </label>
                        </div>

                        <div>
                          <span className="text-xs font-bold text-slate-700">
                            {t.studio.fields.logoAnimation}
                          </span>
                          <div className="mt-1.5 grid grid-cols-5 gap-1.5">
                            {(['none', 'shimmer', 'pulse', 'float', 'spin'] as AvatarAnimation[]).map(
                              (anim) => (
                                <button
                                  key={anim}
                                  onClick={() => updateField('logoAnimation', anim)}
                                  className={`rounded-xl border py-1.5 text-[11px] font-bold capitalize transition ${
                                    config.logoAnimation === anim
                                      ? 'border-indigo-600 bg-indigo-600 text-white'
                                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                  }`}
                                >
                                  {anim}
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* -------- TAB 4: SOCIAL & CTA -------- */}
              {activeTab === 'social' && (
                <div className="space-y-5">
                  {/* Social Animation Sequence */}
                  <div>
                    <span className="text-xs font-bold text-slate-700">
                      {t.studio.fields.socialAnimation}
                    </span>
                    <div className="mt-1.5 grid grid-cols-5 gap-1.5">
                      {(['none', 'wave', 'pop', 'glow', 'slide'] as SocialAnimation[]).map((anim) => (
                        <button
                          key={anim}
                          onClick={() => {
                            updateField('socialAnimation', anim);
                            setReplayKey((k) => k + 1);
                          }}
                          className={`rounded-xl border py-1.5 text-[11px] font-bold capitalize transition ${
                            config.socialAnimation === anim
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {anim}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Social Links List */}
                  <div className="space-y-2">
                    {config.socialLinks.map((soc, idx) => (
                      <div
                        key={soc.id}
                        className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/50 px-3 py-2"
                      >
                        <input
                          type="checkbox"
                          checked={soc.enabled}
                          onChange={(e) => {
                            const next = [...config.socialLinks];
                            next[idx] = { ...soc, enabled: e.target.checked };
                            updateField('socialLinks', next);
                          }}
                          className="h-4 w-4 accent-indigo-600"
                        />
                        <span className="w-20 text-xs font-bold text-slate-800">{soc.label}</span>
                        <input
                          type="url"
                          value={soc.url}
                          onChange={(e) => {
                            const next = [...config.socialLinks];
                            next[idx] = { ...soc, url: e.target.value };
                            updateField('socialLinks', next);
                          }}
                          className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>

                  {/* CTA Button */}
                  <div className="rounded-2xl border border-slate-200/80 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900">
                        {t.studio.fields.showCta}
                      </span>
                      <input
                        type="checkbox"
                        checked={config.showCta}
                        onChange={(e) => updateField('showCta', e.target.checked)}
                        className="h-4 w-4 accent-indigo-600"
                      />
                    </div>
                    {config.showCta && (
                      <div className="mt-3 space-y-2.5">
                        <input
                          type="text"
                          value={config.ctaText}
                          onChange={(e) => updateField('ctaText', e.target.value)}
                          placeholder={t.studio.fields.ctaText}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                        />
                        <input
                          type="url"
                          value={config.ctaUrl}
                          onChange={(e) => updateField('ctaUrl', e.target.value)}
                          placeholder={t.studio.fields.ctaUrl}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
                        />
                        <div className="grid grid-cols-3 gap-1.5">
                          {(['none', 'shimmer', 'pulse'] as CtaAnimation[]).map((ca) => (
                            <button
                              key={ca}
                              onClick={() => updateField('ctaAnimation', ca)}
                              className={`rounded-xl border py-1.5 text-[11px] font-bold capitalize transition ${
                                config.ctaAnimation === ca
                                  ? 'border-indigo-600 bg-indigo-600 text-white'
                                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              {ca}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Promo Banner */}
                  <div className="rounded-2xl border border-slate-200/80 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900">
                        {t.studio.fields.showBanner}
                      </span>
                      <input
                        type="checkbox"
                        checked={config.showBanner}
                        onChange={(e) => updateField('showBanner', e.target.checked)}
                        className="h-4 w-4 accent-indigo-600"
                      />
                    </div>
                    {config.showBanner && (
                      <div className="mt-3 space-y-2">
                        <input
                          type="text"
                          value={config.bannerText}
                          onChange={(e) => updateField('bannerText', e.target.value)}
                          placeholder={t.studio.fields.bannerText}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-semibold text-slate-900"
                        />
                        <input
                          type="text"
                          value={config.bannerSubtext}
                          onChange={(e) => updateField('bannerSubtext', e.target.value)}
                          placeholder={t.studio.fields.bannerSubtext}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-700"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* -------- TAB 5: DESIGN -------- */}
              {activeTab === 'design' && (
                <div className="space-y-5">
                  {/* Accent Color Swatches */}
                  <div>
                    <span className="text-xs font-bold text-slate-700">
                      {t.studio.fields.accentColor}
                    </span>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {ACCENT_SWATCHES.map((col) => (
                        <button
                          key={col}
                          onClick={() => updateField('accentColor', col)}
                          className={`h-8 w-8 rounded-full border-2 transition ${
                            config.accentColor.toLowerCase() === col.toLowerCase()
                              ? 'scale-110 border-slate-950 shadow-sm'
                              : 'border-white shadow-xs hover:scale-105'
                          }`}
                          style={{ backgroundColor: col }}
                          aria-label={col}
                        />
                      ))}
                      <input
                        type="color"
                        value={config.accentColor}
                        onChange={(e) => updateField('accentColor', e.target.value)}
                        className="h-8 w-10 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5"
                      />
                    </div>
                  </div>

                  {/* Font Family */}
                  <div>
                    <span className="text-xs font-bold text-slate-700">
                      {t.studio.fields.fontFamily}
                    </span>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'jakarta', label: 'Plus Jakarta Sans' },
                          { id: 'inter', label: 'Inter Clean' },
                          { id: 'playfair', label: 'Playfair Editorial' },
                          { id: 'cairo', label: 'Cairo (Arabic/EN)' },
                        ] as { id: SignatureFont; label: string }[]
                      ).map((f) => (
                        <button
                          key={f.id}
                          onClick={() => updateField('fontFamily', f.id)}
                          className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                            config.fontFamily === f.id
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Font Size Slider */}
                  <div>
                    <div className="flex justify-between text-xs font-bold text-slate-700">
                      <span>{t.studio.fields.fontSize}</span>
                      <span>{config.fontSize}px</span>
                    </div>
                    <input
                      type="range"
                      min={11}
                      max={15}
                      value={config.fontSize}
                      onChange={(e) => updateField('fontSize', Number(e.target.value))}
                      className="mt-1.5 w-full accent-indigo-600"
                    />
                  </div>

                  {/* Toggles */}
                  <div className="space-y-3 rounded-2xl border border-slate-200/80 p-4">
                    <label className="flex items-center justify-between text-xs font-bold text-slate-800">
                      <span>{t.studio.fields.showDivider}</span>
                      <input
                        type="checkbox"
                        checked={config.showDivider}
                        onChange={(e) => updateField('showDivider', e.target.checked)}
                        className="h-4 w-4 accent-indigo-600"
                      />
                    </label>
                    <label className="flex items-center justify-between text-xs font-bold text-slate-800">
                      <span>{t.studio.fields.showDisclaimer}</span>
                      <input
                        type="checkbox"
                        checked={config.showDisclaimer}
                        onChange={(e) => updateField('showDisclaimer', e.target.checked)}
                        className="h-4 w-4 accent-indigo-600"
                      />
                    </label>
                    {config.showDisclaimer && (
                      <textarea
                        rows={2}
                        value={config.disclaimerText}
                        onChange={(e) => updateField('disclaimerText', e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-xs text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT LIVE STAGE & EXPORTER */}
          <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-7">
            {/* Inbox Environment Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white px-4 py-2.5 shadow-2xs">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'gmail', label: 'Gmail' },
                    { id: 'apple', label: 'Apple Mail' },
                    { id: 'outlook', label: 'Outlook' },
                    { id: 'mobile', label: 'Mobile' },
                  ] as { id: EmailClientMode; label: string }[]
                ).map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setClientMode(c.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      clientMode === c.id
                        ? 'bg-slate-950 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {c.id === 'mobile' ? (
                      <Smartphone className="h-3.5 w-3.5" />
                    ) : (
                      <Mail className="h-3.5 w-3.5" />
                    )}
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setDarkInbox((d) => !d)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                >
                  {darkInbox ? <Sun className="h-3.5 w-3.5 text-amber-500" /> : <Moon className="h-3.5 w-3.5 text-indigo-600" />}
                  <span>{darkInbox ? t.studio.actions.lightInbox : t.studio.actions.darkInbox}</span>
                </button>
                <button
                  onClick={() => setReplayKey((k) => k + 1)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t.studio.actions.replay}</span>
                </button>
              </div>
            </div>

            {/* Live Inbox Preview */}
            <div className="rounded-3xl bg-studio-dots p-3 sm:p-5">
              <SignaturePreview
                config={config}
                darkInbox={darkInbox}
                replayKey={replayKey}
                showInboxChrome
                clientMode={clientMode}
              />
            </div>

            {/* Export Action Strip */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <button
                onClick={handleCopyRich}
                className="flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
              >
                {copiedRich ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copiedRich ? t.studio.actions.copiedRich : t.studio.actions.copyRich}</span>
              </button>

              <button
                onClick={handleCopyRawHtml}
                className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-800 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
              >
                {copiedHtml ? <Check className="h-4 w-4 text-emerald-600" /> : <Code2 className="h-4 w-4 text-indigo-600" />}
                <span>{copiedHtml ? t.studio.actions.copiedHtml : t.studio.actions.copyHtml}</span>
              </button>

              <button
                onClick={handleDownloadHtml}
                className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-800 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
              >
                <FileCode className="h-4 w-4 text-indigo-600" />
                <span>{t.studio.actions.downloadHtml}</span>
              </button>

              <button
                onClick={handleDownloadSvg}
                className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-800 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
              >
                <Download className="h-4 w-4 text-indigo-600" />
                <span>{t.studio.actions.downloadSvg}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== INSTALL GUIDE MODAL ==================== */}
      {showInstallModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-extrabold text-slate-950">
                  {t.studio.installModal.title}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">{t.studio.installModal.subtitle}</p>
              </div>
              <button
                onClick={() => setShowInstallModal(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex gap-2 border-b border-slate-100 pb-3">
              {(
                [
                  { id: 'gmail', label: 'Gmail' },
                  { id: 'apple', label: 'Apple Mail' },
                  { id: 'outlook', label: 'Outlook' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setInstallTab(tab.id)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                    installTab === tab.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <ol className="mt-4 space-y-3 text-sm text-slate-700">
              {(installTab === 'gmail'
                ? t.studio.installModal.gmailSteps
                : installTab === 'apple'
                ? t.studio.installModal.appleSteps
                : t.studio.installModal.outlookSteps
              ).map((step, i) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-extrabold text-indigo-700">
                    {i + 1}
                  </span>
                  <span className="pt-0.5 text-xs leading-relaxed sm:text-sm">{step}</span>
                </li>
              ))}
            </ol>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowInstallModal(false)}
                className="rounded-xl bg-slate-950 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-600"
              >
                {t.studio.installModal.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
