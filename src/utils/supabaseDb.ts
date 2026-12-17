import type { SignatureConfig } from '../types/signature';

const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '') || '';
const SUPABASE_ANON_KEY =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '';
const STORAGE_BUCKET = 'signatures';
const TABLE_NAME = 'user_signatures';

export function isSupabaseDbConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

function buildAuthHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_ANON_KEY,
    ...extra,
  };
  if (SUPABASE_ANON_KEY.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${SUPABASE_ANON_KEY}`;
  }
  return headers;
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string; mime: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  const mime = match[1];
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const ext =
    mime.includes('png')
      ? 'png'
      : mime.includes('svg')
      ? 'svg'
      : mime.includes('webp')
      ? 'webp'
      : mime.includes('gif')
      ? 'gif'
      : 'jpg';
  return { blob: new Blob([bytes], { type: mime }), ext, mime };
}

async function uploadDataUrlIfNeeded(
  url: string | undefined,
  folder: string
): Promise<string> {
  if (!url) return '';
  if (!url.startsWith('data:image/') || !url.includes(';base64,')) {
    return url;
  }
  const parsed = dataUrlToBlob(url);
  if (!parsed) return url;

  const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${parsed.ext}`;
  const endpoint = `${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}/${fileName}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: buildAuthHeaders({
      'Content-Type': parsed.mime,
      'x-upsert': 'true',
      'Cache-Control': '3600',
    }),
    body: parsed.blob,
  });

  if (!res.ok) {
    // Keep original URL if upload fails so saving still succeeds
    return url;
  }

  return `${SUPABASE_URL}/storage/v1/object/public/${STORAGE_BUCKET}/${fileName}`;
}

export interface SaveDbResult {
  savedConfig: SignatureConfig;
  updatedAt: string;
}

/**
 * Uploads any local base64 assets (avatar, company logo, custom link icons) to Supabase Storage,
 * then upserts ALL Info & Data + Layout fields into `public.user_signatures` in Supabase Postgres.
 */
export async function saveSignatureToDatabase(
  config: SignatureConfig,
  userEmail: string
): Promise<SaveDbResult> {
  if (!isSupabaseDbConfigured()) {
    throw new Error('Supabase is not configured in .env.local');
  }

  const ownerEmail = (userEmail || config.email || 'guest@customesignature.app')
    .trim()
    .toLowerCase();

  // 1. Auto-upload any base64 avatar, company logo, and custom link icons to Supabase Storage
  const [hostedAvatar, hostedLogo, hostedCustomLinks] = await Promise.all([
    uploadDataUrlIfNeeded(config.avatarUrl, 'assets/avatars'),
    uploadDataUrlIfNeeded(config.logoUrl, 'assets/logos'),
    Promise.all(
      (config.customLinks ?? []).map(async (link) => ({
        ...link,
        iconUrl: link.iconUrl
          ? await uploadDataUrlIfNeeded(link.iconUrl, 'assets/icons')
          : undefined,
      }))
    ),
  ]);

  const scopedId =
    !config.id || config.id === 'sig-elena-default'
      ? `sig-${ownerEmail.replace(/[^a-z0-9]+/g, '-')}`
      : config.id;

  const normalizedConfig: SignatureConfig = {
    ...config,
    id: scopedId,
    website: '',
    department: '',
    location: '',
    avatarUrl: hostedAvatar,
    logoUrl: hostedLogo,
    customLinks: hostedCustomLinks,
    status: 'active',
    updatedAt: new Date().toISOString(),
  };

  const payload = {
    id: normalizedConfig.id,
    user_email: ownerEmail,
    template: normalizedConfig.template,
    full_name: normalizedConfig.fullName,
    job_title: normalizedConfig.jobTitle,
    company: normalizedConfig.company,
    department: normalizedConfig.department,
    email: normalizedConfig.email,
    phone: normalizedConfig.phone,
    website: normalizedConfig.website,
    location: normalizedConfig.location,
    show_verified_badge: Boolean(normalizedConfig.showVerifiedBadge),
    show_avatar: Boolean(normalizedConfig.showAvatar),
    avatar_url: normalizedConfig.avatarUrl,
    avatar_shape: normalizedConfig.avatarShape,
    show_logo: Boolean(normalizedConfig.showLogo),
    logo_text: normalizedConfig.logoText,
    logo_url: normalizedConfig.logoUrl,
    social_links: normalizedConfig.socialLinks,
    social_icon_style: normalizedConfig.socialIconStyle ?? 'brand',
    social_icon_color: normalizedConfig.socialIconColor ?? normalizedConfig.accentColor,
    custom_links: normalizedConfig.customLinks,
    custom_link_icon_style: normalizedConfig.customLinkIconStyle ?? 'brand',
    custom_link_icon_color:
      normalizedConfig.customLinkIconColor ?? normalizedConfig.accentColor,
    accent_color: normalizedConfig.accentColor,
    config_json: normalizedConfig,
    updated_at: new Date().toISOString(),
  };

  const endpoint = `${SUPABASE_URL}/rest/v1/${TABLE_NAME}?on_conflict=id`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: buildAuthHeaders({
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=representation',
    }),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => res.statusText);
    if (res.status === 404 || errBody.includes('PGRST205') || errBody.includes('does not exist')) {
      throw new Error(
        'Table "user_signatures" does not exist yet. Run supabase/schema.sql in Supabase SQL Editor.'
      );
    }
    throw new Error(`Database save failed (${res.status}): ${errBody}`);
  }

  return {
    savedConfig: normalizedConfig,
    updatedAt: payload.updated_at,
  };
}

/**
 * Fetches the most recently saved signature for a given user email from Supabase Postgres.
 */
export async function loadSignatureFromDatabase(
  userEmail: string
): Promise<SignatureConfig | null> {
  if (!isSupabaseDbConfigured()) return null;
  const ownerEmail = userEmail.trim().toLowerCase();
  if (!ownerEmail) return null;

  const endpoint = `${SUPABASE_URL}/rest/v1/${TABLE_NAME}?user_email=eq.${encodeURIComponent(
    ownerEmail
  )}&order=updated_at.desc&limit=1`;

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: buildAuthHeaders({
        Accept: 'application/json',
      }),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      id: string;
      template: SignatureConfig['template'];
      full_name: string;
      job_title: string;
      company: string;
      department: string;
      email: string;
      phone: string;
      website: string;
      location: string;
      show_verified_badge: boolean;
      show_avatar: boolean;
      avatar_url: string;
      avatar_shape: SignatureConfig['avatarShape'];
      show_logo: boolean;
      logo_text: string;
      logo_url: string;
      social_links: SignatureConfig['socialLinks'];
      social_icon_style: SignatureConfig['socialIconStyle'];
      social_icon_color: string;
      custom_links: SignatureConfig['customLinks'];
      custom_link_icon_style: SignatureConfig['customLinkIconStyle'];
      custom_link_icon_color: string;
      accent_color: string;
      config_json?: Partial<SignatureConfig>;
      updated_at: string;
    }>;

    if (!Array.isArray(rows) || rows.length === 0) return null;
    const row = rows[0];
    const base = row.config_json ?? {};

    return {
      ...(base as SignatureConfig),
      id: row.id,
      template: row.template,
      fullName: row.full_name,
      jobTitle: row.job_title,
      company: row.company,
      department: '',
      email: row.email,
      phone: row.phone,
      website: '',
      location: '',
      showVerifiedBadge: row.show_verified_badge,
      showAvatar: row.show_avatar,
      avatarUrl: row.avatar_url,
      avatarShape: row.avatar_shape,
      showLogo: row.show_logo,
      logoText: row.logo_text,
      logoUrl: row.logo_url,
      socialLinks: row.social_links ?? [],
      socialIconStyle: row.social_icon_style ?? 'brand',
      socialIconColor: row.social_icon_color ?? row.accent_color,
      customLinks: row.custom_links ?? [],
      customLinkIconStyle: row.custom_link_icon_style ?? 'brand',
      customLinkIconColor: row.custom_link_icon_color ?? row.accent_color,
      accentColor: row.accent_color,
      updatedAt: row.updated_at,
    };
  } catch {
    return null;
  }
}

/**
 * Deletes all signatures belonging to a given user email from Supabase Postgres (used on account deletion).
 */
export async function deleteUserSignaturesFromDatabase(userEmail: string): Promise<void> {
  if (!isSupabaseDbConfigured()) return;
  const ownerEmail = userEmail.trim().toLowerCase();
  if (!ownerEmail) return;

  const endpoint = `${SUPABASE_URL}/rest/v1/${TABLE_NAME}?user_email=eq.${encodeURIComponent(
    ownerEmail
  )}`;

  try {
    await fetch(endpoint, {
      method: 'DELETE',
      headers: buildAuthHeaders(),
    });
  } catch {
    // Best-effort cleanup
  }
}
