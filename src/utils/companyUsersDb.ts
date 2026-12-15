import type {
  CompanyInviteStatus,
  CompanyUser,
  CompanyUserInput,
  MemberTemplatePolicy,
  TemplateId,
} from '../types/signature';
import { getSupabaseClient, isSupabaseAuthConfigured } from './supabaseAuth';

const TABLE_NAME = 'company_users';

const VALID_TEMPLATE_IDS: TemplateId[] = [
  'showcase',
  'minimal-verified',
  'executive',
  'creative-card',
  'minimal-editorial',
  'split-brand',
  'founder-script',
  'agency-compact',
];

interface CompanyUserRow {
  id: string;
  company_owner_email: string;
  company_name: string;
  full_name: string;
  email: string;
  username: string;
  allow_template_selection: boolean;
  assigned_template: string;
  invite_token: string;
  invite_status: string;
  invited_at: string | null;
  joined_at: string | null;
  auth_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export function normalizeTemplateId(value?: string | null): TemplateId {
  const cleaned = (value || '').trim().toLowerCase().replace(/\s+/g, '-');
  if (VALID_TEMPLATE_IDS.includes(cleaned as TemplateId)) {
    return cleaned as TemplateId;
  }
  const aliases: Record<string, TemplateId> = {
    'creator-showcase': 'showcase',
    'verified-clean': 'minimal-verified',
    'minimal': 'minimal-verified',
    'executive-pro': 'executive',
    'creative': 'creative-card',
    'editorial': 'minimal-editorial',
    'split': 'split-brand',
    'founder': 'founder-script',
    'agency': 'agency-compact',
  };
  return aliases[cleaned] || 'showcase';
}

export function sanitizeUsername(raw: string, fallbackEmail?: string): string {
  const cleaned = raw
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
  if (cleaned) return cleaned;
  if (fallbackEmail) {
    const prefix = fallbackEmail
      .split('@')[0]
      ?.toLowerCase()
      .replace(/[^a-z0-9._-]/g, '');
    if (prefix) return prefix;
  }
  return `user${Math.random().toString(36).slice(2, 6)}`;
}

export function generateInviteToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '');
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

export function buildInviteLoginUrl(inviteToken: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?invite=${encodeURIComponent(inviteToken)}#login`;
}

export function buildInviteDashboardUrl(inviteToken: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?invite=${encodeURIComponent(inviteToken)}#dashboard`;
}

function mapRowToCompanyUser(row: CompanyUserRow): CompanyUser {
  const status: CompanyInviteStatus =
    row.invite_status === 'active' || row.invite_status === 'invited'
      ? row.invite_status
      : 'pending';

  return {
    id: row.id,
    companyOwnerEmail: row.company_owner_email,
    companyName: row.company_name || '',
    fullName: row.full_name,
    email: row.email,
    username: row.username,
    allowTemplateSelection: Boolean(row.allow_template_selection),
    assignedTemplate: normalizeTemplateId(row.assigned_template),
    inviteToken: row.invite_token,
    inviteStatus: status,
    invitedAt: row.invited_at,
    joinedAt: row.joined_at,
    authUserId: row.auth_user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function isCompanyUsersDbConfigured(): boolean {
  return isSupabaseAuthConfigured() && getSupabaseClient() !== null;
}

export async function fetchCompanyUsers(companyOwnerEmail: string): Promise<CompanyUser[]> {
  const client = getSupabaseClient();
  const owner = companyOwnerEmail.trim().toLowerCase();
  if (!client || !owner) return [];

  const { data, error } = await client
    .from(TABLE_NAME)
    .select('*')
    .eq('company_owner_email', owner)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return ((data as CompanyUserRow[] | null) ?? []).map(mapRowToCompanyUser);
}

export interface SendInviteResult {
  sent: boolean;
  rateLimited: boolean;
  inviteUrl: string;
  error?: string;
}

/**
 * Sends a first-time company invitation email via Supabase Auth (Magic Link / OTP)
 * carrying the employee's name, username, company name, and template permissions.
 * When they click the link in their inbox, Supabase logs them straight into their signature dashboard.
 */
export async function sendCompanyInviteEmail(
  member: Pick<
    CompanyUser,
    | 'id'
    | 'companyOwnerEmail'
    | 'companyName'
    | 'fullName'
    | 'email'
    | 'username'
    | 'allowTemplateSelection'
    | 'assignedTemplate'
    | 'inviteToken'
  >
): Promise<SendInviteResult> {
  const inviteUrl = buildInviteLoginUrl(member.inviteToken);
  const client = getSupabaseClient();
  if (!client) {
    return {
      sent: false,
      rateLimited: false,
      inviteUrl,
      error: 'Supabase Auth is not configured.',
    };
  }

  const nameParts = member.fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] || member.username;
  const lastName = nameParts.slice(1).join(' ');
  const companyLabel = member.companyName.trim() || 'Your Company';

  const { error } = await client.auth.signInWithOtp({
    email: member.email.trim().toLowerCase(),
    options: {
      emailRedirectTo: buildInviteDashboardUrl(member.inviteToken),
      shouldCreateUser: true,
      data: {
        first_name: firstName,
        last_name: lastName,
        full_name: member.fullName.trim(),
        username: member.username,
        workspace_name: companyLabel,
        invited_by_company: companyLabel,
        company_owner_email: member.companyOwnerEmail,
        allow_template_selection: member.allowTemplateSelection,
        assigned_template: member.assignedTemplate,
        invite_token: member.inviteToken,
        role: 'Team Member',
      },
    },
  });

  if (error) {
    const msg = error.message || 'Failed to send invite email';
    const rateLimited =
      msg.toLowerCase().includes('rate limit') ||
      msg.toLowerCase().includes('too many') ||
      error.status === 429;
    return {
      sent: false,
      rateLimited,
      inviteUrl,
      error: msg,
    };
  }

  const nowIso = new Date().toISOString();
  await client
    .from(TABLE_NAME)
    .update({
      invite_status: 'invited',
      invited_at: nowIso,
      updated_at: nowIso,
    })
    .eq('id', member.id)
    .neq('invite_status', 'active');

  return {
    sent: true,
    rateLimited: false,
    inviteUrl,
  };
}

export async function createCompanyUser(
  companyOwnerEmail: string,
  companyName: string,
  input: CompanyUserInput,
  sendInvite = true,
  seatLimit?: number
): Promise<{ user: CompanyUser; invite: SendInviteResult | null }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured in .env.local');
  }

  const owner = companyOwnerEmail.trim().toLowerCase();

  // Enforce plan seat limit at database boundary
  if (typeof seatLimit === 'number') {
    const { count, error: countError } = await client
      .from(TABLE_NAME)
      .select('id', { count: 'exact', head: true })
      .eq('company_owner_email', owner);
    if (!countError && typeof count === 'number' && count >= seatLimit) {
      throw new Error(
        `PLAN_SEAT_LIMIT_REACHED:${seatLimit}`
      );
    }
  }
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedUsername = sanitizeUsername(input.username, normalizedEmail);
  const inviteToken = generateInviteToken();
  const nowIso = new Date().toISOString();

  const { data, error } = await client
    .from(TABLE_NAME)
    .insert({
      company_owner_email: owner,
      company_name: companyName.trim() || 'Company Workspace',
      full_name: input.fullName.trim(),
      email: normalizedEmail,
      username: normalizedUsername,
      allow_template_selection: Boolean(input.allowTemplateSelection),
      assigned_template: normalizeTemplateId(input.assignedTemplate),
      invite_token: inviteToken,
      invite_status: 'pending',
      created_at: nowIso,
      updated_at: nowIso,
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('A user with this email already exists in your company list.');
    }
    throw new Error(error.message);
  }

  let created = mapRowToCompanyUser(data as CompanyUserRow);
  let inviteResult: SendInviteResult | null = null;

  if (sendInvite) {
    inviteResult = await sendCompanyInviteEmail(created);
    if (inviteResult.sent) {
      created = {
        ...created,
        inviteStatus: 'invited',
        invitedAt: new Date().toISOString(),
      };
    }
  }

  return { user: created, invite: inviteResult };
}

export async function updateCompanyUser(
  id: string,
  input: CompanyUserInput
): Promise<CompanyUser> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured in .env.local');
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedUsername = sanitizeUsername(input.username, normalizedEmail);
  const nowIso = new Date().toISOString();

  const { data, error } = await client
    .from(TABLE_NAME)
    .update({
      full_name: input.fullName.trim(),
      email: normalizedEmail,
      username: normalizedUsername,
      allow_template_selection: Boolean(input.allowTemplateSelection),
      assigned_template: normalizeTemplateId(input.assignedTemplate),
      updated_at: nowIso,
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('Another user already uses this email address.');
    }
    throw new Error(error.message);
  }

  return mapRowToCompanyUser(data as CompanyUserRow);
}

export async function deleteCompanyUser(id: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured in .env.local');
  }

  const { error } = await client.from(TABLE_NAME).delete().eq('id', id);
  if (error) {
    throw new Error(error.message);
  }
}

export interface BulkImportSummary {
  savedUsers: CompanyUser[];
  invitesSent: number;
  invitesFailed: number;
  rateLimited: boolean;
}

export async function bulkImportCompanyUsers(
  companyOwnerEmail: string,
  companyName: string,
  rows: CompanyUserInput[],
  sendInvites = true,
  seatLimit?: number
): Promise<BulkImportSummary> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured in .env.local');
  }

  const owner = companyOwnerEmail.trim().toLowerCase();
  const cleanCompany = companyName.trim() || 'Company Workspace';
  const nowIso = new Date().toISOString();

  // Deduplicate rows by normalized email within the batch
  const dedupedMap = new Map<string, CompanyUserInput>();
  for (const row of rows) {
    const email = row.email.trim().toLowerCase();
    if (!email) continue;
    dedupedMap.set(email, {
      ...row,
      email,
      username: sanitizeUsername(row.username, email),
      assignedTemplate: normalizeTemplateId(row.assignedTemplate),
    });
  }

  // Enforce plan seat limit (counting only net-new emails that aren't already in DB)
  if (typeof seatLimit === 'number') {
    const { data: existingRows } = await client
      .from(TABLE_NAME)
      .select('email')
      .eq('company_owner_email', owner);
    const existingEmails = new Set(
      ((existingRows as { email: string }[] | null) ?? []).map((r) =>
        r.email.trim().toLowerCase()
      )
    );
    let newCount = 0;
    for (const email of dedupedMap.keys()) {
      if (!existingEmails.has(email)) newCount++;
    }
    if (existingEmails.size + newCount > seatLimit) {
      const remaining = Math.max(0, seatLimit - existingEmails.size);
      throw new Error(`PLAN_SEAT_LIMIT_EXCEEDED:${remaining}:${seatLimit}`);
    }
  }

  const payload = Array.from(dedupedMap.values()).map((row) => ({
    company_owner_email: owner,
    company_name: cleanCompany,
    full_name: row.fullName.trim(),
    email: row.email,
    username: row.username,
    allow_template_selection: Boolean(row.allowTemplateSelection),
    assigned_template: row.assignedTemplate,
    invite_token: generateInviteToken(),
    invite_status: 'pending',
    updated_at: nowIso,
  }));

  if (payload.length === 0) {
    return { savedUsers: [], invitesSent: 0, invitesFailed: 0, rateLimited: false };
  }

  const { data, error } = await client
    .from(TABLE_NAME)
    .upsert(payload, { onConflict: 'company_owner_email,email' })
    .select('*');

  if (error) {
    throw new Error(error.message);
  }

  const savedUsers = ((data as CompanyUserRow[] | null) ?? []).map(mapRowToCompanyUser);

  let invitesSent = 0;
  let invitesFailed = 0;
  let rateLimited = false;

  if (sendInvites) {
    for (let i = 0; i < savedUsers.length; i++) {
      const member = savedUsers[i];
      if (member.inviteStatus === 'active') continue;
      if (rateLimited) {
        invitesFailed++;
        continue;
      }
      const res = await sendCompanyInviteEmail(member);
      if (res.sent) {
        invitesSent++;
        savedUsers[i] = {
          ...member,
          inviteStatus: 'invited',
          invitedAt: new Date().toISOString(),
        };
      } else {
        invitesFailed++;
        if (res.rateLimited) {
          rateLimited = true;
        }
      }
    }
  }

  return {
    savedUsers,
    invitesSent,
    invitesFailed,
    rateLimited,
  };
}

/**
 * Looks up an invited company user either by invite_token (from URL ?invite=...)
 * or by email (after signing in). Used to apply template locks & company branding.
 */
export async function lookupCompanyMember(params: {
  inviteToken?: string | null;
  email?: string | null;
}): Promise<CompanyUser | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    if (params.inviteToken?.trim()) {
      const { data, error } = await client
        .from(TABLE_NAME)
        .select('*')
        .eq('invite_token', params.inviteToken.trim())
        .limit(1);
      if (!error && data && data.length > 0) {
        return mapRowToCompanyUser(data[0] as CompanyUserRow);
      }
    }

    if (params.email?.trim()) {
      const normalized = params.email.trim().toLowerCase();
      const { data, error } = await client
        .from(TABLE_NAME)
        .select('*')
        .eq('email', normalized)
        .order('updated_at', { ascending: false })
        .limit(1);
      if (!error && data && data.length > 0) {
        return mapRowToCompanyUser(data[0] as CompanyUserRow);
      }
    }
  } catch {
    return null;
  }

  return null;
}

export async function markCompanyMemberActive(
  memberId: string,
  authUserId?: string
): Promise<void> {
  const client = getSupabaseClient();
  if (!client || !memberId) return;

  const nowIso = new Date().toISOString();
  await client
    .from(TABLE_NAME)
    .update({
      invite_status: 'active',
      joined_at: nowIso,
      auth_user_id: authUserId || null,
      updated_at: nowIso,
    })
    .eq('id', memberId);
}

export function buildMemberPolicy(
  member: CompanyUser,
  currentUserEmail?: string | null
): MemberTemplatePolicy {
  const normalizedCurrent = (currentUserEmail || '').trim().toLowerCase();
  const isInvitedEmployee =
    member.companyOwnerEmail.trim().toLowerCase() !== normalizedCurrent;

  return {
    memberId: member.id,
    companyOwnerEmail: member.companyOwnerEmail,
    companyName: member.companyName,
    fullName: member.fullName,
    email: member.email,
    username: member.username,
    allowTemplateSelection: member.allowTemplateSelection,
    assignedTemplate: member.assignedTemplate,
    isInvitedEmployee,
  };
}

export function buildMailtoInviteHref(member: CompanyUser): string {
  const loginUrl = buildInviteLoginUrl(member.inviteToken);
  const company = member.companyName || 'Our Company';
  const subject = encodeURIComponent(
    `${company} invited you to create your email signature`
  );
  const body = encodeURIComponent(
    `Hi ${member.fullName},\n\n` +
      `${company} has invited you to set up your official company email signature.\n\n` +
      `Username: @${member.username}\n` +
      `Sign in & create your signature here:\n${loginUrl}\n\n` +
      `Best regards,\n${company}`
  );
  return `mailto:${encodeURIComponent(member.email)}?subject=${subject}&body=${body}`;
}
