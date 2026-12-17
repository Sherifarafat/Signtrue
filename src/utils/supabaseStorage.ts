import type { SignatureConfig } from '../types/signature';
import {
  generateAnimatedSocialCircleGif,
  generateEditorialEmailPillGif,
  generateEditorialMonoRightGif,
  generateFooterAnimatedGif,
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
  let res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: blob,
  });

  // If authenticated JWT was rejected (e.g. expired token or publishable-key project),
  // retry cleanly with apikey-only against the public signatures bucket.
  if (!res.ok && headers.Authorization && (res.status === 400 || res.status === 401 || res.status === 403)) {
    const fallbackHeaders: Record<string, string> = {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': contentType,
      'x-upsert': 'true',
      'Cache-Control': '3600',
    };
    res = await fetch(endpoint, {
      method: 'POST',
      headers: fallbackHeaders,
      body: blob,
    });
  }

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
  const baseCardStyle = getTemplateCardStyle(config.template);
  const cardStyle =
    config.template === 'swiss-grotesk'
      ? {
          ...baseCardStyle,
          bg: config.cardBgColor || baseCardStyle.bg,
          border: config.cardBgColor ? `${config.cardTextColor || '#1C1C1C'}24` : baseCardStyle.border,
        }
      : baseCardStyle;
  const holdMs = config.animationHoldMs ?? 5000;
  const { blob: gifBlob, width, height } = await generateSignatureAnimatedGif(config, {
    playOnce: false,
    holdMs,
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
      enabledSocials.map(async (soc, idx) => {
        if (config.template === 'editorial-mono') {
          const gifBlobSoc = await generateAnimatedSocialCircleGif({
            id: soc.id,
            mode: socialMode,
            customColor: socialColor,
            accentColor: config.accentColor,
            index: idx,
            config,
            holdMs,
          });
          return {
            label: soc.label,
            url: normalizeUrl(soc.url),
            iconUrl: await blobToDataUrl(gifBlobSoc),
          };
        }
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
    const localEditorialRightGif =
      config.template === 'editorial-mono'
        ? await generateEditorialMonoRightGif(config, { holdMs }).then(async (res) => ({
            url: await blobToDataUrl(res.blob),
            width: res.width,
            height: res.height,
          }))
        : undefined;
    const localEditorialEmailPillGif =
      config.template === 'editorial-mono' && config.email?.trim()
        ? await generateEditorialEmailPillGif(config, { holdMs }).then(async (res) => ({
            url: await blobToDataUrl(res.blob),
            width: res.width,
            height: res.height,
          }))
        : undefined;
    const localMintIcons =
      config.template === 'fintech-pill'
        ? {
            mail: config.email ? await blobToDataUrl(await renderMintContactIconPng('mail')) : undefined,
            phone: config.phone ? await blobToDataUrl(await renderMintContactIconPng('phone')) : undefined,
            globe: config.website ? await blobToDataUrl(await renderMintContactIconPng('globe')) : undefined,
          }
        : undefined;
    const footerTargetW = config.template === 'editorial-mono' ? 560 : width;
    const hasAnimatedFooter = Boolean(
      config.showFooter &&
        (config.footerText || '').trim().length > 0 &&
        (config.footerAnimation || 'shimmer') !== 'none'
    );
    const localFooterGif = hasAnimatedFooter
      ? await generateFooterAnimatedGif(config, footerTargetW).then(async (res) => ({
          url: await blobToDataUrl(res.blob),
          width: res.width,
          height: res.height,
        }))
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
      editorialRightGif: localEditorialRightGif,
      editorialEmailPillGif: localEditorialEmailPillGif,
      mintContactIcons: localMintIcons,
      footerGif: localFooterGif,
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

  // 2. Render & upload social badges (synchronized 50fps GIF circles for editorial-mono, crisp PNGs for others)
  const hostedSocials = await Promise.all(
    enabledSocials.map(async (soc, idx) => {
      if (config.template === 'editorial-mono') {
        const gifBlobSoc = await generateAnimatedSocialCircleGif({
          id: soc.id,
          mode: socialMode,
          customColor: socialColor,
          accentColor: config.accentColor,
          index: idx,
          config,
          holdMs,
        });
        const iconUrl = await uploadBlobToSupabase(
          gifBlobSoc,
          `exports/${runId}/social-${soc.id}.gif`,
          'image/gif'
        ).catch(() => '');
        return {
          label: soc.label,
          url: normalizeUrl(soc.url),
          iconUrl,
        };
      }
      const isSovereignDefault =
        config.template === 'sovereign-ministry' && socialMode === 'brand';
      const isEditorialStudioDefault =
        config.template === 'editorial-studio' && socialMode === 'brand';
      const isSwissDefault =
        config.template === 'swiss-grotesk' && socialMode === 'brand';
      const pngBlob = await renderIconBadgePng({
        id: soc.id,
        mode:
          isSovereignDefault || isEditorialStudioDefault || isSwissDefault
            ? 'custom'
            : socialMode,
        customColor: isSovereignDefault
          ? '#0B2E29'
          : isEditorialStudioDefault
          ? '#111317'
          : isSwissDefault
          ? config.cardTextColor || '#1C1C1C'
          : socialColor,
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

  // 4. For Monochrome Editorial, upload synchronized 50fps Animated Right-Column GIF + Animated Email Pill GIF
  let hostedHandwrittenUrl: string | undefined;
  let hostedEditorialRightGif: { url: string; width: number; height: number } | undefined;
  let hostedEditorialEmailPillGif: { url: string; width: number; height: number } | undefined;
  if (config.template === 'editorial-mono') {
    const first = (config.fullName || 'Signature').trim().split(/\s+/)[0] || 'Signature';
    const [signBlob, rightRendered, emailPillRendered] = await Promise.all([
      renderHandwrittenSignaturePng(first),
      generateEditorialMonoRightGif(config, { holdMs }),
      config.email?.trim()
        ? generateEditorialEmailPillGif(config, { holdMs })
        : Promise.resolve(undefined),
    ]);
    const [signUrl, rightUrl, emailPillUrl] = await Promise.all([
      uploadBlobToSupabase(signBlob, `exports/${runId}/handwritten-sign.png`, 'image/png').catch(
        () => undefined
      ),
      uploadBlobToSupabase(
        rightRendered.blob,
        `exports/${runId}/editorial-right.gif`,
        'image/gif'
      ).catch(() => undefined),
      emailPillRendered
        ? uploadBlobToSupabase(
            emailPillRendered.blob,
            `exports/${runId}/editorial-email-pill.gif`,
            'image/gif'
          ).catch(() => undefined)
        : Promise.resolve(undefined),
    ]);
    hostedHandwrittenUrl = signUrl;
    if (rightUrl) {
      hostedEditorialRightGif = {
        url: rightUrl,
        width: rightRendered.width,
        height: rightRendered.height,
      };
    }
    if (emailPillUrl && emailPillRendered) {
      hostedEditorialEmailPillGif = {
        url: emailPillUrl,
        width: emailPillRendered.width,
        height: emailPillRendered.height,
      };
    }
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

  // 6. Generate & upload animated Footer GIF when Footer is enabled with an animation
  let hostedFooterGif: { url: string; width: number; height: number } | undefined;
  if (
    config.showFooter &&
    (config.footerText || '').trim().length > 0 &&
    (config.footerAnimation || 'shimmer') !== 'none'
  ) {
    const footerTargetW = config.template === 'editorial-mono' ? 560 : width;
    const footerRendered = await generateFooterAnimatedGif(config, footerTargetW);
    const uploadedFooterUrl = await uploadBlobToSupabase(
      footerRendered.blob,
      `exports/${runId}/footer.gif`,
      'image/gif'
    ).catch(() => undefined);
    if (uploadedFooterUrl) {
      hostedFooterGif = {
        url: uploadedFooterUrl,
        width: footerRendered.width,
        height: footerRendered.height,
      };
    }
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
    editorialRightGif: hostedEditorialRightGif,
    editorialEmailPillGif: hostedEditorialEmailPillGif,
    mintContactIcons: hostedMintIcons,
    footerGif: hostedFooterGif,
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
  editorialRightGif?: { url: string; width: number; height: number };
  editorialEmailPillGif?: { url: string; width: number; height: number };
  mintContactIcons?: { mail?: string; phone?: string; globe?: string };
  footerGif?: { url: string; width: number; height: number };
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
    editorialRightGif,
    editorialEmailPillGif,
    mintContactIcons,
    footerGif,
  } = params;
  const primaryHref = config.website ? normalizeUrl(config.website) : `mailto:${config.email}`;
  const baseCardStyle = getTemplateCardStyle(config.template);
  const cardStyle =
    config.template === 'swiss-grotesk'
      ? {
          ...baseCardStyle,
          bg: config.cardBgColor || baseCardStyle.bg,
          border: config.cardBgColor ? `${config.cardTextColor || '#1C1C1C'}24` : baseCardStyle.border,
        }
      : baseCardStyle;

  const customFooterRow = (() => {
    const fText = (config.footerText || '').trim();
    if (!config.showFooter || !fText) return '';
    const fBg = config.footerBgColor || '#0F172A';
    const fColor = config.footerTextColor || '#FFFFFF';
    const fHref = (config.footerUrl || '').trim();
    const isLightBg = fBg.toLowerCase() === '#ffffff' || fBg.toLowerCase() === '#fff';

    if (footerGif?.url) {
      const imgTag = `<img src="${footerGif.url}" width="${footerGif.width}" height="${footerGif.height}" alt="${escapeHtml(fText)}" style="display:block;width:100%;max-width:${footerGif.width}px;height:auto;border:0;border-radius:10px;" />`;
      return `<tr>
        <td style="padding:10px 0 0 0;line-height:0;">
          ${
            fHref
              ? `<a href="${escapeHtml(normalizeUrl(fHref))}" target="_blank" rel="noopener noreferrer" style="display:block;text-decoration:none;">${imgTag}</a>`
              : imgTag
          }
        </td>
      </tr>`;
    }

    const barInner = `<div style="padding:10px 14px;border-radius:10px;background:${escapeHtml(fBg)};color:${escapeHtml(fColor)};border:${isLightBg ? '1px solid #E2E8F0' : '1px solid rgba(15,23,42,0.08)'};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:12px;font-weight:600;line-height:1.4;text-align:center;">${escapeHtml(fText)}</div>`;
    return `<tr>
      <td style="padding:10px 0 0 0;">
        ${
          fHref
            ? `<a href="${escapeHtml(normalizeUrl(fHref))}" target="_blank" rel="noopener noreferrer" style="display:block;text-decoration:none;">${barInner}</a>`
            : barInner
        }
      </td>
    </tr>`;
  })();

  const tryNowHref =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}#signup`
      : 'https://customesignature.com/#signup';

  const poweredByRow =
    config.showPoweredBy !== false
      ? `<tr>
          <td style="padding:10px 0 0 0;">
            <table cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#F8FAFC" style="border-collapse:separate;border-spacing:0;width:100%;background:#F8FAFC;border:1px solid #E5E7EB;border-radius:10px;">
              <tr>
                <td valign="middle" style="padding:7px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:11px;color:#64748B;">
                  <span style="display:inline-block;width:16px;height:16px;line-height:16px;text-align:center;border-radius:9999px;background:#0000FF;color:#FFFFFF;font-size:10px;font-weight:700;vertical-align:middle;margin-right:6px;">✦</span><span style="vertical-align:middle;">Powered by <strong style="color:#0F172A;font-weight:800;">CustomEsign</strong></span>
                </td>
                <td valign="middle" align="right" style="padding:6px 10px;">
                  <a href="${escapeHtml(tryNowHref)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:5px 11px;border-radius:9999px;background:#0000FF;color:#FFFFFF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:10.5px;font-weight:700;text-decoration:none;white-space:nowrap;">Try Now &rarr;</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>`
      : '';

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
      ? editorialEmailPillGif?.url
        ? `<a href="mailto:${escapeHtml(config.email)}" style="display:inline-block;vertical-align:middle;text-decoration:none;line-height:0;"><img src="${editorialEmailPillGif.url}" width="${editorialEmailPillGif.width}" height="${editorialEmailPillGif.height}" alt="${escapeHtml(config.email)}" style="display:block;width:${editorialEmailPillGif.width}px;height:${editorialEmailPillGif.height}px;border:0;border-radius:9999px;" /></a>`
        : `<a href="mailto:${escapeHtml(config.email)}" style="display:inline-block;vertical-align:middle;padding:3px 10px;border-radius:9999px;border:1px solid #9CA3AF;color:#374151;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:10px;font-weight:500;text-decoration:none;line-height:14px;">&#9993;&nbsp;${escapeHtml(config.email)}</a>`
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
            ${monoCustomLinksHtml}
            ${
              editorialRightGif?.url
                ? `<div style="margin-top:8px;line-height:0;">
                    <a href="${escapeHtml(config.phone?.trim() ? `tel:${config.phone.replace(/\s+/g, '')}` : primaryHref)}" target="_blank" rel="noopener noreferrer" style="display:block;text-decoration:none;">
                      <img src="${editorialRightGif.url}" width="${editorialRightGif.width}" height="${editorialRightGif.height}" alt="${escapeHtml(config.jobTitle || config.fullName)}" style="display:block;width:${editorialRightGif.width}px;max-width:100%;height:auto;border:0;" />
                    </a>
                  </div>`
                : `${
                    monoInfoHtml
                      ? `<div style="margin-top:9px;font-size:10px;line-height:1.5;color:#6B7280;">${monoInfoHtml}</div>`
                      : ''
                  }
                  <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:12px;border-collapse:collapse;">
                    <tr>
                      <td valign="bottom" align="left">
                        <table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;"><tr>${barcodeCells}</tr></table>
                      </td>
                      <td valign="bottom" align="right">
                        ${handwrittenHtml}
                      </td>
                    </tr>
                  </table>`
            }
          </td>
        </tr>
      </table>
    </td>
  </tr>
  ${bannerRowMono}
  ${customFooterRow}
  ${disclaimerRowMono}
  ${poweredByRow}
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
    config.template !== 'fintech-pill' &&
    config.template !== 'sovereign-ministry' &&
    config.template !== 'editorial-studio' &&
    config.template !== 'swiss-grotesk';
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
  const insideFooterRow =
    config.template === 'sovereign-ministry'
      ? hasInsideFooter
        ? `<tr>
            <td style="padding:0;background:${cardStyle.bg};">
              <table cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;width:100%;">
                <tr>
                  <td width="140" bgcolor="#041311" style="width:140px;background:#041311;border-right:1.5px solid #C8A24E;font-size:0;line-height:0;">&nbsp;</td>
                  <td style="padding:2px 18px 14px 16px;background:${cardStyle.bg};">
                    ${socialBlock}
                    ${customLinksBlock}
                  </td>
                </tr>
              </table>
            </td>
          </tr>`
        : ''
      : hasInsideFooter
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

  const showcaseBottomStrip = '';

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
  ${customFooterRow}
  ${disclaimerRow}
  ${poweredByRow}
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
