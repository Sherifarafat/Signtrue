import React from 'react';
import {
  Mail,
  Phone,
  Globe,
  MapPin,
  ArrowUpRight,
  Linkedin,
  Instagram,
  Youtube,
  Github,
  MessageCircle,
  Sparkles,
  Link2,
  Smartphone,
  Briefcase,
} from 'lucide-react';
import { VerifiedBadgeIcon } from './VerifiedBadgeIcon';
import type {
  AvatarAnimation,
  EmailClientMode,
  SignatureConfig,
  SignatureFont,
  SocialAnimation,
} from '../types/signature';

interface SignaturePreviewProps {
  config: SignatureConfig;
  darkInbox?: boolean;
  replayKey?: number;
  compact?: boolean;
  showInboxChrome?: boolean;
  clientMode?: EmailClientMode;
}

function getFontFamilyCss(font: SignatureFont): string {
  switch (font) {
    case 'playfair':
      return "'Playfair Display', Georgia, serif";
    case 'cairo':
      return "'Cairo', sans-serif";
    case 'jakarta':
      return "'Plus Jakarta Sans', 'Inter', sans-serif";
    case 'inter':
    default:
      return "'Inter', -apple-system, BlinkMacSystemFont, sans-serif";
  }
}

function getAvatarAnimClass(anim: AvatarAnimation): string {
  switch (anim) {
    case 'float':
      return 'anim-avatar-float';
    case 'pulse':
      return 'anim-avatar-pulse';
    case 'shimmer':
      return 'anim-avatar-shimmer';
    case 'spin':
      return 'anim-avatar-spin';
    default:
      return '';
  }
}

function getSocialAnimClass(anim: SocialAnimation): string {
  switch (anim) {
    case 'wave':
      return 'anim-icon-wave';
    case 'pop':
      return 'anim-icon-pop';
    case 'glow':
      return 'anim-icon-glow';
    case 'slide':
      return 'anim-icon-slide';
    default:
      return '';
  }
}

function getShapeClass(shape: SignatureConfig['avatarShape']): string {
  if (shape === 'circle') return 'rounded-full';
  if (shape === 'rounded') return 'rounded-2xl';
  return 'rounded-none';
}

function renderSocialGlyph(id: string) {
  switch (id) {
    case 'linkedin':
      return <Linkedin className="h-3.5 w-3.5" />;
    case 'x':
      return <span className="text-[11px] font-black leading-none">𝕏</span>;
    case 'instagram':
      return <Instagram className="h-3.5 w-3.5" />;
    case 'youtube':
      return <Youtube className="h-3.5 w-3.5" />;
    case 'github':
      return <Github className="h-3.5 w-3.5" />;
    case 'behance':
      return <span className="text-[10px] font-extrabold leading-none">Bē</span>;
    case 'whatsapp':
      return <MessageCircle className="h-3.5 w-3.5" />;
    default:
      return <Globe className="h-3.5 w-3.5" />;
  }
}

function getSocialBg(id: string, accent: string): string {
  switch (id) {
    case 'linkedin':
      return '#0A66C2';
    case 'x':
      return '#111827';
    case 'instagram':
      return 'linear-gradient(135deg, #F58529, #DD2A7B, #8134AF)';
    case 'youtube':
      return '#EF4444';
    case 'github':
      return '#18181B';
    case 'behance':
      return '#1769FF';
    case 'whatsapp':
      return '#22C55E';
    default:
      return accent;
  }
}

function getSocialSolidHex(id: string, fallback: string): string {
  switch (id) {
    case 'linkedin':
    case 'profile':
      return '#0A66C2';
    case 'x':
      return '#111827';
    case 'instagram':
      return '#E1306C';
    case 'youtube':
      return '#FF0000';
    case 'github':
      return '#181717';
    case 'behance':
      return '#1769FF';
    case 'whatsapp':
    case 'chat':
      return '#22C55E';
    case 'phone':
      return '#10B981';
    case 'email':
      return '#EA4335';
    case 'web':
      return '#2563EB';
    default:
      return fallback;
  }
}

function normalizeHref(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '#';
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export const SignaturePreview: React.FC<SignaturePreviewProps> = ({
  config,
  darkInbox = false,
  replayKey = 0,
  compact = false,
  showInboxChrome = false,
  clientMode = 'gmail',
}) => {
  const enabledSocials = config.socialLinks.filter((s) => s.enabled);
  const enabledCustomLinks = (config.customLinks ?? []).filter(
    (l) => l.enabled && (l.label.trim().length > 0 || l.url.trim().length > 0)
  );
  const socialStyle = config.socialIconStyle ?? 'brand';
  const socialCustomColor = config.socialIconColor ?? config.accentColor;
  const customLinkStyle = config.customLinkIconStyle ?? 'brand';
  const customLinkCustomColor = config.customLinkIconColor ?? config.accentColor;

  const resolveSocialBg = (id: string) => {
    if (socialStyle === 'black') return '#111827';
    if (socialStyle === 'custom') return socialCustomColor;
    return getSocialBg(id, config.accentColor);
  };

  const resolveSocialInk = (id: string) => {
    if (socialStyle === 'black') return darkInbox ? '#F8FAFC' : '#111827';
    if (socialStyle === 'custom') return socialCustomColor;
    const hex = getSocialSolidHex(id, config.accentColor);
    if (darkInbox && (hex === '#111827' || hex === '#181717')) return '#E2E8F0';
    return hex;
  };
  const textMain = darkInbox ? '#F8FAFC' : config.textColor;
  const textMuted = darkInbox ? '#94A3B8' : config.mutedColor;
  const cardBg = darkInbox ? '#131722' : '#FFFFFF';
  const tintedBg = darkInbox ? '#1B2030' : '#F8FAFC';
  const borderCol = darkInbox ? 'rgba(255,255,255,0.1)' : '#E2E8F0';

  const cssVars = {
    '--sig-accent': config.accentColor,
    '--sig-accent-glow': `${config.accentColor}66`,
    fontFamily: getFontFamilyCss(config.fontFamily),
  } as React.CSSProperties;

  const avatarInitials = (config.fullName || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const renderAvatarImage = (sizePx: number) =>
    config.avatarUrl ? (
      <img
        src={config.avatarUrl}
        alt={config.fullName}
        className="h-full w-full object-cover"
      />
    ) : (
      <div
        className="flex h-full w-full items-center justify-center font-extrabold tracking-tight text-white"
        style={{
          background: `linear-gradient(135deg, ${config.accentColor}, #0F172A)`,
          fontSize: Math.max(18, Math.round(sizePx * 0.34)),
        }}
      >
        {avatarInitials}
      </div>
    );

  const avatarEl = config.showAvatar ? (
    <div
      className={`ce-portrait-reveal ce-single-sheen relative shrink-0 overflow-hidden ${getShapeClass(config.avatarShape)}`}
      style={{
        width: compact ? Math.min(config.avatarSize, 62) : config.avatarSize,
        height: compact ? Math.min(config.avatarSize, 62) : config.avatarSize,
        border: `2px solid ${config.accentColor}33`,
      }}
    >
      {renderAvatarImage(compact ? Math.min(config.avatarSize, 62) : config.avatarSize)}
    </div>
  ) : null;

  const logoBadgeEl = config.showLogo ? (
    <div
      className="ce-logo-in ce-single-sheen inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-extrabold tracking-wider"
      style={{
        backgroundColor: `${config.accentColor}16`,
        color: config.accentColor,
        border: `1px solid ${config.accentColor}30`,
      }}
    >
      {config.logoUrl ? (
        <img src={config.logoUrl} alt={config.logoText} className="h-4 w-4 rounded object-contain" />
      ) : (
        <Sparkles className="h-3 w-3" />
      )}
      <span>{config.logoText || config.company.toUpperCase()}</span>
    </div>
  ) : null;

  const signOffEl = config.showSignOff ? (
    <div key={`signoff-${replayKey}`} className="mb-2.5 flex items-center gap-2">
      <span
        className="anim-handwrite inline-block text-[28px] leading-none"
        style={{
          fontFamily: "'Caveat', cursive",
          color: config.accentColor,
        }}
      >
        {config.signOffText}
      </span>
      <svg className="h-5 w-16 overflow-visible" viewBox="0 0 80 20" fill="none">
        <path
          d="M2 14 C 18 4, 34 18, 52 9 C 62 4, 70 11, 78 6"
          stroke={config.accentColor}
          strokeWidth="2"
          strokeLinecap="round"
          className="anim-stroke-draw"
          opacity="0.7"
        />
      </svg>
    </div>
  ) : null;

  const verifiedBadgeEl = config.showVerifiedBadge ? (
    <span
      title="Verified"
      className="ce-badge-pop ms-1.5 inline-flex shrink-0 items-center align-middle"
    >
      <VerifiedBadgeIcon className="h-[17px] w-[17px]" />
    </span>
  ) : null;

  const customLinksEl =
    enabledCustomLinks.length > 0 ? (
      <div
        className="ce-line-in mt-2 flex flex-wrap items-center gap-1.5"
        style={{ animationDelay: '640ms' }}
      >
        {enabledCustomLinks.map((link) => {
          const pillAccent =
            customLinkStyle === 'black'
              ? darkInbox
                ? '#F8FAFC'
                : '#111827'
              : customLinkStyle === 'custom'
              ? customLinkCustomColor
              : config.accentColor;

          const pillBg =
            customLinkStyle === 'black'
              ? darkInbox
                ? 'rgba(255,255,255,0.08)'
                : 'rgba(17,24,39,0.07)'
              : `${pillAccent}14`;

          const pillBorder =
            customLinkStyle === 'black'
              ? darkInbox
                ? 'rgba(255,255,255,0.18)'
                : 'rgba(17,24,39,0.2)'
              : `${pillAccent}33`;

          return (
            <a
              key={link.id}
              href={normalizeHref(link.url)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:opacity-80"
              style={{
                backgroundColor: pillBg,
                color: pillAccent,
                border: `1px solid ${pillBorder}`,
              }}
            >
              {link.iconUrl ? (
                <img
                  src={link.iconUrl}
                  alt={link.label || 'Link'}
                  className="h-3.5 w-3.5 shrink-0 rounded-[3px] object-contain"
                  style={
                    customLinkStyle === 'black'
                      ? { filter: darkInbox ? 'brightness(0) invert(1)' : 'brightness(0)' }
                      : undefined
                  }
                />
              ) : (
                <Link2 className="h-3 w-3 shrink-0" />
              )}
              <span>
                {link.label.trim() || link.url.replace(/^https?:\/\//i, '').replace(/\/$/, '')}
              </span>
            </a>
          );
        })}
      </div>
    ) : null;

  const socialsEl =
    enabledSocials.length > 0 ? (
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {enabledSocials.map((s, idx) => (
          <a
            key={`${s.id}-${replayKey}`}
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            title={s.label}
            className="ce-icon-in inline-flex h-7 w-7 items-center justify-center rounded-lg text-white shadow-xs transition-transform hover:scale-110"
            style={{
              background: resolveSocialBg(s.id),
              animationDelay: `${520 + idx * 65}ms`,
            }}
          >
            {renderSocialGlyph(s.id)}
          </a>
        ))}
      </div>
    ) : null;

  const ctaEl = config.showCta ? (
    <div className="mt-3">
      <a
        href={config.ctaUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white transition ${
          config.ctaAnimation === 'shimmer'
            ? 'anim-cta-shimmer'
            : config.ctaAnimation === 'pulse'
            ? 'anim-cta-pulse'
            : ''
        }`}
        style={{ backgroundColor: config.accentColor }}
      >
        <span>{config.ctaText}</span>
        <ArrowUpRight className="h-3.5 w-3.5" />
      </a>
    </div>
  ) : null;

  const bannerEl = config.showBanner ? (
    <a
      href={config.bannerUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="anim-cta-shimmer mt-3.5 flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-white transition hover:opacity-95"
      style={{
        background: `linear-gradient(135deg, ${config.accentColor}, #0F172A)`,
      }}
    >
      <div>
        <div className="text-xs font-bold leading-snug sm:text-[13px]">{config.bannerText}</div>
        <div className="mt-0.5 text-[11px] text-white/80">{config.bannerSubtext}</div>
      </div>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15">
        <ArrowUpRight className="h-3.5 w-3.5" />
      </span>
    </a>
  ) : null;

  const contactLines = (
    <div
      className="ce-line-in mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 leading-relaxed"
      style={{ fontSize: `${config.fontSize - 1}px`, color: textMuted, animationDelay: '440ms' }}
    >
      {config.email && (
        <span className="inline-flex items-center gap-1" style={{ color: textMain }}>
          <Mail className="h-3 w-3 shrink-0" style={{ color: config.accentColor }} />
          <span>{config.email}</span>
        </span>
      )}
      {config.phone && (
        <span className="inline-flex items-center gap-1">
          <Phone className="h-3 w-3 shrink-0" style={{ color: config.accentColor }} />
          <span>{config.phone}</span>
        </span>
      )}
      {config.website && (
        <span className="inline-flex items-center gap-1 font-semibold" style={{ color: config.accentColor }}>
          <Globe className="h-3 w-3 shrink-0" />
          <span>{config.website}</span>
        </span>
      )}
      {config.location && !compact && (
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3 w-3 shrink-0" style={{ color: config.accentColor }} />
          <span>{config.location}</span>
        </span>
      )}
    </div>
  );

  // Template-specific layouts
  const renderSignatureCore = () => {
    if (config.template === 'minimal-verified') {
      const cardBorder = darkInbox ? 'rgba(255,255,255,0.1)' : '#DCDFE6';
      const cardSurface = darkInbox ? '#11131A' : '#FFFFFF';
      const iconCircleBg = darkInbox ? '#1D202C' : '#F1F2F6';
      const iconCircleInk = darkInbox ? '#A5B4FC' : '#283290';
      const goldAccent = config.accentColor || '#F5A623';
      const roleCompanyLine = [config.jobTitle, config.company].filter(Boolean).join(', ');
      const whatsappLink = config.socialLinks.find((s) => s.id === 'whatsapp')?.url;
      const linkedinLink = config.socialLinks.find((s) => s.id === 'linkedin')?.url;

      const actionButtons = [
        config.phone
          ? {
              id: 'phone',
              label: 'Call',
              href: `tel:${config.phone.replace(/\s+/g, '')}`,
              icon: <Smartphone className="h-3.5 w-3.5" />,
            }
          : null,
        config.email
          ? {
              id: 'email',
              label: 'Email',
              href: `mailto:${config.email}`,
              icon: <Mail className="h-3.5 w-3.5" />,
            }
          : null,
        {
          id: 'chat',
          label: 'WhatsApp',
          href: whatsappLink
            ? normalizeHref(whatsappLink)
            : `https://wa.me/${config.phone.replace(/[^\d]/g, '') || '200000000000'}`,
          icon: <MessageCircle className="h-3.5 w-3.5" />,
        },
        config.website
          ? {
              id: 'web',
              label: 'Website',
              href: normalizeHref(config.website),
              icon: <Globe className="h-3.5 w-3.5" />,
            }
          : null,
        {
          id: 'profile',
          label: 'LinkedIn',
          href: linkedinLink ? normalizeHref(linkedinLink) : 'https://www.linkedin.com/',
          icon: <Briefcase className="h-3.5 w-3.5" />,
        },
      ].filter(Boolean) as {
        id: string;
        label: string;
        href: string;
        icon: React.ReactNode;
      }[];

      const avatarBoxSize = compact ? 84 : 112;

      return (
        <div
          key={`min-verified-loop-${replayKey}`}
          className="ce-card-in overflow-hidden rounded-[10px] border"
          style={{
            borderColor: cardBorder,
            backgroundColor: cardSurface,
            padding: compact ? '12px 12px 14px' : '16px 18px 16px',
          }}
        >
          <div className={`flex items-start ${compact ? 'gap-3' : 'gap-4'}`}>
            {/* Left Portrait (respects Circle | Sharp Square | Curved Square) */}
            {config.showAvatar && (
              <div
                className={`ce-portrait-reveal ce-single-sheen shrink-0 overflow-hidden ${getShapeClass(config.avatarShape)}`}
                style={{
                  width: avatarBoxSize,
                  height: avatarBoxSize,
                  backgroundColor: darkInbox ? '#1E2230' : '#D8DCE6',
                }}
              >
                {renderAvatarImage(avatarBoxSize)}
              </div>
            )}

            {/* Center Info + Bottom Action Icons */}
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  {/* Name (Frames 6-11) + Blue Verified Circle Check (Frames 13-18 pop) */}
                  <div
                    className="flex items-center gap-1.5 font-extrabold tracking-tight"
                    style={{
                      fontSize: compact ? '17px' : `${config.fontSize + 8}px`,
                      color: textMain,
                      lineHeight: 1.18,
                    }}
                  >
                    <span className="anim-min-name truncate">{config.fullName}</span>
                    {config.showVerifiedBadge && (
                      <span
                        title="Verified"
                        className="anim-min-badge inline-flex shrink-0 items-center"
                      >
                        <VerifiedBadgeIcon className={compact ? 'h-[18px] w-[18px]' : 'h-[21px] w-[21px]'} />
                      </span>
                    )}
                  </div>

                  {/* Job Title, Company Name (Frames 8-13 fade-in) */}
                  {roleCompanyLine && (
                    <div
                      className="anim-min-role mt-1 truncate font-normal"
                      style={{
                        fontSize: compact ? '12px' : `${config.fontSize}px`,
                        color: textMuted,
                      }}
                    >
                      {roleCompanyLine}
                    </div>
                  )}

                  {/* Short Gold Accent Divider Bar (Frames 12-16 left-to-right draw) */}
                  {config.showDivider && (
                    <div
                      className="anim-min-bar my-2.5 h-[3px] w-7 rounded-full"
                      style={{ backgroundColor: goldAccent }}
                    />
                  )}
                </div>

                {/* Right Circular Brand Emblem / Uploaded Logo (Frames 16-21 fade + scale) */}
                {config.showLogo && (
                  <div
                    className="anim-min-logo flex shrink-0 items-center justify-center overflow-hidden rounded-full"
                    style={{
                      width: compact ? 42 : 52,
                      height: compact ? 42 : 52,
                    }}
                  >
                    {config.logoUrl ? (
                      <img
                        src={config.logoUrl}
                        alt={config.company || config.logoText}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      /* Crisp circular monogram emblem matching signature-minimal.gif */
                      <svg
                        viewBox="0 0 64 64"
                        className="h-full w-full"
                        aria-hidden="true"
                      >
                        <circle
                          cx="32"
                          cy="32"
                          r="27"
                          fill="none"
                          stroke={goldAccent}
                          strokeWidth="4.5"
                        />
                        <path
                          d="M24 12v40M40 12v40M7 32h17M40 32h17"
                          stroke={goldAccent}
                          strokeWidth="4.2"
                          strokeLinecap="round"
                        />
                        <text
                          x="32"
                          y="39"
                          textAnchor="middle"
                          fill={goldAccent}
                          fontSize="22"
                          fontWeight="800"
                          fontFamily="'Plus Jakarta Sans', sans-serif"
                        >
                          {(config.logoText || config.company || 'B').slice(0, 1).toUpperCase()}
                        </text>
                      </svg>
                    )}
                  </div>
                )}
              </div>

              {/* Clean Stacked Contact Lines — staggered fade-in (Phone -> Email -> Website) */}
              <div
                className="space-y-0.5 leading-snug"
                style={{
                  fontSize: compact ? '11.5px' : `${config.fontSize - 0.5}px`,
                  color: darkInbox ? '#CBD5E1' : '#374151',
                }}
              >
                {config.phone && <div className="anim-min-phone truncate">{config.phone}</div>}
                {config.email && <div className="anim-min-email truncate">{config.email}</div>}
                {config.website && <div className="anim-min-web truncate">{config.website}</div>}
              </div>

              {/* 5 Soft Circular Action Icon Buttons — staggered one-shot entrance then stillness */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {actionButtons.map((btn, idx) => {
                  const ink = resolveSocialInk(btn.id);
                  const circleBg =
                    socialStyle === 'black'
                      ? iconCircleBg
                      : socialStyle === 'custom'
                      ? `${socialCustomColor}1A`
                      : `${ink}16`;
                  return (
                    <a
                      key={`min-act-${btn.id}-${replayKey}`}
                      href={btn.href}
                      target={btn.id === 'phone' || btn.id === 'email' ? undefined : '_blank'}
                      rel="noopener noreferrer"
                      title={btn.label}
                      className="ce-icon-in inline-flex h-7 w-7 items-center justify-center rounded-full transition-transform hover:scale-110"
                      style={{
                        backgroundColor: circleBg,
                        color: ink,
                        animationDelay: `${740 + idx * 65}ms`,
                      }}
                    >
                      {btn.icon}
                    </a>
                  );
                })}
              </div>

              {customLinksEl}
            </div>
          </div>
          {bannerEl}
        </div>
      );
    }

    if (config.template === 'showcase') {
      const cardBorder = darkInbox ? 'rgba(255,255,255,0.1)' : '#E5E7EB';
      const railBg = darkInbox ? '#181A22' : '#FFFFFF';
      const footerBg = darkInbox ? '#161820' : '#F7F8FA';
      const iconInk = darkInbox ? '#E2E8F0' : '#111827';

      return (
        <div
          key={`showcase-choreo-${replayKey}`}
          className="ce-card-in overflow-hidden rounded-xl border"
          style={{
            borderColor: cardBorder,
            backgroundColor: darkInbox ? '#11131A' : '#FFFFFF',
          }}
        >
          <div className={`flex items-stretch ${compact ? 'gap-2.5 p-3' : 'gap-4 p-4'}`}>
            {/* Left Vertical Bordered Social Rail — cascades in once then rests */}
            {(enabledSocials.length > 0 || Boolean(config.website)) && (
              <div
                className={`ce-line-in flex shrink-0 flex-col items-center justify-center rounded-xl border ${
                  compact ? 'gap-2 px-1.5 py-2' : 'gap-2.5 px-2 py-2.5'
                }`}
                style={{
                  borderColor: cardBorder,
                  backgroundColor: railBg,
                  animationDelay: '100ms',
                }}
              >
                {config.website && (
                  <a
                    href={normalizeHref(config.website)}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: resolveSocialInk('web'), animationDelay: '180ms' }}
                    className="ce-icon-in transition hover:opacity-70"
                    title="Website"
                  >
                    <Globe className="h-3.5 w-3.5" />
                  </a>
                )}
                {enabledSocials.map((s, idx) => (
                  <a
                    key={`rail-${s.id}-${replayKey}`}
                    href={normalizeHref(s.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={s.label}
                    style={{
                      color: resolveSocialInk(s.id),
                      animationDelay: `${240 + idx * 70}ms`,
                    }}
                    className="ce-icon-in transition hover:opacity-70"
                  >
                    {renderSocialGlyph(s.id)}
                  </a>
                ))}
              </div>
            )}

            {/* Center Portrait + Identity Column — Curtain portrait + Horizontal text wipe + Badge pop -> Stillness */}
            <div className="min-w-0 flex-1">
              {config.showAvatar && (
                <div
                  className={`ce-portrait-reveal ce-single-sheen overflow-hidden ${getShapeClass(config.avatarShape)}`}
                  style={{
                    width: compact ? 84 : 112,
                    height: compact ? 84 : 112,
                    backgroundColor: darkInbox ? '#1F2330' : '#E5E7EB',
                  }}
                >
                  {renderAvatarImage(compact ? 84 : 112)}
                </div>
              )}

              <div className="mt-2">
                <div
                  className="flex items-center font-bold leading-snug"
                  style={{ fontSize: compact ? '13.5px' : `${config.fontSize + 2}px`, color: textMain }}
                >
                  <span className="ce-name-wipe truncate">{config.fullName}</span>
                  {config.showVerifiedBadge && (
                    <span className="ce-badge-pop inline-flex shrink-0">{verifiedBadgeEl}</span>
                  )}
                </div>
                <div
                  className="ce-line-in truncate leading-snug"
                  style={{
                    fontSize: compact ? '11.5px' : `${config.fontSize - 1}px`,
                    color: textMuted,
                    animationDelay: '380ms',
                  }}
                >
                  {config.jobTitle}
                </div>
              </div>

              <div className="mt-2.5">
                {config.company && (
                  <div
                    className="ce-line-in truncate font-bold leading-snug"
                    style={{
                      fontSize: compact ? '11.5px' : `${config.fontSize - 1}px`,
                      color: textMain,
                      animationDelay: '470ms',
                    }}
                  >
                    {config.company}
                  </div>
                )}
                {config.email && (
                  <div
                    className="ce-line-in truncate leading-snug"
                    style={{
                      fontSize: compact ? '11px' : `${config.fontSize - 1}px`,
                      color: textMuted,
                      animationDelay: '550ms',
                    }}
                  >
                    {config.email}
                  </div>
                )}
                {config.phone && (
                  <div
                    className="ce-line-in truncate leading-snug"
                    style={{
                      fontSize: compact ? '11px' : `${config.fontSize - 1}px`,
                      color: textMuted,
                      animationDelay: '620ms',
                    }}
                  >
                    {config.phone}
                  </div>
                )}
              </div>

              <div className="ce-line-in" style={{ animationDelay: '700ms' }}>
                {customLinksEl}
              </div>
            </div>

            {/* Right Showcase Visual Tile / Uploaded Company Logo — Curtain reveal + single light sweep -> Stillness */}
            {config.showLogo && (
              <div className="flex shrink-0 items-center">
                {config.logoUrl ? (
                  <div
                    className={`ce-portrait-reveal ce-single-sheen relative flex items-center justify-center overflow-hidden rounded-2xl border p-3 shadow-xs ${
                      compact ? 'h-[98px] w-[98px]' : 'h-32 w-32'
                    }`}
                    style={{
                      borderColor: cardBorder,
                      backgroundColor: darkInbox ? '#181A22' : '#F8FAFC',
                      animationDelay: '220ms',
                    }}
                  >
                    <img
                      src={config.logoUrl}
                      alt={config.company || config.logoText || 'Company Logo'}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                ) : (
                  <div
                    className={`ce-portrait-reveal ce-single-sheen relative flex flex-col justify-between overflow-hidden rounded-2xl p-2 shadow-sm ${
                      compact ? 'h-[98px] w-[98px]' : 'h-32 w-32'
                    }`}
                    style={{
                      background: `radial-gradient(circle at 25% 18%, ${config.accentColor}, #141724 72%)`,
                      animationDelay: '220ms',
                    }}
                  >
                    <div className="grid h-full w-full grid-cols-2 gap-1.5 rounded-lg bg-black/45 p-1.5 backdrop-blur-xs">
                      <div
                        className="flex flex-col justify-end rounded-md p-1.5"
                        style={{
                          background: `radial-gradient(ellipse at 50% 0%, #D8B4FE 0%, ${config.accentColor} 55%, #09090F 100%)`,
                        }}
                      >
                        <div className="h-1 w-full rounded-full bg-white/90" />
                        <div className="mt-1 h-1 w-2/3 rounded-full bg-white/35" />
                      </div>
                      <div className="flex flex-col justify-center gap-1 rounded-md bg-[#0B0C12] p-1.5">
                        <div className="h-1 w-3/4 rounded-full bg-white/70" />
                        <div className="h-1 w-full rounded-full bg-white/20" />
                        <div className="h-1 w-full rounded-full bg-white/20" />
                        <div className="mt-1 h-1.5 w-full rounded-sm bg-white" />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sent with Custom Esignature Verified Footer */}
          <div
            className="ce-line-in flex items-center justify-center gap-1.5 border-t px-3 py-2 text-[11px]"
            style={{
              borderColor: cardBorder,
              backgroundColor: footerBg,
              color: darkInbox ? '#94A3B8' : '#9CA3AF',
              animationDelay: '740ms',
            }}
          >
            <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-slate-500/80 text-[8px] font-bold text-white">
              ≡
            </span>
            <span>
              Sent with <strong style={{ color: darkInbox ? '#E2E8F0' : '#6B7280' }}>Custom Esignature</strong>
            </span>
            <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-sky-400 text-[9px] font-bold text-white">
              ✓
            </span>
          </div>
        </div>
      );
    }

    if (config.template === 'creative-card') {
      return (
        <div
          className="rounded-2xl p-4 sm:p-5"
          style={{ backgroundColor: tintedBg, border: `1px solid ${borderCol}` }}
        >
          {signOffEl}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {avatarEl}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div
                    className="flex items-center font-extrabold tracking-tight"
                    style={{ fontSize: `${config.fontSize + 4}px`, color: textMain }}
                  >
                    <span>{config.fullName}</span>
                    {verifiedBadgeEl}
                  </div>
                  <div
                    className="font-semibold"
                    style={{ fontSize: `${config.fontSize}px`, color: config.accentColor }}
                  >
                    {config.jobTitle}
                    {config.company && (
                      <span style={{ color: textMuted, fontWeight: 500 }}> · {config.company}</span>
                    )}
                  </div>
                </div>
                {logoBadgeEl}
              </div>
              {contactLines}
              {customLinksEl}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {socialsEl}
                {ctaEl}
              </div>
            </div>
          </div>
          {bannerEl}
        </div>
      );
    }

    if (config.template === 'minimal-editorial') {
      return (
        <div>
          {signOffEl}
          <div className="flex items-start gap-4">
            {avatarEl}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2">
                <span
                  className="inline-flex items-center font-bold tracking-tight"
                  style={{
                    fontSize: `${config.fontSize + 5}px`,
                    color: textMain,
                    fontFamily: "'Playfair Display', Georgia, serif",
                  }}
                >
                  <span>{config.fullName}</span>
                  {verifiedBadgeEl}
                </span>
                <span
                  className="text-xs font-medium uppercase tracking-widest"
                  style={{ color: config.accentColor }}
                >
                  {config.jobTitle}
                </span>
              </div>
              {config.showDivider && (
                <div
                  className="my-2 h-[1.5px] w-14 rounded-full"
                  style={{ backgroundColor: config.accentColor }}
                />
              )}
              <div className="text-xs" style={{ color: textMuted }}>
                {config.company}
                {config.department ? ` — ${config.department}` : ''}
              </div>
              {contactLines}
              {customLinksEl}
              {socialsEl}
              {ctaEl}
            </div>
          </div>
          {bannerEl}
        </div>
      );
    }

    if (config.template === 'split-brand') {
      return (
        <div>
          {signOffEl}
          <div
            className="grid grid-cols-1 gap-4 rounded-xl p-4 sm:grid-cols-[150px_1fr]"
            style={{ border: `1px solid ${borderCol}`, backgroundColor: cardBg }}
          >
            <div
              className="flex flex-col items-center justify-center rounded-xl p-3 text-center"
              style={{ backgroundColor: `${config.accentColor}10` }}
            >
              {avatarEl}
              <div className="mt-2.5">{logoBadgeEl}</div>
            </div>
            <div className="flex flex-col justify-center">
              <div
                className="flex items-center font-extrabold"
                style={{ fontSize: `${config.fontSize + 4}px`, color: textMain }}
              >
                <span>{config.fullName}</span>
                {verifiedBadgeEl}
              </div>
              <div
                className="font-semibold"
                style={{ fontSize: `${config.fontSize}px`, color: config.accentColor }}
              >
                {config.jobTitle} · {config.company}
              </div>
              {contactLines}
              {customLinksEl}
              {socialsEl}
              {ctaEl}
            </div>
          </div>
          {bannerEl}
        </div>
      );
    }

    if (config.template === 'founder-script') {
      return (
        <div>
          {signOffEl}
          <div className="flex items-start gap-4">
            {avatarEl}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center font-extrabold"
                  style={{ fontSize: `${config.fontSize + 4}px`, color: textMain }}
                >
                  <span>{config.fullName}</span>
                  {verifiedBadgeEl}
                </span>
                {logoBadgeEl}
              </div>
              <div
                className="mt-0.5 font-medium"
                style={{ fontSize: `${config.fontSize}px`, color: textMuted }}
              >
                {config.jobTitle} at <strong style={{ color: textMain }}>{config.company}</strong>
              </div>
              {contactLines}
              {customLinksEl}
              <div className="flex flex-wrap items-center gap-3">
                {socialsEl}
                {ctaEl}
              </div>
            </div>
          </div>
          {bannerEl}
        </div>
      );
    }

    if (config.template === 'agency-compact') {
      return (
        <div>
          {signOffEl}
          <div
            className="inline-flex max-w-full flex-wrap items-center gap-3.5 rounded-2xl px-4 py-3"
            style={{ backgroundColor: tintedBg, border: `1px solid ${borderCol}` }}
          >
            {avatarEl}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center font-bold"
                  style={{ fontSize: `${config.fontSize + 2}px`, color: textMain }}
                >
                  <span>{config.fullName}</span>
                  {verifiedBadgeEl}
                </span>
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                  style={{ backgroundColor: config.accentColor }}
                >
                  {config.jobTitle}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 text-xs" style={{ color: textMuted }}>
                <span>{config.email}</span>
                {config.phone && (
                  <>
                    <span>•</span>
                    <span>{config.phone}</span>
                  </>
                )}
                {config.website && (
                  <>
                    <span>•</span>
                    <span style={{ color: config.accentColor, fontWeight: 600 }}>{config.website}</span>
                  </>
                )}
              </div>
              {customLinksEl}
              {socialsEl}
            </div>
          </div>
          {ctaEl}
          {bannerEl}
        </div>
      );
    }

    // Default: executive
    return (
      <div>
        {signOffEl}
        <div className="flex items-start gap-4">
          {avatarEl}
          <div
            className="min-w-0 flex-1"
            style={
              config.showDivider && config.showAvatar
                ? {
                    borderInlineStart: `2.5px solid ${config.accentColor}`,
                    paddingInlineStart: '16px',
                  }
                : undefined
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div
                  className="flex items-center font-extrabold tracking-tight"
                  style={{ fontSize: `${config.fontSize + 4}px`, color: textMain }}
                >
                  <span>{config.fullName}</span>
                  {verifiedBadgeEl}
                </div>
                <div
                  className="mt-0.5 font-semibold"
                  style={{ fontSize: `${config.fontSize}px`, color: config.accentColor }}
                >
                  {config.jobTitle}
                  {config.company && (
                    <span style={{ color: textMuted, fontWeight: 500 }}> · {config.company}</span>
                  )}
                </div>
              </div>
              {logoBadgeEl}
            </div>
            {config.department && !compact && (
              <div className="mt-0.5 text-xs" style={{ color: textMuted }}>
                {config.department}
              </div>
            )}
            {contactLines}
            {customLinksEl}
            {socialsEl}
            {ctaEl}
          </div>
        </div>
        {bannerEl}
      </div>
    );
  };

  const innerContent = (
    <div
      key={`sig-stage-${config.template}-${replayKey}`}
      style={cssVars}
      className="ce-card-in w-full text-start"
      dir="ltr"
    >
      {renderSignatureCore()}
      {config.showDisclaimer && (
        <p className="mt-3 border-t pt-2.5 text-[10px] leading-relaxed" style={{ borderColor: borderCol, color: textMuted }}>
          {config.disclaimerText}
        </p>
      )}
    </div>
  );

  if (!showInboxChrome) {
    return innerContent;
  }

  const clientTitle =
    clientMode === 'gmail'
      ? 'Gmail — New Message'
      : clientMode === 'apple'
      ? 'Apple Mail — Re: Q2 Brand Rollout'
      : clientMode === 'outlook'
      ? 'Outlook — Partnership Proposal'
      : 'iOS Mail — Mobile Preview';

  return (
    <div
      className={`mx-auto overflow-hidden rounded-2xl border shadow-xl transition-all duration-300 ${
        clientMode === 'mobile' ? 'max-w-[385px]' : 'w-full'
      } ${darkInbox ? 'border-slate-800 bg-[#0D1017] text-slate-100' : 'border-slate-200/90 bg-white text-slate-900'}`}
    >
      {/* Window chrome bar */}
      <div
        className={`flex items-center justify-between border-b px-4 py-2.5 ${
          darkInbox ? 'border-slate-800 bg-[#141923]' : 'border-slate-100 bg-slate-50/90'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
        </div>
        <span className={`text-[11px] font-semibold ${darkInbox ? 'text-slate-400' : 'text-slate-500'}`}>
          {clientTitle}
        </span>
        <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-500">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          LIVE
        </span>
      </div>

      {/* Email headers */}
      <div
        className={`space-y-1.5 border-b px-5 py-3 text-xs ${
          darkInbox ? 'border-slate-800/80 text-slate-400' : 'border-slate-100 text-slate-500'
        }`}
      >
        <div className="flex items-center gap-2">
          <span className="w-12 font-medium opacity-70">To:</span>
          <span
            className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
              darkInbox ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
            }`}
          >
            alex.rivera@acme.co
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-12 font-medium opacity-70">Subject:</span>
          <span className={`font-semibold ${darkInbox ? 'text-slate-200' : 'text-slate-800'}`}>
            Excited to share our interactive brand launch 🚀
          </span>
        </div>
      </div>

      {/* Email body + live animated signature */}
      <div className="p-5 sm:p-6">
        <div
          className={`mb-5 space-y-2 text-[13px] leading-relaxed ${
            darkInbox ? 'text-slate-300' : 'text-slate-600'
          }`}
        >
          <p>Hi Alex,</p>
          <p>
            Loved catching up earlier! I put together the deck and interactive concepts we discussed — feel free to grab a quick slot directly from my signature below.
          </p>
        </div>

        <div className={`border-t pt-4 ${darkInbox ? 'border-slate-800' : 'border-slate-100'}`}>
          {innerContent}
        </div>
      </div>
    </div>
  );
};
