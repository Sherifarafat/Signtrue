import React, { useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  RotateCcw,
  Check,
  Star,
  ChevronDown,
  Zap,
  Wand2,
  MousePointerClick,
  PenTool,
  Users,
  BarChart3,
  Mail,
  Sun,
  Moon,
  Layers,
} from 'lucide-react';
import type {
  AppView,
  AvatarAnimation,
  Language,
  SignatureConfig,
  SocialAnimation,
  TemplateId,
} from '../types/signature';
import { getT } from '../data/i18n';
import {
  CURATED_AVATARS,
  DEFAULT_SIGNATURE,
  TEMPLATE_CATALOG,
  TESTIMONIALS,
} from '../data/presets';
import { SignaturePreview } from './SignaturePreview';

interface LandingPageProps {
  lang: Language;
  setView: (v: AppView) => void;
  onOpenTemplateInStudio: (template: TemplateId, overrides?: Partial<SignatureConfig>) => void;
}

const FEATURE_ICONS = [Wand2, Zap, PenTool, MousePointerClick, Users, BarChart3];

export const LandingPage: React.FC<LandingPageProps> = ({
  lang,
  setView,
  onOpenTemplateInStudio,
}) => {
  const t = getT(lang);

  // Hero interactive preview state
  const [heroTemplate, setHeroTemplate] = useState<TemplateId>('executive');
  const [heroDarkInbox, setHeroDarkInbox] = useState(false);
  const [heroReplay, setHeroReplay] = useState(0);

  // Dark Motion Lab interactive state
  const [labAvatarAnim, setLabAvatarAnim] = useState<AvatarAnimation>('shimmer');
  const [labSocialAnim, setLabSocialAnim] = useState<SocialAnimation>('wave');
  const [labAccent, setLabAccent] = useState('#0000FF');
  const [labReplay, setLabReplay] = useState(0);

  // Pricing billing toggle
  const [yearly, setYearly] = useState(true);

  // FAQ open index
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const heroConfig: SignatureConfig = {
    ...DEFAULT_SIGNATURE,
    avatarUrl: CURATED_AVATARS[0].url,
    template: heroTemplate,
    showBanner: heroTemplate === 'split-brand',
    accentColor:
      heroTemplate === 'founder-script'
        ? '#059669'
        : heroTemplate === 'creative-card'
        ? '#0000FF'
        : heroTemplate === 'split-brand'
        ? '#2563EB'
        : '#0000FF',
  };

  const labConfig: SignatureConfig = {
    ...DEFAULT_SIGNATURE,
    template: 'creative-card',
    fullName: 'Karim Mansour',
    jobTitle: 'Founder & Creative Director',
    company: 'NileFlow Studio',
    email: 'karim@nileflow.io',
    website: 'nileflow.io',
    signOffText: 'Cheers, Karim',
    avatarUrl: CURATED_AVATARS[1].url,
    avatarShape: 'rounded',
    avatarAnimation: labAvatarAnim,
    logoAnimation: labAvatarAnim,
    socialAnimation: labSocialAnim,
    accentColor: labAccent,
    ctaText: 'Book Motion Consultation →',
  };

  return (
    <div className="overflow-x-hidden">
      {/* ==================== HERO SECTION ==================== */}
      <section className="relative bg-studio-dots pb-20 pt-12 sm:pt-16 lg:pb-28 lg:pt-20">
        {/* Soft background aura */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 mx-auto h-[460px] max-w-5xl rounded-full bg-gradient-to-tr from-indigo-100/70 via-violet-100/50 to-sky-100/60 blur-3xl"
        />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
            {/* Left Copy */}
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-xs">
                <span className="relative flex h-2 w-2">
                  <span className="anim-live-ping absolute inline-flex h-full w-full rounded-full bg-indigo-500 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-indigo-600" />
                </span>
                <span>{t.hero.badge}</span>
              </div>

              <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
                {t.hero.titleStart}
                <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 bg-clip-text text-transparent">
                  {t.hero.titleHighlight}
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                {t.hero.subtitle}
              </p>

              {/* CTA Buttons */}
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => setView('studio')}
                  className="anim-cta-shimmer inline-flex items-center gap-2 rounded-2xl bg-slate-950 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-slate-950/15 transition hover:bg-indigo-600"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{t.hero.primaryCta}</span>
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </button>
                <a
                  href="#templates"
                  className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-slate-800 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
                >
                  <Layers className="h-4 w-4 text-indigo-600" />
                  <span>{t.hero.secondaryCta}</span>
                </a>
              </div>

              {/* Trust Proof Row */}
              <div className="mt-9 grid grid-cols-3 gap-4 border-t border-slate-200/80 pt-6">
                <div>
                  <div className="text-sm font-extrabold text-slate-950 sm:text-base">
                    {t.hero.statsUsers}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {lang === 'ar' ? 'يستخدمون المنصة يومياً' : 'Active creators & teams'}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-extrabold text-indigo-600 sm:text-base">
                    {t.hero.statsCtr}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {lang === 'ar' ? 'مقارنة بالتوقيع الثابت' : 'vs. static text footers'}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1 text-sm font-extrabold text-slate-950 sm:text-base">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    <span>{t.hero.statsRating}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {lang === 'ar' ? 'تقييمات موثّقة' : 'Verified reviews'}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Interactive Live Inbox Preview */}
            <div className="lg:col-span-6">
              <div className="relative">
                {/* Floating top control bar */}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white/90 px-3.5 py-2 shadow-xs backdrop-blur">
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { id: 'executive', en: 'Executive', ar: 'تنفيذي' },
                        { id: 'founder-script', en: 'Handwritten', ar: 'توقيع يدوي' },
                        { id: 'creative-card', en: 'Studio Card', ar: 'بطاقة إبداعية' },
                        { id: 'split-brand', en: 'Banner CTA', ar: 'مع بانر' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        onClick={() => {
                          setHeroTemplate(item.id);
                          setHeroReplay((k) => k + 1);
                        }}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                          heroTemplate === item.id
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {lang === 'ar' ? item.ar : item.en}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setHeroDarkInbox((d) => !d)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
                      title="Toggle Inbox Dark Mode"
                    >
                      {heroDarkInbox ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      onClick={() => setHeroReplay((k) => k + 1)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>{t.hero.replayAnim}</span>
                    </button>
                  </div>
                </div>

                {/* Live Animated Inbox */}
                <SignaturePreview
                  config={heroConfig}
                  darkInbox={heroDarkInbox}
                  replayKey={heroReplay}
                  showInboxChrome
                  clientMode="gmail"
                />

                <div className="mt-3 flex items-center justify-between px-1 text-xs text-slate-500">
                  <span>{t.hero.tryLiveHint}</span>
                  <button
                    onClick={() => onOpenTemplateInStudio(heroTemplate)}
                    className="font-bold text-indigo-600 hover:underline"
                  >
                    {lang === 'ar' ? 'عدّل هذا التصميم ←' : 'Edit this signature →'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== EMAIL CLIENT COMPATIBILITY STRIP ==================== */}
      <section className="border-y border-slate-200/80 bg-white py-8">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
            {t.clients.label}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-10 gap-y-4 text-sm font-bold text-slate-500 sm:text-base">
            {[
              { name: 'Gmail', color: '#EA4335' },
              { name: 'Apple Mail', color: '#007AFF' },
              { name: 'Microsoft Outlook', color: '#0078D4' },
              { name: 'Google Workspace', color: '#34A853' },
              { name: 'HubSpot', color: '#FF7A59' },
              { name: 'Yahoo Mail', color: '#6001D2' },
            ].map((client) => (
              <div key={client.name} className="inline-flex items-center gap-2">
                <span
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md text-white"
                  style={{ backgroundColor: client.color }}
                >
                  <Mail className="h-3.5 w-3.5" />
                </span>
                <span className="text-slate-700">{client.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== FEATURES BENTO GRID ==================== */}
      <section id="features" className="py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-extrabold uppercase tracking-widest text-indigo-600">
              {t.features.eyebrow}
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              {t.features.title}
            </h2>
            <p className="mt-4 text-base text-slate-600">{t.features.subtitle}</p>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {t.features.cards.map((card, i) => {
              const Icon = FEATURE_ICONS[i % FEATURE_ICONS.length];
              return (
                <div
                  key={card.title}
                  className="group rounded-3xl border border-slate-200/80 bg-white p-7 shadow-xs transition duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-500/5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 transition group-hover:bg-indigo-600 group-hover:text-white">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                      {card.tag}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-slate-950">{card.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{card.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== DARK INTERACTIVE AI MOTION LAB ==================== */}
      <section className="relative bg-[#0B0D12] bg-studio-dots-dark py-20 text-white sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* Controls column */}
            <div className="lg:col-span-5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-bold text-indigo-300">
                <Sparkles className="h-3.5 w-3.5" />
                {t.aiShowcase.eyebrow}
              </span>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
                {t.aiShowcase.title}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-400 sm:text-base">
                {t.aiShowcase.subtitle}
              </p>

              {/* Avatar / Logo Motion Picker */}
              <div className="mt-7">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {lang === 'ar' ? 'حركة الشعار والصورة' : 'AI Logo & Avatar Motion'}
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      { id: 'shimmer', en: 'Shimmer', ar: 'بريق ضوئي' },
                      { id: 'pulse', en: 'Glow Pulse', ar: 'نبض متوهج' },
                      { id: 'float', en: 'Float', ar: 'طفو ناعم' },
                      { id: 'spin', en: '360° Spin', ar: 'دوران أنيق' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        setLabAvatarAnim(m.id);
                        setLabReplay((k) => k + 1);
                      }}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        labAvatarAnim === m.id
                          ? 'border-indigo-400 bg-indigo-500/20 text-white'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {lang === 'ar' ? m.ar : m.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Social Icons Sequence Picker */}
              <div className="mt-5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {lang === 'ar' ? 'تسلسل حركة الأيقونات' : 'Social Icon Sequence'}
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      { id: 'wave', en: 'Wave', ar: 'موجة' },
                      { id: 'pop', en: 'Bounce Pop', ar: 'قفزة' },
                      { id: 'glow', en: 'Neon Glow', ar: 'توهج' },
                      { id: 'slide', en: 'Cascade', ar: 'انسياب' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        setLabSocialAnim(m.id);
                        setLabReplay((k) => k + 1);
                      }}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        labSocialAnim === m.id
                          ? 'border-indigo-400 bg-indigo-500/20 text-white'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {lang === 'ar' ? m.ar : m.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Accent Swatches */}
              <div className="mt-5 flex items-center gap-2.5">
                {['#0000FF', '#10B981', '#EC4899', '#3B82F6', '#F97316'].map((col) => (
                  <button
                    key={col}
                    onClick={() => setLabAccent(col)}
                    className={`h-7 w-7 rounded-full border-2 transition ${
                      labAccent === col ? 'scale-110 border-white' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: col }}
                    aria-label={col}
                  />
                ))}
              </div>

              <button
                onClick={() =>
                  onOpenTemplateInStudio('creative-card', {
                    avatarAnimation: labAvatarAnim,
                    logoAnimation: labAvatarAnim,
                    socialAnimation: labSocialAnim,
                    accentColor: labAccent,
                  })
                }
                className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-indigo-400 hover:text-white"
              >
                <span>{t.aiShowcase.openInStudio}</span>
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </button>
            </div>

            {/* Live Dark Preview Card */}
            <div className="lg:col-span-7">
              <SignaturePreview
                config={labConfig}
                darkInbox
                replayKey={labReplay}
                showInboxChrome
                clientMode="apple"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ==================== TEMPLATES GALLERY ==================== */}
      <section id="templates" className="py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-extrabold uppercase tracking-widest text-indigo-600">
              {t.templatesSection.eyebrow}
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              {t.templatesSection.title}
            </h2>
            <p className="mt-4 text-base text-slate-600">{t.templatesSection.subtitle}</p>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {TEMPLATE_CATALOG.map((tpl, idx) => {
              const previewCfg: SignatureConfig = {
                ...DEFAULT_SIGNATURE,
                template: tpl.id,
                accentColor: tpl.accent,
                avatarUrl: CURATED_AVATARS[idx % CURATED_AVATARS.length].url,
                showSignOff: tpl.id === 'founder-script' || tpl.id === 'executive',
                showBanner: tpl.id === 'split-brand',
                avatarAnimation: idx % 2 === 0 ? 'pulse' : 'float',
                socialAnimation: idx % 2 === 0 ? 'wave' : 'pop',
              };
              return (
                <div
                  key={tpl.id}
                  className="group flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs transition hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-500/5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-extrabold text-slate-950">
                          {lang === 'ar' ? tpl.nameAr : tpl.nameEn}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {lang === 'ar' ? tpl.descAr : tpl.descEn}
                        </p>
                      </div>
                      <span
                        className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold"
                        style={{ backgroundColor: `${tpl.accent}15`, color: tpl.accent }}
                      >
                        {lang === 'ar' ? tpl.tagAr : tpl.tagEn}
                      </span>
                    </div>

                    <div className="mt-5 rounded-2xl border border-slate-100 bg-[#FAFAFC] p-4">
                      <SignaturePreview config={previewCfg} compact />
                    </div>
                  </div>

                  <div className="mt-5 flex justify-end">
                    <button
                      onClick={() =>
                        onOpenTemplateInStudio(tpl.id, {
                          accentColor: tpl.accent,
                          showSignOff: previewCfg.showSignOff,
                          showBanner: previewCfg.showBanner,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white transition group-hover:bg-indigo-600"
                    >
                      <span>{t.templatesSection.useTemplate}</span>
                      <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== PRICING SECTION ==================== */}
      <section id="pricing" className="border-t border-slate-200/80 bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-extrabold uppercase tracking-widest text-indigo-600">
              {t.pricing.eyebrow}
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              {t.pricing.title}
            </h2>
            <p className="mt-3 text-base text-slate-600">{t.pricing.subtitle}</p>

            {/* Billing Switch */}
            <div className="mt-7 inline-flex items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1">
              <button
                onClick={() => setYearly(false)}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  !yearly ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-500'
                }`}
              >
                {t.pricing.monthly}
              </button>
              <button
                onClick={() => setYearly(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  yearly ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-500'
                }`}
              >
                <span>{t.pricing.yearly}</span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                  {t.pricing.saveBadge}
                </span>
              </button>
            </div>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {t.pricing.plans.map((plan, idx) => {
              const isHighlighted = 'highlighted' in plan && plan.highlighted;
              const price = yearly ? plan.yearlyPrice : plan.monthlyPrice;
              return (
                <div
                  key={plan.name}
                  className={`relative flex flex-col justify-between rounded-3xl p-8 transition ${
                    isHighlighted
                      ? 'border-2 border-indigo-600 bg-[#0B0D12] text-white shadow-2xl shadow-indigo-600/20'
                      : 'border border-slate-200 bg-white text-slate-950'
                  }`}
                >
                  {isHighlighted && (
                    <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 px-3.5 py-1 text-[11px] font-extrabold text-white shadow-md">
                      {t.pricing.mostPopular}
                    </span>
                  )}

                  <div>
                    <h3 className="text-lg font-extrabold">{plan.name}</h3>
                    <p
                      className={`mt-1.5 text-sm ${
                        isHighlighted ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      {plan.desc}
                    </p>

                    <div className="mt-6 flex items-baseline gap-1.5">
                      <span className="text-4xl font-extrabold tracking-tight">{price}</span>
                      <span
                        className={`text-sm font-medium ${
                          isHighlighted ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        {plan.unit}
                      </span>
                    </div>

                    <ul className="mt-7 space-y-3">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5 text-sm">
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                              isHighlighted
                                ? 'bg-indigo-500/20 text-indigo-300'
                                : 'bg-indigo-50 text-indigo-600'
                            }`}
                          >
                            <Check className="h-3 w-3" />
                          </span>
                          <span className={isHighlighted ? 'text-slate-200' : 'text-slate-600'}>
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    onClick={() => setView(idx === 2 ? 'dashboard' : 'studio')}
                    className={`mt-8 w-full rounded-2xl py-3.5 text-sm font-bold transition ${
                      isHighlighted
                        ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                        : 'bg-slate-950 text-white hover:bg-indigo-600'
                    }`}
                  >
                    {plan.cta}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== REVIEWS SECTION ==================== */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-extrabold uppercase tracking-widest text-indigo-600">
              {t.reviews.eyebrow}
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950">
              {t.reviews.title}
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {TESTIMONIALS.map((rev) => (
              <div
                key={rev.name}
                className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="h-4 w-4 fill-amber-400 text-amber-400" />
                      ))}
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      {rev.metric}
                    </span>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-slate-600">
                    "{lang === 'ar' ? rev.quoteAr : rev.quoteEn}"
                  </p>
                </div>
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="text-sm font-bold text-slate-950">{rev.name}</div>
                  <div className="text-xs text-slate-500">{rev.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== FAQ ACCORDION ==================== */}
      <section className="border-t border-slate-200/80 bg-white py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="text-xs font-extrabold uppercase tracking-widest text-indigo-600">
              {t.faq.eyebrow}
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950">
              {t.faq.title}
            </h2>
          </div>

          <div className="mt-10 space-y-3">
            {t.faq.items.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition"
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-start text-sm font-bold text-slate-950 sm:text-base"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                        isOpen ? 'rotate-180 text-indigo-600' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-100 px-5 pb-5 pt-3 text-sm leading-relaxed text-slate-600">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== FINAL CTA & FOOTER ==================== */}
      <footer className="bg-[#0B0D12] py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-indigo-600 via-violet-700 to-slate-950 p-10 text-center sm:p-14">
            <h2 className="mx-auto max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t.footer.ctaTitle}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-indigo-100/90 sm:text-base">
              {t.footer.ctaSubtitle}
            </p>
            <button
              onClick={() => setView('studio')}
              className="mt-7 inline-flex items-center gap-2 rounded-2xl bg-white px-7 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg transition hover:scale-[1.02] hover:bg-indigo-50"
            >
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <span>{t.footer.ctaBtn}</span>
            </button>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-slate-400 sm:flex-row">
            <div className="flex items-center gap-2 font-bold text-white">
              <Sparkles className="h-4 w-4 text-indigo-400" />
              <span>{t.brand}</span>
            </div>
            <div>
              © {new Date().getFullYear()} {t.brand}. {t.footer.rights}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
