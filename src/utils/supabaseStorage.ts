import type { SignatureConfig } from '../types/signature';
import {
  generateSignatureAnimatedGif,
  renderIconBadgePng,
} from './signatureGifRenderer';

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
  if (SUPABASE_ANON_KEY.startsWith('eyJ')) {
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
  const { blob: gifBlob, width, height } = await generateSignatureAnimatedGif(config, {
    playOnce: true,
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
    const html = buildHostedTableHtml({
      config,
      gifUrl: fallbackGifDataUrl,
      width,
      height,
      socialIcons: [],
      customLinks: enabledCustomLinks.map((l) => ({
        label: l.label.trim() || l.url.replace(/^https?:\/\//i, '').replace(/\/$/, ''),
        url: normalizeUrl(l.url),
      })),
      customAccent:
        customMode === 'black' ? '#111827' : customMode === 'custom' ? customColor : config.accentColor,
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

  // 2. Render & upload crisp PNG badges for every enabled Social Media link
  const hostedSocials = await Promise.all(
    enabledSocials.map(async (soc) => {
      const pngBlob = await renderIconBadgePng({
        id: soc.id,
        mode: socialMode,
        customColor: socialColor,
        accentColor: config.accentColor,
      });
      const iconUrl = await uploadBlobToSupabase(
        pngBlob,
        `exports/${runId}/social-${soc.id}.png`,
        'image/png'
      );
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
      });
      const iconUrl = await uploadBlobToSupabase(
        pngBlob,
        `exports/${runId}/custom-${idx}.png`,
        'image/png'
      );
      return {
        label: link.label.trim() || link.url.replace(/^https?:\/\//i, '').replace(/\/$/, ''),
        url: normalizeUrl(link.url),
        iconUrl,
      };
    })
  );

  const html = buildHostedTableHtml({
    config,
    gifUrl: hostedGifUrl,
    width,
    height,
    socialIcons: hostedSocials,
    customLinks: hostedCustomLinks,
    customAccent:
      customMode === 'black' ? '#111827' : customMode === 'custom' ? customColor : config.accentColor,
  });

  return {
    html,
    gifBlob,
    gifPreviewUrl,
    hostedGifUrl,
    isHostedOnSupabase: true,
  };
}

function buildHostedTableHtml(params: {
  config: SignatureConfig;
  gifUrl: string;
  width: number;
  height: number;
  socialIcons: { label: string; url: string; iconUrl: string }[];
  customLinks: { label: string; url: string; iconUrl?: string }[];
  customAccent: string;
}): string {
  const { config, gifUrl, width, height, socialIcons, customLinks, customAccent } = params;
  const primaryHref = config.website ? normalizeUrl(config.website) : `mailto:${config.email}`;

  const socialRow =
    socialIcons.length > 0
      ? `<tr>
          <td style="padding:10px 4px 2px 4px;">
            ${socialIcons
              .map(
                (s) =>
                  `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-right:6px;text-decoration:none;"><img src="${s.iconUrl}" width="28" height="28" alt="${escapeHtml(s.label)}" style="display:block;width:28px;height:28px;border:0;border-radius:8px;" /></a>`
              )
              .join('')}
          </td>
        </tr>`
      : '';

  const customLinksRow =
    customLinks.length > 0
      ? `<tr>
          <td style="padding:8px 4px 2px 4px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
            ${customLinks
              .map(
                (l) =>
                  `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-right:8px;margin-bottom:4px;padding:4px 10px;border-radius:999px;border:1px solid ${customAccent};color:${customAccent};font-size:12px;font-weight:600;text-decoration:none;vertical-align:middle;">${
                    l.iconUrl
                      ? `<img src="${l.iconUrl}" width="14" height="14" alt="" style="display:inline-block;width:14px;height:14px;vertical-align:middle;margin-right:5px;border:0;border-radius:3px;" />`
                      : ''
                  }<span style="vertical-align:middle;">${escapeHtml(l.label)}</span></a>`
              )
              .join('')}
          </td>
        </tr>`
      : '';

  return `<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;max-width:${width}px;">
  <tr>
    <td style="padding:0;">
      <a href="${escapeHtml(primaryHref)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:block;">
        <img src="${gifUrl}" width="${width}" height="${height}" alt="${escapeHtml(config.fullName)} — ${escapeHtml(config.jobTitle)}" style="display:block;width:${width}px;max-width:100%;height:auto;border:0;" />
      </a>
    </td>
  </tr>
  ${socialRow}
  ${customLinksRow}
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
