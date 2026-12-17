import type { SignatureConfig, SignatureFont } from '../types/signature';
import { VERIFIED_BADGE_SVG_DATA_URI } from '../components/VerifiedBadgeIcon';

function getFontStack(font: SignatureFont): string {
  switch (font) {
    case 'playfair':
      return "'Playfair Display', Georgia, serif";
    case 'cairo':
      return "'Cairo', 'Segoe UI', Tahoma, sans-serif";
    case 'jakarta':
      return "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif";
    case 'inter':
    default:
      return "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getBorderRadius(shape: SignatureConfig['avatarShape']): string {
  if (shape === 'circle') return '9999px';
  if (shape === 'rounded') return '14px';
  return '0px';
}

function getSocialBadgeColor(id: string, accent: string): string {
  switch (id) {
    case 'linkedin':
      return '#0A66C2';
    case 'x':
      return '#0F172A';
    case 'instagram':
      return '#E1306C';
    case 'youtube':
      return '#FF0000';
    case 'github':
      return '#181717';
    case 'behance':
      return '#1769FF';
    case 'whatsapp':
      return '#25D366';
    default:
      return accent;
  }
}

function getSocialInitial(id: string): string {
  switch (id) {
    case 'linkedin':
      return 'in';
    case 'x':
      return '𝕏';
    case 'instagram':
      return 'IG';
    case 'youtube':
      return '▶';
    case 'github':
      return 'GH';
    case 'behance':
      return 'Bē';
    case 'whatsapp':
      return 'WA';
    default:
      return '•';
  }
}

/**
 * Generates clean, table-based email-client-safe HTML with embedded CSS animation keyframes
 * for modern clients (Apple Mail, iOS Mail, Thunderbird, web previews) and graceful fallback
 * for Gmail/Outlook.
 */
export function generateEmailSignatureHtml(config: SignatureConfig): string {
  const fontStack = getFontStack(config.fontFamily);
  const radius = getBorderRadius(config.avatarShape);
  const enabledSocials = config.socialLinks.filter((s) => s.enabled);
  const enabledCustomLinks = (config.customLinks ?? []).filter(
    (l) => l.enabled && (l.label.trim().length > 0 || l.url.trim().length > 0)
  );
  const baseSize = config.fontSize;

  const normalizeUrl = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return '#';
    if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
  };

  const verifiedBadgeHtml = config.showVerifiedBadge
    ? `<img src="${VERIFIED_BADGE_SVG_DATA_URI}" alt="Verified" width="17" height="17" style="display:inline-block;vertical-align:middle;margin-left:5px;width:17px;height:17px;border:0;" />`
    : '';

  const socialStyle = config.socialIconStyle ?? 'brand';
  const socialCustomColor = config.socialIconColor ?? config.accentColor;
  const customLinkStyle = config.customLinkIconStyle ?? 'brand';
  const customLinkCustomColor = config.customLinkIconColor ?? config.accentColor;

  const resolveSocialColorHtml = (id: string) => {
    if (socialStyle === 'black') return '#111827';
    if (socialStyle === 'custom') return socialCustomColor;
    return getSocialBadgeColor(id, config.accentColor);
  };

  const customLinkAccentHtml =
    customLinkStyle === 'black'
      ? '#111827'
      : customLinkStyle === 'custom'
      ? customLinkCustomColor
      : config.accentColor;

  const defaultLinkIconDataUri = `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${customLinkAccentHtml}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17H7A5 5 0 0 1 7 7h2"/><path d="M15 7h2a5 5 0 1 1 0 10h-2"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`
  )}`;

  const customLinksHtml =
    enabledCustomLinks.length > 0
      ? `<div style="margin-top:8px;">${enabledCustomLinks
          .map((link) => {
            const label = escapeHtml(
              link.label.trim() || link.url.replace(/^https?:\/\//i, '').replace(/\/$/, '')
            );
            const iconImg = link.iconUrl
              ? `<img src="${link.iconUrl}" alt="" width="13" height="13" style="display:inline-block;vertical-align:middle;margin-right:5px;width:13px;height:13px;object-fit:contain;border:0;${customLinkStyle === 'black' ? 'filter:brightness(0);' : ''}" />`
              : `<img src="${defaultLinkIconDataUri}" alt="" width="12" height="12" style="display:inline-block;vertical-align:middle;margin-right:5px;width:12px;height:12px;border:0;" />`;
            return `<a href="${escapeHtml(normalizeUrl(link.url))}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-right:6px;margin-bottom:4px;padding:3px 10px;border-radius:9999px;background:${customLinkAccentHtml}16;border:1px solid ${customLinkAccentHtml}33;color:${customLinkAccentHtml};font-size:11px;font-weight:600;text-decoration:none;font-family:${fontStack};">${iconImg}<span style="vertical-align:middle;">${label}</span></a>`;
          })
          .join('')}</div>`
      : '';

  if (config.template === 'fintech-pill') {
    const brandAccent = config.accentColor || '#5B3E96';
    const roleCompanyPill = [config.jobTitle?.trim(), config.company?.trim()]
      .filter(Boolean)
      .join(' ');
    const mintRow = [
      config.email
        ? `<a href="mailto:${escapeHtml(config.email)}" style="display:inline-block;margin-right:16px;margin-bottom:4px;color:#111827;font-size:12px;font-weight:500;text-decoration:none;"><span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:9999px;background:#8CE09B;color:#111827;margin-right:6px;font-size:11px;">&#9993;</span>${escapeHtml(config.email)}</a>`
        : '',
      config.phone
        ? `<a href="tel:${escapeHtml(config.phone.replace(/\s+/g, ''))}" style="display:inline-block;margin-right:16px;margin-bottom:4px;color:#111827;font-size:12px;font-weight:500;text-decoration:none;"><span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:9999px;background:#8CE09B;color:#111827;margin-right:6px;font-size:11px;">&#9742;</span>${escapeHtml(config.phone)}</a>`
        : '',
    ]
      .filter(Boolean)
      .join('');
    const logoRight = config.showLogo
      ? config.logoUrl
        ? `<img src="${config.logoUrl}" alt="${escapeHtml(config.company || config.logoText)}" height="36" style="display:block;height:36px;max-width:120px;object-fit:contain;" />`
        : config.company || config.logoText
        ? `<span style="font-size:20px;font-weight:800;color:${brandAccent}73;letter-spacing:-0.02em;">${escapeHtml(config.company || config.logoText)}</span>`
        : ''
      : '';

    return `<!-- Generated by CustomEsignature Studio (Fintech Pill) -->
<table cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="font-family:${fontStack};color:#111827;max-width:560px;width:100%;border:1px solid #ECEEF2;border-radius:14px;border-collapse:separate;padding:20px 24px;background:#FFFFFF;">
  <tr>
    ${
      config.showAvatar && config.avatarUrl
        ? `<td valign="middle" width="106" style="padding-right:20px;">
            <img src="${config.avatarUrl}" alt="${escapeHtml(config.fullName)}" width="84" height="112" style="display:block;width:84px;height:112px;border-radius:${config.avatarShape === 'square' ? '0' : config.avatarShape === 'rounded' ? '16px' : '9999px'};object-fit:cover;object-position:top;background:${brandAccent}24;" />
          </td>`
        : ''
    }
    <td valign="middle">
      <table cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td valign="top">
            <div style="font-size:25px;font-weight:800;color:${brandAccent};line-height:1.12;letter-spacing:-0.025em;">${escapeHtml(config.fullName)}</div>
            ${
              roleCompanyPill
                ? `<div style="margin-top:8px;"><span style="display:inline-block;padding:5px 14px;background:#181A24;color:#FFFFFF;font-size:12px;font-weight:500;border-radius:3px 9999px 9999px 12px;">${escapeHtml(roleCompanyPill)}</span></div>`
                : ''
            }
          </td>
          ${logoRight ? `<td valign="top" align="right" style="padding-left:12px;">${logoRight}</td>` : ''}
        </tr>
      </table>
      ${mintRow ? `<div style="margin-top:14px;">${mintRow}</div>` : ''}
      ${customLinksHtml}
    </td>
  </tr>
</table>`;
  }

  if (config.template === 'editorial-mono') {
    const firstName = (config.fullName || 'Signature').trim().split(/\s+/)[0] || 'Signature';
    const monoInfoHtml = [
      config.jobTitle?.trim()
        ? `<div style="font-weight:500;color:#4B5563;">${escapeHtml(config.jobTitle.trim())}</div>`
        : '',
      config.company?.trim()
        ? `<div style="color:#6B7280;">${escapeHtml(config.company.trim())}</div>`
        : '',
      config.phone?.trim()
        ? `<div style="color:#6B7280;"><a href="tel:${escapeHtml(config.phone.replace(/\s+/g, ''))}" style="color:#6B7280;text-decoration:none;">${escapeHtml(config.phone.trim())}</a></div>`
        : '',
    ]
      .filter(Boolean)
      .join('');
    const barcodePattern = [2, 1, 1, 2, 1, 3, 1, 1, 2, 1, 1, 3, 1, 2, 1, 1, 2, 1, 2];
    const barcodeCells = barcodePattern
      .map((w, idx) =>
        idx % 2 === 0
          ? `<td width="${w}" height="14" bgcolor="#111827" style="width:${w}px;height:14px;background:#111827;font-size:0;line-height:0;">&nbsp;</td><td width="1" height="14" style="width:1px;height:14px;font-size:0;line-height:0;">&nbsp;</td>`
          : `<td width="${w + 1}" height="14" style="width:${w + 1}px;height:14px;font-size:0;line-height:0;">&nbsp;</td>`
      )
      .join('');
    const monoSocials = enabledSocials
      .map(
        (s) =>
          `<a href="${escapeHtml(normalizeUrl(s.url))}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(s.label)}" style="display:inline-block;margin-right:5px;width:22px;height:22px;line-height:22px;text-align:center;border-radius:9999px;background:${socialStyle === 'custom' ? socialCustomColor : '#111827'};color:#FFFFFF;text-decoration:none;font-size:10px;font-weight:700;font-family:${fontStack};">${getSocialInitial(s.id)}</a>`
      )
      .join('');
    const emailPill = config.email
      ? `<a href="mailto:${escapeHtml(config.email)}" style="display:inline-block;vertical-align:middle;padding:3px 10px;border-radius:9999px;border:1px solid #9CA3AF;color:#374151;font-size:10px;text-decoration:none;font-family:${fontStack};">&#9993;&nbsp;${escapeHtml(config.email)}</a>`
      : '';

    return `<!-- Generated by CustomEsignature Studio (Monochrome Editorial) -->
<table cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="font-family:${fontStack};color:#111827;max-width:560px;width:100%;border:1px solid #EAECEF;border-radius:10px;border-collapse:separate;background:#FFFFFF;overflow:hidden;">
  <tr>
    <td valign="middle" style="padding:20px 10px 20px 22px;">
      <div style="font-size:12px;color:#4B5563;">Hey I'm</div>
      <div style="margin-top:4px;font-size:24px;font-weight:500;color:#111827;line-height:1.12;letter-spacing:-0.02em;">${escapeHtml(config.fullName)}</div>
      ${
        config.jobTitle || config.company
          ? `<div style="margin-top:10px;font-size:11px;color:#6B7280;">${config.showDivider ? '<span style="display:inline-block;width:22px;height:1px;background:#9CA3AF;vertical-align:middle;margin-right:7px;"></span>' : ''}<span style="vertical-align:middle;">${escapeHtml(config.jobTitle || config.company)}</span></div>`
          : ''
      }
    </td>
    ${
      config.showAvatar && config.avatarUrl
        ? `<td valign="bottom" width="118" align="center" style="padding:12px 6px 0 6px;">
            <img src="${config.avatarUrl}" alt="${escapeHtml(config.fullName)}" width="112" height="142" style="display:block;width:112px;height:142px;object-fit:cover;object-position:top;filter:grayscale(100%) contrast(1.06);" />
          </td>`
        : ''
    }
    <td valign="middle" width="236" style="padding:16px 20px 14px 10px;">
      <div style="line-height:24px;">${monoSocials}${emailPill}</div>
      ${monoInfoHtml ? `<div style="margin-top:9px;font-size:10px;line-height:1.5;color:#6B7280;">${monoInfoHtml}</div>` : ''}
      ${customLinksHtml}
      <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:12px;border-collapse:collapse;">
        <tr>
          <td valign="bottom" align="left">
            <table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;"><tr>${barcodeCells}</tr></table>
          </td>
          <td valign="bottom" align="right" style="font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:18px;font-weight:700;color:#111827;">
            ${escapeHtml(firstName)}
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>`;
  }

  if (config.template === 'minimal-verified') {
    const goldAccent = config.accentColor || '#F5A623';
    const roleCompany = [config.jobTitle, config.company].filter(Boolean).join(', ');

    const footerSocialsHtml =
      enabledSocials.length > 0
        ? `<div style="margin-top:12px;animation:msLn .46s cubic-bezier(.16,1,.3,1) .82s 1 both;">${enabledSocials
            .map((s) => {
              const ink = resolveSocialColorHtml(s.id);
              const bg = socialStyle === 'black' ? '#F1F2F6' : `${ink}1A`;
              return `<a href="${escapeHtml(normalizeUrl(s.url))}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(s.label)}" style="display:inline-block;margin-right:6px;width:28px;height:28px;line-height:28px;text-align:center;border-radius:9999px;background:${bg};color:${ink};text-decoration:none;font-size:11px;font-weight:700;font-family:${fontStack};">${getSocialInitial(s.id)}</a>`;
            })
            .join('')}</div>`
        : '';

    const rightEmblemCell = config.showLogo
      ? `<td valign="top" width="80" align="right" style="padding-left:12px;">
          ${
            config.logoUrl
              ? `<img src="${config.logoUrl}" alt="${escapeHtml(config.company || config.logoText)}" width="68" height="68" style="display:block;width:68px;height:68px;border-radius:10px;object-fit:contain;" />`
              : `<div style="width:68px;height:68px;line-height:62px;text-align:center;border-radius:9999px;border:3.5px solid ${goldAccent};color:${goldAccent};font-size:24px;font-weight:800;font-family:${fontStack};">${escapeHtml((config.logoText || config.company || 'B').slice(0, 1).toUpperCase())}</div>`
          }
        </td>`
      : '';

    const minimalVerifiedCheck = config.showVerifiedBadge
      ? `<img src="${VERIFIED_BADGE_SVG_DATA_URI}" alt="Verified" width="19" height="19" style="display:inline-block;vertical-align:middle;margin-left:6px;width:19px;height:19px;border:0;" />`
      : '';

    return `<!-- Generated by CustomEsignature Studio (Minimal Verified — One-Shot Entrance to Stillness) -->
<style>
  @keyframes msAv{0%{opacity:0;clip-path:polygon(34% 0%,66% 0%,42% 100%,10% 100%);transform:scale(1.1)}100%{opacity:1;clip-path:polygon(0% 0%,100% 0%,100% 100%,0% 100%);transform:scale(1)}}
  @keyframes msNm{0%{opacity:0;clip-path:inset(0 100% 0 0);transform:translateY(4px)}100%{opacity:1;clip-path:inset(0 0% 0 0);transform:translateY(0)}}
  @keyframes msLn{0%{opacity:0;transform:translateY(7px)}100%{opacity:1;transform:translateY(0)}}
  @keyframes msBr{0%{opacity:0;transform:scaleX(0)}100%{opacity:1;transform:scaleX(1)}}
  @keyframes msBd{0%{opacity:0;transform:scale(.25)}65%{opacity:1;transform:scale(1.18)}100%{opacity:1;transform:scale(1)}}
  @keyframes msLg{0%{opacity:0;clip-path:inset(0 100% 0 0);transform:scale(.94)}100%{opacity:1;clip-path:inset(0 0% 0 0);transform:scale(1)}}
</style>
<table cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="font-family:${fontStack};color:#1F2937;max-width:500px;width:100%;border:1px solid #DCDFE6;border-radius:10px;border-collapse:separate;padding:16px;background:#FFFFFF;">
  <tr>
    ${
      config.showAvatar
        ? `<td valign="top" width="124" style="padding-right:16px;">
            <img src="${config.avatarUrl}" alt="${escapeHtml(config.fullName)}" width="112" height="112" style="display:block;width:112px;height:112px;border-radius:${radius};object-fit:cover;background:#D8DCE6;animation:msAv .78s cubic-bezier(.16,1,.3,1) .14s 1 both;" />
          </td>`
        : ''
    }
    <td valign="top">
      <table cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td valign="top">
            <div style="font-size:20px;font-weight:800;color:#111827;line-height:1.2;"><span style="display:inline-block;animation:msNm .56s cubic-bezier(.22,1,.36,1) .24s 1 both;">${escapeHtml(config.fullName)}</span>${minimalVerifiedCheck.replace('style="', 'style="animation:msBd .42s cubic-bezier(.34,1.56,.64,1) .62s 1 both;')}</div>
            ${roleCompany ? `<div style="margin-top:3px;font-size:13px;color:#6B7280;animation:msLn .46s cubic-bezier(.16,1,.3,1) .36s 1 both;">${escapeHtml(roleCompany)}</div>` : ''}
            ${config.showDivider ? `<div style="margin:10px 0;width:28px;height:3px;border-radius:9999px;background:${goldAccent};transform-origin:left center;animation:msBr .45s cubic-bezier(.16,1,.3,1) .48s 1 both;"></div>` : ''}
          </td>
          ${rightEmblemCell.replace('padding-left:12px;">', 'padding-left:12px;animation:msLg .58s cubic-bezier(.16,1,.3,1) .68s 1 both;">')}
        </tr>
      </table>
      <div style="font-size:12.5px;color:#374151;line-height:1.55;">
        ${config.phone ? `<div style="animation:msLn .44s cubic-bezier(.16,1,.3,1) .54s 1 both;"><a href="tel:${escapeHtml(config.phone.replace(/\s+/g, ''))}" style="color:#374151;text-decoration:none;">${escapeHtml(config.phone)}</a></div>` : ''}
        ${config.email ? `<div style="animation:msLn .44s cubic-bezier(.16,1,.3,1) .64s 1 both;"><a href="mailto:${escapeHtml(config.email)}" style="color:#374151;text-decoration:none;">${escapeHtml(config.email)}</a></div>` : ''}
      </div>
      ${footerSocialsHtml}
      ${customLinksHtml}
    </td>
  </tr>
</table>`;
  }

  if (config.template === 'showcase') {
    const railIcons = [
      ...(config.website
        ? [
            `<a href="${escapeHtml(normalizeUrl(config.website))}" target="_blank" style="display:block;padding:5px 0;text-decoration:none;color:${resolveSocialColorHtml('web')};font-size:12px;font-weight:700;text-align:center;">🌐</a>`,
          ]
        : []),
      ...enabledSocials.map(
        (s) =>
          `<a href="${escapeHtml(normalizeUrl(s.url))}" target="_blank" rel="noopener noreferrer" style="display:block;padding:5px 0;text-decoration:none;color:${resolveSocialColorHtml(s.id)};font-size:11px;font-weight:700;text-align:center;font-family:${fontStack};">${getSocialInitial(s.id)}</a>`
      ),
    ].join('');

    const rightLogoCell = config.showLogo
      ? `<td valign="middle" width="112" align="right">
            ${
              config.logoUrl
                ? `<div style="width:108px;height:108px;border-radius:16px;border:1px solid #E5E7EB;background:#F8FAFC;text-align:center;line-height:108px;overflow:hidden;"><img src="${config.logoUrl}" alt="${escapeHtml(config.company || config.logoText)}" style="max-width:86px;max-height:86px;vertical-align:middle;object-fit:contain;" /></div>`
                : `<div style="width:108px;height:108px;border-radius:16px;background:linear-gradient(135deg, ${config.accentColor}, #141724);color:#FFFFFF;text-align:center;line-height:108px;font-size:12px;font-weight:800;letter-spacing:1px;">${escapeHtml(config.logoText || config.company.toUpperCase())}</div>`
            }
          </td>`
      : '';

    return `<!-- Generated by CustomEsignature Studio -->
<table cellpadding="0" cellspacing="0" border="0" style="font-family:${fontStack};color:#111827;max-width:460px;width:100%;border:1px solid #E5E7EB;border-radius:12px;overflow:hidden;border-collapse:separate;background:#FFFFFF;">
  <tr>
    <td style="padding:16px;">
      <table cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          ${
            railIcons
              ? `<td valign="middle" width="34" style="padding-right:14px;">
            <table cellpadding="0" cellspacing="0" border="0" width="32" style="border:1px solid #E5E7EB;border-radius:10px;background:#FFFFFF;">
              <tr><td style="padding:6px 4px;text-align:center;">${railIcons}</td></tr>
            </table>
          </td>`
              : ''
          }
          <td valign="top" style="padding-right:14px;">
            ${
              config.showAvatar
                ? `<img src="${config.avatarUrl}" alt="${escapeHtml(config.fullName)}" width="104" height="104" style="display:block;width:104px;height:104px;border-radius:${radius};object-fit:cover;margin-bottom:10px;" />`
                : ''
            }
            <div style="font-size:15px;font-weight:700;color:#111827;line-height:1.3;">${escapeHtml(config.fullName)}${verifiedBadgeHtml}</div>
            <div style="font-size:12px;color:#4B5563;line-height:1.35;">${escapeHtml(config.jobTitle)}</div>
            <div style="margin-top:10px;font-size:12px;font-weight:700;color:#111827;line-height:1.35;">${escapeHtml(config.company)}</div>
            ${
              config.email
                ? `<div style="font-size:12px;color:#4B5563;line-height:1.35;"><a href="mailto:${escapeHtml(config.email)}" style="color:#4B5563;text-decoration:none;">${escapeHtml(config.email)}</a></div>`
                : ''
            }
            ${
              config.phone
                ? `<div style="font-size:12px;color:#4B5563;line-height:1.35;"><a href="tel:${escapeHtml(config.phone)}" style="color:#4B5563;text-decoration:none;">${escapeHtml(config.phone)}</a></div>`
                : ''
            }
            ${customLinksHtml}
          </td>
          ${rightLogoCell}
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td align="center" style="background:#F7F8FA;border-top:1px solid #E5E7EB;padding:8px 12px;font-size:11px;color:#9CA3AF;font-family:${fontStack};">
      Sent with <strong style="color:#6B7280;">Custom Esignature</strong> ✓
    </td>
  </tr>
</table>`;
  }

  const isCard = config.template === 'creative-card';

  const socialHtml = enabledSocials
    .map(
      (s, i) => `
      <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-right:6px;text-decoration:none;width:26px;height:26px;line-height:26px;text-align:center;border-radius:7px;background:${resolveSocialColorHtml(s.id)};color:#FFFFFF;font-size:11px;font-weight:700;font-family:${fontStack};${config.socialAnimation !== 'none' ? `animation:ceBounce 2.4s ease-in-out ${i * 0.16}s 1 both;` : ''}">
        ${getSocialInitial(s.id)}
      </a>`
    )
    .join('');

  const signOffHtml = config.showSignOff
    ? `<tr><td colspan="2" style="padding-bottom:10px;font-family:'Caveat',Georgia,cursive;font-size:26px;color:${config.accentColor};line-height:1.1;">${escapeHtml(config.signOffText)}</td></tr>`
    : '';

  const avatarCell = config.showAvatar
    ? `<td valign="top" style="padding-right:16px;width:${config.avatarSize + 16}px;">
        <img src="${config.avatarUrl}" alt="${escapeHtml(config.fullName)}" width="${config.avatarSize}" height="${config.avatarSize}" style="display:block;width:${config.avatarSize}px;height:${config.avatarSize}px;border-radius:${radius};object-fit:cover;border:2px solid ${config.accentColor}22;" />
      </td>`
    : '';

  const ctaHtml = config.showCta
    ? `<div style="margin-top:12px;">
        <a href="${escapeHtml(config.ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:8px 16px;background:${config.accentColor};color:#FFFFFF;font-family:${fontStack};font-size:12px;font-weight:600;text-decoration:none;border-radius:8px;">
          ${escapeHtml(config.ctaText)}
        </a>
      </div>`
    : '';

  const bannerHtml = config.showBanner
    ? `<tr>
        <td colspan="2" style="padding-top:14px;">
          <a href="${escapeHtml(config.bannerUrl)}" target="_blank" rel="noopener noreferrer" style="display:block;padding:12px 16px;border-radius:10px;background:linear-gradient(135deg, ${config.accentColor}, #0F172A);color:#FFFFFF;text-decoration:none;font-family:${fontStack};">
            <div style="font-size:13px;font-weight:700;margin-bottom:2px;">${escapeHtml(config.bannerText)}</div>
            <div style="font-size:11px;opacity:0.86;">${escapeHtml(config.bannerSubtext)}</div>
          </a>
        </td>
      </tr>`
    : '';

  const disclaimerHtml = config.showDisclaimer
    ? `<tr>
        <td colspan="2" style="padding-top:10px;font-size:10px;color:#94A3B8;line-height:1.45;font-family:${fontStack};">
          ${escapeHtml(config.disclaimerText)}
        </td>
      </tr>`
    : '';

  const wrapperStyle = isCard
    ? `background:#F8FAFC;border:1px solid #E2E8F0;border-radius:14px;padding:18px;`
    : `padding:4px 0;`;

  return `<!-- Generated by CustomEsignature Studio -->
<style>
  @keyframes ceBounce { 0%, 60%, 100% { transform: translateY(0); } 30% { transform: translateY(-4px); } }
</style>
<table cellpadding="0" cellspacing="0" border="0" style="font-family:${fontStack};color:${config.textColor};max-width:540px;width:100%;border-collapse:separate;${wrapperStyle}">
  ${signOffHtml}
  <tr>
    ${avatarCell}
    <td valign="top" style="${config.showDivider && config.showAvatar ? `border-left:2px solid ${config.accentColor};padding-left:16px;` : ''}">
      <div style="font-size:${baseSize + 4}px;font-weight:700;color:${config.textColor};line-height:1.25;">
        ${escapeHtml(config.fullName)}${verifiedBadgeHtml}
      </div>
      <div style="font-size:${baseSize}px;color:${config.accentColor};font-weight:600;margin-top:2px;">
        ${escapeHtml(config.jobTitle)}${config.company ? ` · <span style="color:${config.mutedColor};font-weight:500;">${escapeHtml(config.company)}</span>` : ''}
      </div>
      ${config.department ? `<div style="font-size:${baseSize - 1}px;color:${config.mutedColor};margin-top:2px;">${escapeHtml(config.department)}</div>` : ''}
      <div style="margin-top:8px;font-size:${baseSize - 1}px;color:${config.mutedColor};line-height:1.65;">
        ${config.email ? `<a href="mailto:${escapeHtml(config.email)}" style="color:${config.textColor};text-decoration:none;">✉ ${escapeHtml(config.email)}</a>` : ''}
        ${config.phone ? `<span style="margin:0 6px;color:#CBD5E1;">|</span><a href="tel:${escapeHtml(config.phone)}" style="color:${config.mutedColor};text-decoration:none;">✆ ${escapeHtml(config.phone)}</a>` : ''}
        <br/>
        ${config.website ? `<a href="https://${escapeHtml(config.website.replace(/^https?:\/\//, ''))}" target="_blank" style="color:${config.accentColor};text-decoration:none;font-weight:600;">🌐 ${escapeHtml(config.website)}</a>` : ''}
        ${config.location ? `<span style="margin:0 6px;color:#CBD5E1;">|</span><span>${escapeHtml(config.location)}</span>` : ''}
      </div>
      ${customLinksHtml}
      ${enabledSocials.length > 0 ? `<div style="margin-top:10px;">${socialHtml}</div>` : ''}
      ${ctaHtml}
    </td>
  </tr>
  ${bannerHtml}
  ${
    config.showFooter && (config.footerText || '').trim()
      ? `<tr>
    <td colspan="2" style="padding-top:10px;">
      ${
        (config.footerUrl || '').trim()
          ? `<a href="${escapeHtml(
              /^https?:\/\//i.test((config.footerUrl || '').trim())
                ? (config.footerUrl || '').trim()
                : `https://${(config.footerUrl || '').trim()}`
            )}" target="_blank" rel="noopener noreferrer" style="display:block;padding:10px 14px;border-radius:10px;background:${escapeHtml(config.footerBgColor || '#0F172A')};color:${escapeHtml(config.footerTextColor || '#FFFFFF')};font-size:12px;font-weight:600;text-align:center;text-decoration:none;">${escapeHtml((config.footerText || '').trim())}</a>`
          : `<div style="padding:10px 14px;border-radius:10px;background:${escapeHtml(config.footerBgColor || '#0F172A')};color:${escapeHtml(config.footerTextColor || '#FFFFFF')};font-size:12px;font-weight:600;text-align:center;">${escapeHtml((config.footerText || '').trim())}</div>`
      }
    </td>
  </tr>`
      : ''
  }
  ${disclaimerHtml}
  ${
    config.showPoweredBy !== false
      ? `<tr>
    <td colspan="2" style="padding-top:10px;">
      <table cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#F8FAFC" style="border-collapse:separate;border-spacing:0;width:100%;background:#F8FAFC;border:1px solid #E5E7EB;border-radius:10px;">
        <tr>
          <td valign="middle" style="padding:7px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:11px;color:#64748B;">
            <span style="display:inline-block;width:16px;height:16px;line-height:16px;text-align:center;border-radius:9999px;background:#0000FF;color:#FFFFFF;font-size:10px;font-weight:700;vertical-align:middle;margin-right:6px;">✦</span><span style="vertical-align:middle;">Powered by <strong style="color:#0F172A;font-weight:800;">CustomEsign</strong></span>
          </td>
          <td valign="middle" align="right" style="padding:6px 10px;">
            <a href="${escapeHtml(
              typeof window !== 'undefined'
                ? `${window.location.origin}${window.location.pathname}#signup`
                : 'https://customesignature.com/#signup'
            )}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:5px 11px;border-radius:9999px;background:#0000FF;color:#FFFFFF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:10.5px;font-weight:700;text-decoration:none;white-space:nowrap;">Try Now &rarr;</a>
          </td>
        </tr>
      </table>
    </td>
  </tr>`
      : ''
  }
</table>`;
}

/**
 * Generates a standalone animated SVG signature card that plays smoothly in any browser
 * or SVG-capable embed.
 */
export function generateAnimatedSvgCard(config: SignatureConfig): string {
  const accent = config.accentColor;
  const fullName = escapeHtml(config.fullName);
  const roleLine = escapeHtml(
    `${config.jobTitle}${config.company ? ` · ${config.company}` : ''}`
  );
  const contactLine = escapeHtml(
    [config.email, config.phone, config.website].filter(Boolean).join('   •   ')
  );
  const signOff = escapeHtml(config.signOffText);
  const initials = config.fullName
    .split(' ')
    .map((p) => p[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="220" viewBox="0 0 600 220">
  <defs>
    <linearGradient id="bgAccent" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${accent}" />
      <stop offset="100%" stop-color="#0F172A" />
    </linearGradient>
    <linearGradient id="shimmer" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="rgba(255,255,255,0)" />
      <stop offset="50%" stop-color="rgba(255,255,255,0.45)" />
      <stop offset="100%" stop-color="rgba(255,255,255,0)" />
    </linearGradient>
  </defs>
  <rect x="4" y="4" width="592" height="212" rx="18" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.5"/>
  <!-- Animated pulse ring around monogram -->
  <circle cx="72" cy="110" r="38" fill="${accent}" opacity="0.16">
    <animate attributeName="r" values="36;45;36" dur="2.6s" repeatCount="indefinite"/>
    <animate attributeName="opacity" values="0.22;0.04;0.22" dur="2.6s" repeatCount="indefinite"/>
  </circle>
  <circle cx="72" cy="110" r="34" fill="url(#bgAccent)"/>
  <text x="72" y="118" text-anchor="middle" fill="#FFFFFF" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="22" font-weight="700">${initials}</text>
  <!-- Accent vertical bar -->
  <rect x="128" y="42" width="3" height="136" rx="2" fill="${accent}"/>
  ${
    config.showSignOff
      ? `<text x="150" y="56" fill="${accent}" font-family="Georgia, serif" font-style="italic" font-size="18">${signOff}</text>`
      : ''
  }
  <text x="150" y="${config.showSignOff ? '88' : '74'}" fill="#0F172A" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="22" font-weight="800">${fullName}</text>
  <text x="150" y="${config.showSignOff ? '111' : '98'}" fill="${accent}" font-family="Inter, sans-serif" font-size="13.5" font-weight="600">${roleLine}</text>
  <text x="150" y="${config.showSignOff ? '138' : '126'}" fill="#64748B" font-family="Inter, sans-serif" font-size="12">${contactLine}</text>
  ${
    config.showCta
      ? `<g transform="translate(150, 154)">
          <rect width="196" height="34" rx="9" fill="${accent}"/>
          <rect x="-80" y="0" width="70" height="34" fill="url(#shimmer)">
            <animate attributeName="x" values="-80;240" dur="2.8s" repeatCount="indefinite"/>
          </rect>
          <text x="98" y="21.5" text-anchor="middle" fill="#FFFFFF" font-family="Inter, sans-serif" font-size="12" font-weight="700">${escapeHtml(config.ctaText.slice(0, 26))}</text>
        </g>`
      : ''
  }
</svg>`;
}

/**
 * Copies rendered HTML as both text/html (for direct rich paste into Gmail/Outlook/Apple Mail)
 * and text/plain fallback.
 */
export async function copyRichSignatureToClipboard(html: string): Promise<boolean> {
  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      const htmlBlob = new Blob([html], { type: 'text/html' });
      const textBlob = new Blob([html], { type: 'text/plain' });
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': htmlBlob,
          'text/plain': textBlob,
        }),
      ]);
      return true;
    }
    await navigator.clipboard.writeText(html);
    return true;
  } catch {
    // Fallback via temporary contentEditable selection
    const container = document.createElement('div');
    container.innerHTML = html;
    container.style.position = 'fixed';
    container.style.pointerEvents = 'none';
    container.style.opacity = '0';
    document.body.appendChild(container);
    const range = document.createRange();
    range.selectNodeContents(container);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    const ok = document.execCommand('copy');
    selection?.removeAllRanges();
    document.body.removeChild(container);
    return ok;
  }
}

export function triggerFileDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
