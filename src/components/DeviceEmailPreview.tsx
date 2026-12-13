import React, { useState } from 'react';
import {
  Monitor,
  Smartphone,
  ArrowLeft,
  Archive,
  Trash2,
  Mail,
  MoreVertical,
  Reply,
  ChevronDown,
  User,
  Save,
  MailPlus,
  Check,
} from 'lucide-react';
import type { SignatureConfig } from '../types/signature';
import { SignaturePreview } from './SignaturePreview';

export type PreviewClient = 'gmail' | 'apple' | 'outlook';
export type PreviewDevice = 'desktop' | 'phone';

interface DeviceEmailPreviewProps {
  config: SignatureConfig;
  isDark: boolean;
  replayKey: number;
  isAr?: boolean;
  onSave?: () => void;
  savedOk?: boolean;
  onCopyForMail?: () => void;
  copiedMailOk?: boolean;
  showToolbar?: boolean;
}

const GmailLogo = () => (
  <svg className="h-4.5 w-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M2 6.5V19a1.5 1.5 0 0 0 1.5 1.5H6V11.3L2 8.2V6.5z" />
    <path fill="#34A853" d="M22 6.5V19a1.5 1.5 0 0 1-1.5 1.5H18V11.3l4-3.1V6.5z" />
    <path fill="#FBBC05" d="M18 11.3V6l2.4-1.8A1.5 1.5 0 0 1 22 5.4v2.8l-4 3.1z" />
    <path fill="#EA4335" d="M6 11.3V6l6 4.5L18 6v5.3l-6 4.5-6-4.5z" />
    <path fill="#C5221F" d="M2 5.4A1.5 1.5 0 0 1 3.6 4.2L6 6v5.3L2 8.2V5.4z" />
  </svg>
);

const AppleMailLogo = () => (
  <span className="inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md bg-gradient-to-b from-sky-400 to-blue-600 text-white">
    <Mail className="h-3 w-3" />
  </span>
);

const OutlookLogo = () => (
  <span className="inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md bg-[#0078D4] text-[10px] font-extrabold text-white">
    O
  </span>
);

const SignalIcon = () => (
  <svg className="h-[11px] w-[17px] fill-current" viewBox="0 0 18 12" aria-hidden="true">
    <rect x="0.5" y="8" width="2.8" height="3.8" rx="0.9" />
    <rect x="5" y="5.8" width="2.8" height="6" rx="0.9" />
    <rect x="9.5" y="3.4" width="2.8" height="8.4" rx="0.9" />
    <rect x="14" y="0.8" width="2.8" height="11" rx="0.9" />
  </svg>
);

const WifiIcon = () => (
  <svg className="h-[11px] w-[15px] fill-current" viewBox="0 0 18 13" aria-hidden="true">
    <path d="M9 10.1a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 0 0 0-2.9zm-3.4-2.15a5.1 5.1 0 0 1 6.8 0l-1.15 1.2a3.45 3.45 0 0 0-4.5 0L5.6 7.95zm-2.75-2.8a8.9 8.9 0 0 1 12.3 0l-1.15 1.2a7.2 7.2 0 0 0-10 0L2.85 5.15zm-2.55-2.6a12.7 12.7 0 0 1 17.4 0l-1.15 1.2a11 11 0 0 0-15.1 0L.3 2.55z" />
  </svg>
);

const BatteryIcon = () => (
  <svg className="h-[12px] w-[25px]" viewBox="0 0 27 13" aria-hidden="true">
    <rect
      x="0.75"
      y="1"
      width="22"
      height="11"
      rx="3.2"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      opacity="0.45"
    />
    <rect x="2.6" y="2.8" width="18.3" height="7.4" rx="1.7" fill="currentColor" />
    <path d="M24.2 4.6v3.8a1.6 1.6 0 0 0 1.3-1.5v-.8a1.6 1.6 0 0 0-1.3-1.5z" fill="currentColor" opacity="0.45" />
  </svg>
);

export const DeviceEmailPreview: React.FC<DeviceEmailPreviewProps> = ({
  config,
  isDark,
  replayKey,
  isAr = false,
  onSave,
  savedOk = false,
  onCopyForMail,
  copiedMailOk = false,
  showToolbar = true,
}) => {
  const [client, setClient] = useState<PreviewClient>('gmail');
  const [clientMenuOpen, setClientMenuOpen] = useState(false);
  const [device, setDevice] = useState<PreviewDevice>('phone');
  const [localReplay, setLocalReplay] = useState(0);
  const effectiveReplay = replayKey + localReplay;

  const clientMeta: Record<PreviewClient, { label: string; icon: React.ReactNode }> = {
    gmail: { label: 'Gmail', icon: <GmailLogo /> },
    apple: { label: 'Apple Mail', icon: <AppleMailLogo /> },
    outlook: { label: 'Outlook', icon: <OutlookLogo /> },
  };

  const pillShell = isDark
    ? 'border-white/10 bg-[#1A1B22] text-white shadow-lg shadow-black/30'
    : 'border-slate-200/90 bg-white text-slate-900 shadow-sm shadow-slate-900/5';

  const activeDevicePill = isDark
    ? 'bg-[#2B2D38] text-white'
    : 'bg-[#E6E8EE] text-slate-900';

  const inactiveDevicePill = isDark
    ? 'text-zinc-400 hover:text-zinc-200'
    : 'text-slate-600 hover:text-slate-900';

  const emailContent = (isPhone: boolean) => (
    <div className="flex flex-1 flex-col bg-white text-[#1F1F1F]" dir="ltr">
      {/* Gmail Action Toolbar */}
      <div className="flex items-center justify-between px-4 pb-2.5 pt-2 text-[#444746]">
        <ArrowLeft className="h-[19px] w-[19px] stroke-[1.9]" />
        <div className="flex items-center gap-4.5">
          <Archive className="h-[18px] w-[18px] stroke-[1.8]" />
          <Trash2 className="h-[18px] w-[18px] stroke-[1.8]" />
          <Mail className="h-[18px] w-[18px] stroke-[1.8]" />
          <MoreVertical className="h-[18px] w-[18px] stroke-[1.8]" />
        </div>
      </div>

      {/* Subject + Inbox Tag */}
      <div className="px-4 pt-1.5">
        <h2
          className={`font-normal tracking-[-0.01em] text-[#1F1F1F] ${
            isPhone ? 'text-[20px] leading-[1.3]' : 'text-[23px] leading-snug'
          }`}
        >
          Check out my Custom Esignature!
          <span className="ms-2 inline-block align-middle rounded-[4px] bg-[#EDEDED] px-1.5 py-[2px] text-[10.5px] font-medium text-[#5F6368]">
            {client === 'gmail' ? 'Inbox' : client === 'apple' ? 'Mail' : 'Focused'}
          </span>
        </h2>

        {/* Sender Row */}
        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#ECEFF1] text-[#9AA0A6]">
              <User className="h-4.5 w-4.5 fill-current" />
            </div>
            <div className="leading-tight">
              <div className="flex items-baseline gap-2">
                <span className="text-[13.5px] font-semibold text-[#1F1F1F]">
                  Custom Esignature
                </span>
                <span className="text-[11.5px] text-[#5F6368]">May 6</span>
              </div>
              <div className="mt-0.5 inline-flex items-center gap-0.5 text-[11.5px] text-[#5F6368]">
                <span>to me</span>
                <ChevronDown className="h-3 w-3" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 text-[#5F6368]">
            <Reply className="h-[18px] w-[18px]" />
            <MoreVertical className="h-[18px] w-[18px]" />
          </div>
        </div>
      </div>

      {/* Signature Preview Body */}
      <div className={`flex-1 ${isPhone ? 'px-3.5 pb-6 pt-4' : 'px-5 pb-8 pt-6'}`}>
        <SignaturePreview
          config={config}
          darkInbox={false}
          replayKey={effectiveReplay}
          compact={isPhone}
        />
      </div>
    </div>
  );

  return (
    <div className="flex w-full flex-col items-center">
      {/* ==================== FLOATING TOP PILLS ==================== */}
      {showToolbar && (
      <div className="mb-7 flex flex-wrap items-center justify-center gap-3">
        {/* Email Client Dropdown Pill */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setClientMenuOpen((o) => !o)}
            className={`inline-flex h-11 min-w-[164px] items-center justify-between gap-3 rounded-2xl border px-4 text-[14px] font-medium transition ${pillShell}`}
          >
            <span className="flex items-center gap-2.5">
              {clientMeta[client].icon}
              <span>{clientMeta[client].label}</span>
            </span>
            <span className="text-[10px] opacity-75">▼</span>
          </button>

          {clientMenuOpen && (
            <div
              className={`anim-alert-enter absolute start-0 top-full z-30 mt-2 w-48 rounded-2xl border p-1.5 shadow-2xl ${
                isDark
                  ? 'border-white/10 bg-[#1B1D24] text-white'
                  : 'border-slate-200 bg-white text-slate-900'
              }`}
            >
              {(['gmail', 'apple', 'outlook'] as PreviewClient[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setClient(c);
                    setClientMenuOpen(false);
                    setLocalReplay((k) => k + 1);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    client === c
                      ? isDark
                        ? 'bg-white/10 text-white'
                        : 'bg-slate-100 text-slate-950'
                      : isDark
                      ? 'text-zinc-300 hover:bg-white/[0.05]'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {clientMeta[c].icon}
                  <span>{clientMeta[c].label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Desktop | Phone Segmented Switch */}
        <div className={`inline-flex h-11 items-center rounded-2xl border p-1 ${pillShell}`}>
          <button
            type="button"
            onClick={() => {
              setDevice('desktop');
              setLocalReplay((k) => k + 1);
            }}
            className={`inline-flex h-full items-center gap-2 rounded-xl px-4 text-[13.5px] font-medium transition ${
              device === 'desktop' ? activeDevicePill : inactiveDevicePill
            }`}
          >
            <Monitor className="h-4 w-4" />
            <span>Desktop</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setDevice('phone');
              setLocalReplay((k) => k + 1);
            }}
            className={`inline-flex h-full items-center gap-2 rounded-xl px-4 text-[13.5px] font-medium transition ${
              device === 'phone' ? activeDevicePill : inactiveDevicePill
            }`}
          >
            <Smartphone className="h-4 w-4" />
            <span>Phone</span>
          </button>
        </div>

        {/* Save Signature Pill */}
        {onSave && (
          <button
            type="button"
            onClick={onSave}
            className={`inline-flex h-11 items-center gap-2 rounded-2xl border px-4 text-[13.5px] font-medium transition ${
              savedOk
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400 shadow-sm'
                : `${pillShell} ${isDark ? 'hover:bg-[#23252E]' : 'hover:bg-slate-50'}`
            }`}
          >
            {savedOk ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            <span>
              {savedOk
                ? isAr
                  ? 'تم الحفظ'
                  : 'Saved'
                : isAr
                ? 'حفظ'
                : 'Save'}
            </span>
          </button>
        )}

        {/* Add to Mail Pill */}
        {onCopyForMail && (
          <button
            type="button"
            onClick={onCopyForMail}
            className={`inline-flex h-11 items-center gap-2 rounded-2xl px-4.5 text-[13.5px] font-semibold transition shadow-sm ${
              isDark
                ? 'bg-white text-[#0B0D12] hover:bg-zinc-200'
                : 'bg-[#0B0D12] text-white hover:bg-slate-800'
            }`}
          >
            {copiedMailOk ? (
              <Check className="h-4 w-4 text-emerald-600" />
            ) : (
              <MailPlus className="h-4 w-4" />
            )}
            <span>
              {copiedMailOk
                ? isAr
                  ? 'تم النسخ!'
                  : 'Copied!'
                : isAr
                ? 'إضافة للإيميل'
                : 'Add to Mail'}
            </span>
          </button>
        )}
      </div>
      )}

      {/* ==================== 3/4 PHOTOREALISTIC IPHONE 16 PRO TITANIUM MOCKUP ==================== */}
      {device === 'phone' ? (
        <div
          className="relative mx-auto w-full max-w-[404px] select-none"
          style={{
            WebkitMaskImage:
              'linear-gradient(to bottom, #000 0%, #000 83%, rgba(0,0,0,0.45) 93%, transparent 100%)',
            maskImage:
              'linear-gradient(to bottom, #000 0%, #000 83%, rgba(0,0,0,0.45) 93%, transparent 100%)',
          }}
        >
          {/* 3D Brushed Titanium Side Hardware Buttons */}
          <div
            aria-hidden
            className="absolute -start-[3.5px] top-[112px] h-[28px] w-[4px] rounded-s-[3px] bg-gradient-to-b from-[#E7E4DC] via-[#9E9A91] to-[#6E6B64]"
          />
          <div
            aria-hidden
            className="absolute -start-[3.5px] top-[160px] h-[54px] w-[4px] rounded-s-[3px] bg-gradient-to-b from-[#E7E4DC] via-[#A9A59B] to-[#6E6B64]"
          />
          <div
            aria-hidden
            className="absolute -start-[3.5px] top-[226px] h-[54px] w-[4px] rounded-s-[3px] bg-gradient-to-b from-[#E7E4DC] via-[#A9A59B] to-[#6E6B64]"
          />
          <div
            aria-hidden
            className="absolute -end-[3.5px] top-[186px] h-[82px] w-[4px] rounded-e-[3px] bg-gradient-to-b from-[#EAE7DF] via-[#A8A49B] to-[#6C6962]"
          />

          {/* Outer Natural Titanium Metallic Frame — 3/4 Open Bottom */}
          <div
            className="relative rounded-t-[58px] px-[4px] pt-[4px] pb-0"
            style={{
              background:
                'linear-gradient(155deg, #ECEAE3 0%, #BEB9AF 18%, #88847C 42%, #D8D5CD 68%, #9D9990 100%)',
            }}
          >
            {/* Top Metallic Antenna Band Lines */}
            <span
              aria-hidden
              className="pointer-events-none absolute start-0 top-[76px] z-10 h-[4px] w-[4.5px] bg-[#66635C]/75"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute end-0 top-[76px] z-10 h-[4px] w-[4.5px] bg-[#66635C]/75"
            />

            {/* Inner Chamfered Black Glass Bezel — Open Bottom */}
            <div className="relative rounded-t-[54px] bg-[#070709] px-[11px] pt-[11px] pb-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
              {/* Micro Top Earpiece Speaker Slit */}
              <div
                aria-hidden
                className="pointer-events-none absolute left-1/2 top-[4px] z-20 h-[3px] w-[52px] -translate-x-1/2 rounded-full bg-[#1C1D21]"
              />

              {/* OLED Display Screen — 3/4 Cropped Height */}
              <div className="relative flex min-h-[530px] flex-col overflow-hidden rounded-t-[44px] bg-white pb-10">
                {/* iOS Status Bar + True Dynamic Island */}
                <div className="flex items-center justify-between bg-white px-7 pb-2.5 pt-3.5 text-[#09090B]">
                  <span className="w-[56px] text-[14.5px] font-semibold tracking-[-0.02em]">
                    9:41
                  </span>

                  {/* Realistic Dynamic Island with Sapphire Front Camera Lens */}
                  <div className="relative flex h-[31px] w-[114px] items-center justify-end rounded-full bg-[#050507] px-2.5 shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.06)]">
                    <span className="me-auto ms-2 h-[8px] w-[8px] rounded-full bg-[#11131A]" />
                    <span className="relative flex h-[13px] w-[13px] items-center justify-center rounded-full bg-[#101524] ring-[1.5px] ring-[#1E2230]">
                      <span className="h-[6px] w-[6px] rounded-full bg-gradient-to-tr from-[#1D2D66] via-[#3B5998] to-[#93C5FD]" />
                      <span className="absolute right-[2.5px] top-[2.5px] h-[2px] w-[2px] rounded-full bg-white/80" />
                    </span>
                  </div>

                  <div className="flex w-[64px] items-center justify-end gap-1.5 text-[#09090B]">
                    <SignalIcon />
                    <WifiIcon />
                    <BatteryIcon />
                  </div>
                </div>

                {/* Live Email Screen */}
                {emailContent(true)}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ==================== CLEAN DESKTOP EMAIL WINDOW ==================== */
        <div className="w-full max-w-[680px] overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_70px_-18px_rgba(0,0,0,0.38)]">
          <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8F9FB] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-[#FF5F56]" />
              <span className="h-3 w-3 rounded-full bg-[#FFBD2E]" />
              <span className="h-3 w-3 rounded-full bg-[#27C93F]" />
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-slate-200/80 bg-white px-3 py-1 text-[11px] font-medium text-slate-500">
              {clientMeta[client].icon}
              <span>
                {client === 'gmail'
                  ? 'mail.google.com/mail/u/0/#inbox'
                  : client === 'apple'
                  ? 'Apple Mail — Inbox'
                  : 'outlook.office.com/mail/inbox'}
              </span>
            </div>
            <div className="w-12" />
          </div>

          <div className="px-3 py-2">{emailContent(false)}</div>
        </div>
      )}
    </div>
  );
};
