import type { SignatureConfig } from '../types/signature';
import {
  generateSignatureAnimatedGif,
  getTemplateCardStyle,
  renderHandwrittenSignaturePng,
  renderIconBadgePng,
  renderMintContactIconPng,
} from './signatureGifRenderer';
import { getSupabaseClient } from './supabaseAuth';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '') || '';
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '';
const STORAGE_BUCKET = 'signatures';

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function getSupabaseProjectUrl(): string {
  return SUPABASE_URL || 'https://pupfoaoorcjjahjyzjml.supabase.co';
}

async function uploadBlobToSupabase(
  blob: Blob,
  objectPath: string,
  contentType: string
): Promise<string> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error('Supabase Publishable/Anon Key is not configured in .env.local');
  }

  const headers: Record<string, string> = {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': contentType,
    'x-upsert': 'true',
    'Cache-Control': '3600',
  };

  // Prefer active authenticated JWT if signed in, fallback to anon JWT
  let bearerToken: string | undefined;
  try {
    const client = getSupabaseClient();
    if (client) {
      const { data } = await client.auth.getSession();
      bearerToken = data.session?.access_token;
    }
  } catch {
    // ignore session read errors
  }

  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  } else if (SUPABASE_ANON_KEY.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${SUPABASE_ANON_KEY}`;
  }

  const endpoint = `${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}/${objectPath}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: blob,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Supabase upload failed (${res.status}): ${errText}`);
  }

  return `${SUPABASE_URL}/storage/v1/object/public/${STORAGE_BUCKET}/${objectPath}`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '#';
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export interface HostedEmailSignatureResult {
  html: string;
  gifBlob: Blob;
  gifPreviewUrl: string;
  hostedGifUrl?: string;
  isHostedOnSupabase: boolean;
}

/**
 * Generates the real Animated GIF + PNG social/custom icons, uploads them to Supabase Storage
 * (when VITE_SUPABASE_ANON_KEY is set), and builds 100% Gmail/Outlook/Apple-Mail-safe HTML.
 */
export async function buildEmailReadyAnimatedSignature(
  config: SignatureConfig
): Promise<HostedEmailSignatureResult> {
  const cardStyle = getTemplateCardStyle(config.template);
  const { blob: gifBlob, width, height } = await generateSignatureAnimatedGif(config, {
    playOnce: false,
    holdMs: 5000,
    borderlessCard: true,
  });

  const gifPreviewUrl = URL.createObjectURL(gifBlob);
  const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const enabledSocials = config.socialLinks.filter((s) => s.enabled);
  const enabledCustomLinks = (config.customLinks ?? []).filter(
    (l) => l.enabled && (l.label.trim().length > 0 || l.url.trim().length > 0)
  );

  const socialMode = config.socialIconStyle ?? 'brand';
  const socialColor = config.socialIconColor ?? config.accentColor;
  const customMode = config.customLinkIconStyle ?? 'brand';
  const customColor = config.customLinkIconColor ?? config.accentColor;

  if (!isSupabaseStorageConfigured()) {
    // Fallback local preview HTML (for downloading standalone .html or previewing before Supabase key is added)
    const fallbackGifDataUrl = await blobToDataUrl(gifBlob);
    const localSocials = await Promise.all(
      enabledSocials.map(async (soc) => {
        const pngBlob = await renderIconBadgePng({
          id: soc.id,
          mode: socialMode,
          customColor: socialColor,
          accentColor: config.accentColor,
          variant: cardStyle.iconVariant,
        });
        return {
          label: soc.label,
          url: normalizeUrl(soc.url),
          iconUrl: await blobToDataUrl(pngBlob),
        };
      })
    );
    const localCustomLinks = await Promise.all(
      enabledCustomLinks.map(async (link) => {
        const pngBlob = await renderIconBadgePng({
          id: 'custom-link',
          mode: customMode,
          customColor: customColor,
          accentColor: config.accentColor,
          uploadedIconUrl: link.iconUrl,
          variant: 'pill-icon',
        });
        return {
          label: link.label.trim() || link.url.replace(/^https?:\/\//i, '').replace(/\/$/, ''),
          url: normalizeUrl(link.url),
          iconUrl: await blobToDataUrl(pngBlob),
        };
      })
    );
    const localHandwrittenUrl =
      config.template === 'editorial-mono'
        ? await blobToDataUrl(
            await renderHandwrittenSignaturePng(
              (config.fullName || 'Signature').trim().split(/\s+/)[0] || 'Signature'
            )
          )
        : undefined;
    const localMintIcons =
      config.template === 'fintech-pill'
        ? {
            mail: config.email ? await blobToDataUrl(await renderMintContactIconPng('mail')) : undefined,
            phone: config.phone ? await blobToDataUrl(await renderMintContactIconPng('phone')) : undefined,
            globe: config.website ? await blobToDataUrl(await renderMintContactIconPng('globe')) : undefined,
          }
        : undefined;
    const html = buildHostedTableHtml({
      config,
      gifUrl: fallbackGifDataUrl,
      width,
      height,
      socialIcons: localSocials,
      customLinks: localCustomLinks,
      customAccent:
        customMode === 'black' ? '#111827' : customMode === 'custom' ? customColor : config.accentColor,
      customMode,
      handwrittenSignUrl: localHandwrittenUrl,
      mintContactIcons: localMintIcons,
    });
    return {
      html,
      gifBlob,
      gifPreviewUrl,
      isHostedOnSupabase: false,
    };
  }

  // 1. Upload the real Animated GIF to Supabase public Storage
  const hostedGifUrl = await uploadBlobToSupabase(
    gifBlob,
    `exports/${runId}/signature.gif`,
    'image/gif'
  );

  // 2. Render & upload crisp PNG badges matching the template's exact icon design
  const hostedSocials = await Promise.all(
    enabledSocials.map(async (soc) => {
      const pngBlob = await renderIconBadgePng({
        id: soc.id,
        mode: socialMode,
        customColor: socialColor,
        accentColor: config.accentColor,
        variant: cardStyle.iconVariant,
      });
      const iconUrl = await uploadBlobToSupabase(
        pngBlob,
        `exports/${runId}/social-${soc.id}.png`,
        'image/png'
      ).catch(() => '');
      return {
        label: soc.label,
        url: normalizeUrl(soc.url),
        iconUrl,
      };
    })
  );

  // 3. Render & upload crisp PNG icons for every enabled Custom Link (uploaded icon or default Link icon)
  const hostedCustomLinks = await Promise.all(
    enabledCustomLinks.map(async (link, idx) => {
      const pngBlob = await renderIconBadgePng({
        id: 'custom-link',
        mode: customMode,
        customColor: customColor,
        accentColor: config.accentColor,
        uploadedIconUrl: link.iconUrl,
        variant: 'pill-icon',
      });
      const iconUrl = await uploadBlobToSupabase(
        pngBlob,
        `exports/${runId}/custom-${idx}.png`,
        'image/png'
      ).catch(() => undefined);
      return {
        label: link.label.trim() || link.url.replace(/^https?:\/\//i, '').replace(/\/$/, ''),
        url: normalizeUrl(link.url),
        iconUrl,
      };
    })
  );

  // 4. For Monochrome Editorial, upload crisp transparent PNG of the handwritten first-name signature
  let hostedHandwrittenUrl: string | undefined;
  if (config.template === 'editorial-mono') {
    const first = (config.fullName || 'Signature').trim().split(/\s+/)[0] || 'Signature';
    const signBlob = await renderHandwrittenSignaturePng(first);
    hostedHandwrittenUrl = await uploadBlobToSupabase(
      signBlob,
      `exports/${runId}/handwritten-sign.png`,
      'image/png'
    ).catch(() => undefined);
  }

  // 5. For Fintech Pill, upload crisp mint-green circular contact icons (mail / phone / globe)
  let hostedMintIcons: { mail?: string; phone?: string; globe?: string } | undefined;
  if (config.template === 'fintech-pill') {
    const [mailUrl, phoneUrl, globeUrl] = await Promise.all([
      config.email
        ? renderMintContactIconPng('mail').then((b) =>
            uploadBlobToSupabase(b, `exports/${runId}/mint-mail.png`, 'image/png').catch(() => undefined)
          )
        : Promise.resolve(undefined),
      config.phone
        ? renderMintContactIconPng('phone').then((b) =>
            uploadBlobToSupabase(b, `exports/${runId}/mint-phone.png`, 'image/png').catch(() => undefined)
          )
        : Promise.resolve(undefined),
      config.website
        ? renderMintContactIconPng('globe').then((b) =>
            uploadBlobToSupabase(b, `exports/${runId}/mint-globe.png`, 'image/png').catch(() => undefined)
          )
        : Promise.resolve(undefined),
    ]);
    hostedMintIcons = { mail: mailUrl, phone: phoneUrl, globe: globeUrl };
  }

  const html = buildHostedTableHtml({
    config,
    gifUrl: hostedGifUrl,
    width,
    height,
    socialIcons: hostedSocials,
    customLinks: hostedCustomLinks,
    customAccent:
      customMode === 'black' ? '#111827' : customMode === 'custom' ? customColor : config.accentColor,
    customMode,
    handwrittenSignUrl: hostedHandwrittenUrl,
    mintContactIcons: hostedMintIcons,
  });

  return {
    html,
    gifBlob,
    gifPreviewUrl,
    hostedGifUrl,
    isHostedOnSupabase: true,
  };
}

function hexTintBg(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#F1F2F6';
  const r = Math.round(parseInt(clean.slice(0, 2), 16) * 0.1 + 255 * 0.9);
  const g = Math.round(parseInt(clean.slice(2, 4), 16) * 0.1 + 255 * 0.9);
  const b = Math.round(parseInt(clean.slice(4, 6), 16) * 0.1 + 255 * 0.9);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function hexTintBorder(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#CBD5E1';
  const r = Math.round(parseInt(clean.slice(0, 2), 16) * 0.25 + 255 * 0.75);
  const g = Math.round(parseInt(clean.slice(2, 4), 16) * 0.25 + 255 * 0.75);
  const b = Math.round(parseInt(clean.slice(4, 6), 16) * 0.25 + 255 * 0.75);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function buildHostedTableHtml(params: {
  config: SignatureConfig;
  gifUrl: string;
  width: number;
  height: number;
  socialIcons: { label: string; url: string; iconUrl: string }[];
  customLinks: { label: string; url: string; iconUrl?: string }[];
  customAccent: string;
  customMode: string;
  handwrittenSignUrl?: string;
  mintContactIcons?: { mail?: string; phone?: string; globe?: string };
}): string {
  const {
    config,
    gifUrl,
    width,
    height,
    socialIcons,
    customLinks,
    customAccent,
    customMode,
    handwrittenSignUrl,
    mintContactIcons,
  } = params;
  const primaryHref = config.website ? normalizeUrl(config.website) : `mailto:${config.email}`;
  const cardStyle = getTemplateCardStyle(config.template);

  // Dedicated pixel-exact 3-column HTML + Animated GIF card for Monochrome Editorial
  if (config.template === 'editorial-mono') {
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
    const firstName = (config.fullName || 'Signature').trim().split(/\s+/)[0] || 'Signature';
    const barcodePattern = [2, 1, 1, 2, 1, 3, 1, 1, 2, 1, 1, 3, 1, 2, 1, 1, 2, 1, 2];
    const barcodeCells = barcodePattern
      .map((w, idx) =>
        idx % 2 === 0
          ? `<td width="${w}" height="14" bgcolor="#111827" style="width:${w}px;height:14px;background:#111827;font-size:0;line-height:0;">&nbsp;</td><td width="1" height="14" style="width:1px;height:14px;font-size:0;line-height:0;">&nbsp;</td>`
          : `<td width="${w + 1}" height="14" style="width:${w + 1}px;height:14px;font-size:0;line-height:0;">&nbsp;</td>`
      )
      .join('');

    const socialCirclesHtml = socialIcons
      .map((s) =>
        s.iconUrl
          ? `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-right:5px;vertical-align:middle;text-decoration:none;"><img src="${s.iconUrl}" width="22" height="22" alt="${escapeHtml(s.label)}" style="display:block;width:22px;height:22px;border:0;border-radius:9999px;" /></a>`
          : ''
      )
      .join('');

    const emailPillHtml = config.email
      ? `<a href="mailto:${escapeHtml(config.email)}" style="display:inline-block;vertical-align:middle;padding:3px 10px;border-radius:9999px;border:1px solid #9CA3AF;color:#374151;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:10px;font-weight:500;text-decoration:none;line-height:14px;">&#9993;&nbsp;${escapeHtml(config.email)}</a>`
      : '';

    const monoCustomLinksHtml =
      customLinks.length > 0
        ? `<div style="margin-top:8px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
            ${customLinks
              .map(
                (l) =>
                  `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-right:5px;margin-bottom:4px;padding:3px 8px;border-radius:9999px;border:1px solid #D1D5DB;color:#111827;font-size:10px;font-weight:600;text-decoration:none;vertical-align:middle;">${
                    l.iconUrl
                      ? `<img src="${l.iconUrl}" width="11" height="11" alt="" style="display:inline-block;width:11px;height:11px;vertical-align:middle;margin-right:4px;border:0;" />`
                      : ''
                  }<span style="vertical-align:middle;">${escapeHtml(l.label)}</span></a>`
              )
              .join('')}
          </div>`
        : '';

    const handwrittenHtml = handwrittenSignUrl
      ? `<img src="${handwrittenSignUrl}" width="78" height="26" alt="${escapeHtml(firstName)}" style="display:block;width:78px;height:26px;border:0;" />`
      : `<span style="font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:18px;font-weight:700;color:#111827;">${escapeHtml(firstName)}</span>`;

    const bannerRowMono =
      config.showBanner && config.bannerText.trim()
        ? `<tr>
            <td style="padding:10px 0 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
              <a href="${escapeHtml(normalizeUrl(config.bannerUrl))}" target="_blank" rel="noopener noreferrer" style="display:block;padding:10px 14px;border-radius:10px;background:#111827;color:#FFFFFF;text-decoration:none;">
                <div style="font-size:12px;font-weight:700;line-height:1.3;">${escapeHtml(config.bannerText.trim())}</div>
                ${
                  config.bannerSubtext.trim()
                    ? `<div style="margin-top:2px;font-size:10.5px;color:#D1D5DB;">${escapeHtml(config.bannerSubtext.trim())}</div>`
                    : ''
                }
              </a>
            </td>
          </tr>`
        : '';

    const disclaimerRowMono =
      config.showDisclaimer && config.disclaimerText.trim()
        ? `<tr>
            <td style="padding:10px 2px 0 2px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:10px;line-height:1.5;color:#94A3B8;">
              ${escapeHtml(config.disclaimerText.trim())}
            </td>
          </tr>`
        : '';

    return `<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;width:100%;max-width:560px;">
  <tr>
    <td style="padding:0;">
      <table cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#FFFFFF" style="border-collapse:separate;border-spacing:0;width:100%;max-width:560px;background:#FFFFFF;border:1px solid #EAECEF;border-radius:10px;overflow:hidden;">
        <tr>
          <td width="${width}" valign="bottom" style="padding:0;background:#FFFFFF;line-height:0;">
            <a href="${escapeHtml(primaryHref)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:block;">
              <img src="${gifUrl}" width="${width}" height="${height}" alt="${escapeHtml(config.fullName)} — ${escapeHtml(config.jobTitle)}" style="display:block;width:${width}px;max-width:100%;height:auto;border:0;" />
            </a>
          </td>
          <td valign="middle" style="padding:14px 20px 14px 10px;background:#FFFFFF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
            <div style="line-height:24px;">
              ${socialCirclesHtml}${emailPillHtml}
            </div>
            ${
              monoInfoHtml
                ? `<div style="margin-top:9px;font-size:10px;line-height:1.5;color:#6B7280;">${monoInfoHtml}</div>`
                : ''
            }
            ${monoCustomLinksHtml}
            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:12px;border-collapse:collapse;">
              <tr>
                <td valign="bottom" align="left">
                  <table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;"><tr>${barcodeCells}</tr></table>
                </td>
                <td valign="bottom" align="right">
                  ${handwrittenHtml}
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </td>
  </tr>
  ${bannerRowMono}
  ${disclaimerRowMono}
</table>`;
  }

  const padLeft = config.showAvatar
    ? cardStyle.footerPadLeftWithAvatar
    : cardStyle.footerPadLeftNoAvatar;
  const iconRadius =
    cardStyle.iconVariant === 'soft-circle' || cardStyle.iconVariant === 'solid-circle'
      ? '9999px'
      : '8px';

  const pillBg = customMode === 'black' ? '#F1F2F6' : hexTintBg(customAccent);
  const pillBorder = customMode === 'black' ? '#D1D5DB' : hexTintBorder(customAccent);

  const templateShowsCta =
    config.template !== 'minimal-verified' &&
    config.template !== 'showcase' &&
    config.template !== 'fintech-pill';
  const hasCta = Boolean(templateShowsCta && config.showCta && config.ctaText.trim());
  const hasSocials = socialIcons.length > 0;
  const hasCustomLinks = customLinks.length > 0;

  const fintechContactItems =
    config.template === 'fintech-pill'
      ? [
          config.email
            ? `<a href="mailto:${escapeHtml(config.email)}" style="display:inline-block;margin-right:16px;margin-bottom:6px;color:#111827;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:12px;font-weight:500;text-decoration:none;vertical-align:middle;">${
                mintContactIcons?.mail
                  ? `<img src="${mintContactIcons.mail}" width="22" height="22" alt="" style="display:inline-block;width:22px;height:22px;vertical-align:middle;margin-right:7px;border:0;border-radius:9999px;" />`
                  : ''
              }<span style="vertical-align:middle;">${escapeHtml(config.email)}</span></a>`
            : '',
          config.phone
            ? `<a href="tel:${escapeHtml(config.phone.replace(/\s+/g, ''))}" style="display:inline-block;margin-right:16px;margin-bottom:6px;color:#111827;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:12px;font-weight:500;text-decoration:none;vertical-align:middle;">${
                mintContactIcons?.phone
                  ? `<img src="${mintContactIcons.phone}" width="22" height="22" alt="" style="display:inline-block;width:22px;height:22px;vertical-align:middle;margin-right:7px;border:0;border-radius:9999px;" />`
                  : ''
              }<span style="vertical-align:middle;">${escapeHtml(config.phone)}</span></a>`
            : '',
          config.website
            ? `<a href="${escapeHtml(normalizeUrl(config.website))}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-right:16px;margin-bottom:6px;color:#111827;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:12px;font-weight:500;text-decoration:none;vertical-align:middle;">${
                mintContactIcons?.globe
                  ? `<img src="${mintContactIcons.globe}" width="22" height="22" alt="" style="display:inline-block;width:22px;height:22px;vertical-align:middle;margin-right:7px;border:0;border-radius:9999px;" />`
                  : ''
              }<span style="vertical-align:middle;">${escapeHtml(config.website)}</span></a>`
            : '',
        ].filter(Boolean)
      : [];

  const fintechContactBlock =
    fintechContactItems.length > 0
      ? `<div style="margin:0 0 ${hasSocials || hasCustomLinks ? '8px' : '0'} 0;line-height:24px;">${fintechContactItems.join('')}</div>`
      : '';

  const hasInsideFooter =
    fintechContactItems.length > 0 || hasSocials || hasCustomLinks || hasCta;

  const socialBlock = hasSocials
    ? `<div style="margin:0;padding:0;line-height:0;">
        ${socialIcons
          .map((s) =>
            s.iconUrl
              ? `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-right:6px;text-decoration:none;vertical-align:middle;"><img src="${s.iconUrl}" width="28" height="28" alt="${escapeHtml(s.label)}" style="display:block;width:28px;height:28px;border:0;border-radius:${iconRadius};" /></a>`
              : `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-right:6px;padding:4px 9px;border-radius:${iconRadius};background:${customAccent};color:#ffffff;font-size:11px;font-weight:700;text-decoration:none;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">${escapeHtml(s.label)}</a>`
          )
          .join('')}
      </div>`
    : '';

  const customLinksBlock = hasCustomLinks
    ? `<div style="margin-top:${hasSocials ? '8px' : '0'};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
        ${customLinks
          .map(
            (l) =>
              `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-right:6px;margin-bottom:4px;padding:4px 10px;border-radius:9999px;background:${pillBg};border:1px solid ${pillBorder};color:${customAccent};font-size:11px;font-weight:600;text-decoration:none;vertical-align:middle;">${
                l.iconUrl
                  ? `<img src="${l.iconUrl}" width="13" height="13" alt="" style="display:inline-block;width:13px;height:13px;vertical-align:middle;margin-right:5px;border:0;border-radius:3px;" />`
                  : ''
              }<span style="vertical-align:middle;">${escapeHtml(l.label)}</span></a>`
          )
          .join('')}
      </div>`
    : '';

  const ctaBlock = hasCta
    ? `<div style="margin-top:${hasSocials || hasCustomLinks ? '10px' : '0'};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
        <a href="${escapeHtml(normalizeUrl(config.ctaUrl))}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:8px 14px;border-radius:8px;background:${config.accentColor};color:#FFFFFF;font-size:12px;font-weight:700;text-decoration:none;">${escapeHtml(config.ctaText.trim())}</a>
      </div>`
    : '';

  // Footer row INSIDE the exact same card rectangle, aligned under the text column
  const insideFooterRow = hasInsideFooter
    ? `<tr>
        <td style="padding:2px 18px 15px ${padLeft}px;background:${cardStyle.bg};">
          ${fintechContactBlock}
          ${socialBlock}
          ${customLinksBlock}
          ${ctaBlock}
        </td>
      </tr>`
    : `<tr>
        <td style="height:10px;font-size:0;line-height:0;background:${cardStyle.bg};">&nbsp;</td>
      </tr>`;

  const showcaseBottomStrip =
    config.template === 'showcase'
      ? `<tr>
          <td align="center" style="padding:9px 12px;background:#F7F8FA;border-top:1px solid #E5E7EB;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:11px;font-weight:600;color:#6B7280;">
            Sent with Custom Esignature ✓
          </td>
        </tr>`
      : '';

  const bannerRow =
    config.showBanner && config.bannerText.trim()
      ? `<tr>
          <td style="padding:10px 0 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
            <a href="${escapeHtml(normalizeUrl(config.bannerUrl))}" target="_blank" rel="noopener noreferrer" style="display:block;padding:10px 14px;border-radius:10px;background:${config.accentColor};color:#FFFFFF;text-decoration:none;">
              <div style="font-size:12.5px;font-weight:700;line-height:1.3;">${escapeHtml(config.bannerText.trim())}</div>
              ${
                config.bannerSubtext.trim()
                  ? `<div style="margin-top:2px;font-size:11px;color:#E2E8F0;">${escapeHtml(config.bannerSubtext.trim())}</div>`
                  : ''
              }
            </a>
          </td>
        </tr>`
      : '';

  const disclaimerRow =
    config.showDisclaimer && config.disclaimerText.trim()
      ? `<tr>
          <td style="padding:10px 2px 0 2px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:10px;line-height:1.5;color:#94A3B8;">
            ${escapeHtml(config.disclaimerText.trim())}
          </td>
        </tr>`
      : '';

  return `<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;width:100%;max-width:${width}px;">
  <tr>
    <td style="padding:0;">
      <table cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${cardStyle.bg}" style="border-collapse:separate;border-spacing:0;width:100%;max-width:${width}px;background:${cardStyle.bg};border:1px solid ${cardStyle.border};border-radius:${cardStyle.radius}px;overflow:hidden;">
        <tr>
          <td style="padding:0;background:${cardStyle.bg};line-height:0;">
            <a href="${escapeHtml(primaryHref)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:block;">
              <img src="${gifUrl}" width="${width}" height="${height}" alt="${escapeHtml(config.fullName)} — ${escapeHtml(config.jobTitle)}" style="display:block;width:100%;max-width:${width}px;height:auto;border:0;" />
            </a>
          </td>
        </tr>
        ${insideFooterRow}
        ${showcaseBottomStrip}
      </table>
    </td>
  </tr>
  ${bannerRow}
  ${disclaimerRow}
</table>`;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
