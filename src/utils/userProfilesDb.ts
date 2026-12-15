import type {
  AccountType,
  AuthUser,
  PlanName,
  UserSubscription,
} from '../types/signature';
import { getSupabaseClient, isSupabaseAuthConfigured } from './supabaseAuth';

const TABLE_NAME = 'user_profiles';
export const PENDING_ACCOUNT_TYPE_KEY = 'custom_esignature_pending_account_type';
export const PENDING_PLAN_NAME_KEY = 'custom_esignature_pending_plan_name';

export interface CompanyPlanTier {
  planName: Extract<PlanName, 'Company Starter' | 'Company Business' | 'Company Enterprise'>;
  seatLimit: number;
  priceLabel: string;
  priceLabelAr: string;
  taglineEn: string;
  taglineAr: string;
  badgeEn?: string;
  badgeAr?: string;
}

export const COMPANY_PLAN_TIERS: CompanyPlanTier[] = [
  {
    planName: 'Company Starter',
    seatLimit: 5,
    priceLabel: '$19 / month',
    priceLabelAr: '$19 / شهرياً',
    taglineEn: 'Up to 5 team users with company templates',
    taglineAr: 'حتى 5 مستخدمين مع قوالب الشركة',
  },
  {
    planName: 'Company Business',
    seatLimit: 25,
    priceLabel: '$49 / month',
    priceLabelAr: '$49 / شهرياً',
    taglineEn: 'Up to 25 team users, Excel bulk import & invites',
    taglineAr: 'حتى 25 مستخدم + استيراد إكسيل ودعوات تلقائية',
    badgeEn: 'Popular',
    badgeAr: 'الأكثر اختياراً',
  },
  {
    planName: 'Company Enterprise',
    seatLimit: 100,
    priceLabel: '$129 / month',
    priceLabelAr: '$129 / شهرياً',
    taglineEn: 'Up to 100 team users & full brand governance',
    taglineAr: 'حتى 100 مستخدم وتحكم كامل بهوية الشركة',
  },
];

export const SOLO_PLAN_TIER = {
  planName: 'Solo Creator' as PlanName,
  seatLimit: 0,
  priceLabel: '$9 / month',
  priceLabelAr: '$9 / شهرياً',
};

export interface UserProfileRow {
  id: string;
  auth_user_id: string | null;
  email: string;
  full_name: string;
  username: string;
  account_type: AccountType;
  company_name: string;
  plan_name: string;
  user_seat_limit: number;
  created_at: string;
  updated_at: string;
}

function getDefaultExpiryIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString();
}

export function getCompanyPlanByName(name?: string | null): CompanyPlanTier {
  const match = COMPANY_PLAN_TIERS.find(
    (p) => p.planName.toLowerCase() === (name || '').trim().toLowerCase()
  );
  return match || COMPANY_PLAN_TIERS[1]; // default Company Business (25 seats)
}

export function buildSubscriptionForAccount(
  accountType: AccountType,
  planName?: string | null,
  seatLimit?: number | null,
  existing?: UserSubscription
): UserSubscription {
  if (accountType === 'solo') {
    return {
      planName: 'Solo Creator',
      priceLabel: SOLO_PLAN_TIER.priceLabel,
      billingCycle: existing?.billingCycle || 'monthly',
      expiresAt: existing?.expiresAt || getDefaultExpiryIso(),
      autoRenew: existing?.autoRenew ?? true,
      status: existing?.status || 'active',
      userSeatLimit: 0,
    };
  }

  const tier = getCompanyPlanByName(planName);
  const resolvedLimit =
    typeof seatLimit === 'number' && seatLimit > 0 ? seatLimit : tier.seatLimit;

  return {
    planName: tier.planName,
    priceLabel: tier.priceLabel,
    billingCycle: existing?.billingCycle || 'monthly',
    expiresAt: existing?.expiresAt || getDefaultExpiryIso(),
    autoRenew: existing?.autoRenew ?? true,
    status: existing?.status || 'active',
    userSeatLimit: resolvedLimit,
  };
}

export function savePendingSignupSelection(
  accountType: AccountType,
  planName?: PlanName
): void {
  try {
    localStorage.setItem(PENDING_ACCOUNT_TYPE_KEY, accountType);
    if (planName) {
      localStorage.setItem(PENDING_PLAN_NAME_KEY, planName);
    } else {
      localStorage.removeItem(PENDING_PLAN_NAME_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function consumePendingSignupSelection(): {
  accountType?: AccountType;
  planName?: PlanName;
} {
  try {
    const rawType = localStorage.getItem(PENDING_ACCOUNT_TYPE_KEY);
    const rawPlan = localStorage.getItem(PENDING_PLAN_NAME_KEY) as PlanName | null;
    localStorage.removeItem(PENDING_ACCOUNT_TYPE_KEY);
    localStorage.removeItem(PENDING_PLAN_NAME_KEY);
    if (rawType === 'solo' || rawType === 'company') {
      return { accountType: rawType, planName: rawPlan || undefined };
    }
  } catch {
    // ignore
  }
  return {};
}

export async function fetchUserProfileByEmail(
  email: string
): Promise<UserProfileRow | null> {
  const client = getSupabaseClient();
  const normalized = email.trim().toLowerCase();
  if (!client || !normalized) return null;

  const { data, error } = await client
    .from(TABLE_NAME)
    .select('*')
    .eq('email', normalized)
    .limit(1);

  if (error || !data || data.length === 0) return null;
  return data[0] as UserProfileRow;
}

export async function upsertUserProfileInDb(params: {
  authUserId?: string;
  email: string;
  fullName: string;
  username: string;
  accountType: AccountType;
  companyName?: string;
  planName?: PlanName;
  userSeatLimit?: number;
}): Promise<UserProfileRow | null> {
  if (!isSupabaseAuthConfigured()) return null;
  const client = getSupabaseClient();
  if (!client) return null;

  const normalizedEmail = params.email.trim().toLowerCase();
  if (!normalizedEmail) return null;

  const sub = buildSubscriptionForAccount(
    params.accountType,
    params.planName,
    params.userSeatLimit
  );
  const nowIso = new Date().toISOString();

  const payload: Record<string, unknown> = {
    email: normalizedEmail,
    full_name: params.fullName.trim(),
    username: params.username.trim().replace(/^@+/, '').toLowerCase(),
    account_type: params.accountType,
    company_name: (params.companyName || '').trim(),
    plan_name: sub.planName,
    user_seat_limit: sub.userSeatLimit,
    updated_at: nowIso,
  };
  if (params.authUserId) {
    payload.auth_user_id = params.authUserId;
  }

  const { data, error } = await client
    .from(TABLE_NAME)
    .upsert(payload, { onConflict: 'email' })
    .select('*')
    .single();

  if (error) {
    return null;
  }
  return data as UserProfileRow;
}

/**
 * Loads the authoritative `user_profiles` row from Supabase Postgres for the logged-in user.
 * If no row exists yet, seeds one using any pending Sign-Up choice or Auth metadata.
 */
export async function syncAuthUserWithProfileDb(
  authUser: AuthUser
): Promise<AuthUser> {
  const normalizedEmail = authUser.email.trim().toLowerCase();
  if (!normalizedEmail) return authUser;

  const pending = consumePendingSignupSelection();
  const existing = await fetchUserProfileByEmail(normalizedEmail);

  if (existing) {
    // Link auth_user_id if it wasn't linked yet
    if (authUser.id && !existing.auth_user_id) {
      const client = getSupabaseClient();
      if (client) {
        void client
          .from(TABLE_NAME)
          .update({ auth_user_id: authUser.id, updated_at: new Date().toISOString() })
          .eq('id', existing.id);
      }
    }

    const accountType: AccountType =
      existing.account_type === 'company' ? 'company' : 'solo';
    const subscription = buildSubscriptionForAccount(
      accountType,
      existing.plan_name,
      existing.user_seat_limit,
      authUser.subscription
    );

    const nameParts = (existing.full_name || '').trim().split(/\s+/).filter(Boolean);

    return {
      ...authUser,
      firstName: nameParts[0] || authUser.firstName,
      lastName: nameParts.length > 1 ? nameParts.slice(1).join(' ') : authUser.lastName,
      username: existing.username || authUser.username,
      workspaceName: existing.company_name || authUser.workspaceName,
      accountType,
      userSeatLimit: subscription.userSeatLimit,
      subscription,
    };
  }

  // No profile row yet -> create one in DB
  const resolvedType: AccountType =
    pending.accountType ||
    (authUser.accountType === 'company' ? 'company' : 'solo');
  const resolvedPlanName: PlanName =
    pending.planName ||
    authUser.subscription?.planName ||
    (resolvedType === 'company' ? 'Company Business' : 'Solo Creator');
  const subscription = buildSubscriptionForAccount(
    resolvedType,
    resolvedPlanName,
    authUser.userSeatLimit
  );

  const fullName = `${authUser.firstName} ${authUser.lastName}`.trim();
  const username =
    authUser.username ||
    normalizedEmail.split('@')[0]?.toLowerCase().replace(/[^a-z0-9._-]/g, '') ||
    'user';

  await upsertUserProfileInDb({
    authUserId: authUser.id,
    email: normalizedEmail,
    fullName,
    username,
    accountType: resolvedType,
    companyName: authUser.workspaceName || (resolvedType === 'company' ? `${authUser.firstName}'s Company` : ''),
    planName: subscription.planName,
    userSeatLimit: subscription.userSeatLimit,
  });

  return {
    ...authUser,
    accountType: resolvedType,
    userSeatLimit: subscription.userSeatLimit,
    subscription,
  };
}

export async function updateUserAccountPlanInDb(params: {
  email: string;
  accountType: AccountType;
  planName: PlanName;
  userSeatLimit: number;
  companyName?: string;
}): Promise<void> {
  const client = getSupabaseClient();
  const normalizedEmail = params.email.trim().toLowerCase();
  if (!client || !normalizedEmail) return;

  const updatePayload: Record<string, unknown> = {
    account_type: params.accountType,
    plan_name: params.planName,
    user_seat_limit: params.userSeatLimit,
    updated_at: new Date().toISOString(),
  };
  if (params.companyName !== undefined) {
    updatePayload.company_name = params.companyName.trim();
  }

  const { error } = await client
    .from(TABLE_NAME)
    .update(updatePayload)
    .eq('email', normalizedEmail);

  if (error) {
    throw new Error(error.message);
  }
}
