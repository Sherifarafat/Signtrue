import {
  createClient,
  type AuthChangeEvent,
  type SupabaseClient,
  type User,
} from '@supabase/supabase-js';
import type { AccountType, AuthUser, PlanName } from '../types/signature';
import { buildSubscriptionForAccount, upsertUserProfileInDb } from './userProfilesDb';

const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '') || '';
const SUPABASE_ANON_KEY =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '';

let clientInstance: SupabaseClient | null = null;

export function isSupabaseAuthConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseAuthConfigured()) return null;
  if (!clientInstance) {
    clientInstance = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    });
  }
  return clientInstance;
}

function requireClient(): SupabaseClient {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('SUPABASE_NOT_CONFIGURED');
  }
  return client;
}

function getAuthRedirectUrl(hash?: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return hash ? `${base}#${hash}` : base;
}

function capitalize(word: string): string {
  if (!word) return '';
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export function mapSupabaseUserToAuthUser(sbUser: User): AuthUser {
  const meta = (sbUser.user_metadata ?? {}) as Record<string, unknown>;
  const appMeta = (sbUser.app_metadata ?? {}) as Record<string, unknown>;
  const email = sbUser.email || (typeof meta.email === 'string' ? meta.email : '');

  let firstName =
    (typeof meta.first_name === 'string' && meta.first_name.trim()) ||
    (typeof meta.given_name === 'string' && meta.given_name.trim()) ||
    '';
  let lastName =
    (typeof meta.last_name === 'string' && meta.last_name.trim()) ||
    (typeof meta.family_name === 'string' && meta.family_name.trim()) ||
    '';

  if (!firstName) {
    const fullName =
      (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
      (typeof meta.name === 'string' && meta.name.trim()) ||
      '';
    if (fullName) {
      const parts = fullName.split(/\s+/).filter(Boolean);
      firstName = parts[0] || '';
      if (!lastName && parts.length > 1) {
        lastName = parts.slice(1).join(' ');
      }
    }
  }

  if (!firstName && email) {
    const prefix = email.split('@')[0]?.replace(/[._-]+/g, ' ') || 'User';
    const parts = prefix.split(/\s+/).filter(Boolean);
    firstName = capitalize(parts[0] || 'User');
    if (!lastName && parts.length > 1) {
      lastName = parts.slice(1).map(capitalize).join(' ');
    }
  }

  const avatarUrl =
    (typeof meta.avatar_url === 'string' && meta.avatar_url.trim()) ||
    (typeof meta.picture === 'string' && meta.picture.trim()) ||
    undefined;

  const workspaceName =
    (typeof meta.workspace_name === 'string' && meta.workspace_name.trim()) || undefined;
  const role = (typeof meta.role === 'string' && meta.role.trim()) || undefined;
  const username =
    (typeof meta.username === 'string' && meta.username.trim()) ||
    (email ? email.split('@')[0]?.toLowerCase().replace(/[^a-z0-9._-]/g, '') : undefined);
  const provider =
    (typeof appMeta.provider === 'string' && appMeta.provider) || 'email';
  const accountType: AccountType =
    meta.account_type === 'company' ? 'company' : 'solo';
  const rawPlan =
    typeof meta.plan_name === 'string' && meta.plan_name.trim()
      ? (meta.plan_name.trim() as PlanName)
      : undefined;
  const rawSeatLimit =
    typeof meta.user_seat_limit === 'number' ? meta.user_seat_limit : undefined;
  const subscription = buildSubscriptionForAccount(accountType, rawPlan, rawSeatLimit);

  return {
    id: sbUser.id,
    firstName: firstName || 'User',
    lastName,
    username,
    email,
    workspaceName,
    role,
    avatarUrl,
    provider,
    accountType,
    userSeatLimit: subscription.userSeatLimit,
    subscription,
  };
}

export type SupportedOAuthProvider = 'google';

export async function signInWithOAuthProvider(
  provider: SupportedOAuthProvider
): Promise<void> {
  const client = requireClient();
  const { error } = await client.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: getAuthRedirectUrl(),
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
    },
  });

  if (error) throw error;
}

export async function signInWithEmailPassword(
  email: string,
  password: string
): Promise<AuthUser> {
  const client = requireClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw error;
  if (!data.user) {
    throw new Error('Could not load user session after login.');
  }
  return mapSupabaseUserToAuthUser(data.user);
}

export interface SignUpPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  workspaceName: string;
  teamSize: string;
  role: string;
  accountType: AccountType;
  planName?: PlanName;
  userSeatLimit?: number;
}

export async function signUpWithEmailPassword(
  payload: SignUpPayload
): Promise<{ user: AuthUser | null; needsEmailConfirmation: boolean }> {
  const client = requireClient();
  const fullName = `${payload.firstName.trim()} ${payload.lastName.trim()}`.trim();
  const subscription = buildSubscriptionForAccount(
    payload.accountType,
    payload.planName,
    payload.userSeatLimit
  );
  const derivedUsername =
    payload.email
      .trim()
      .split('@')[0]
      ?.toLowerCase()
      .replace(/[^a-z0-9._-]/g, '') || 'user';

  const { data, error } = await client.auth.signUp({
    email: payload.email.trim(),
    password: payload.password,
    options: {
      emailRedirectTo: getAuthRedirectUrl(),
      data: {
        first_name: payload.firstName.trim(),
        last_name: payload.lastName.trim(),
        full_name: fullName,
        username: derivedUsername,
        workspace_name: payload.workspaceName.trim(),
        team_size: payload.teamSize,
        role: payload.role.trim(),
        account_type: payload.accountType,
        plan_name: subscription.planName,
        user_seat_limit: subscription.userSeatLimit,
      },
    },
  });

  if (error) throw error;

  // Persist authoritative account type + plan + seat limit directly to public.user_profiles
  await upsertUserProfileInDb({
    authUserId: data.user?.id,
    email: payload.email.trim(),
    fullName,
    username: derivedUsername,
    accountType: payload.accountType,
    companyName: payload.workspaceName.trim(),
    planName: subscription.planName,
    userSeatLimit: subscription.userSeatLimit,
  }).catch(() => {
    // Non-blocking if table isn't ready yet
  });

  if (data.session && data.user) {
    return {
      user: mapSupabaseUserToAuthUser(data.user),
      needsEmailConfirmation: false,
    };
  }

  return {
    user: data.user ? mapSupabaseUserToAuthUser(data.user) : null,
    needsEmailConfirmation: true,
  };
}

export async function sendMagicLink(email: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.auth.signInWithOtp({
    email: email.trim(),
    options: {
      emailRedirectTo: getAuthRedirectUrl(),
      shouldCreateUser: true,
    },
  });
  if (error) throw error;
}

export async function sendPasswordResetEmail(email: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: getAuthRedirectUrl('reset-password'),
  });
  if (error) throw error;
}

export async function updateUserPassword(newPassword: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.auth.updateUser({
    password: newPassword,
  });
  if (error) throw error;
}

export async function updateSupabaseUserProfile(updates: {
  firstName: string;
  lastName: string;
  username: string;
  workspaceName?: string;
}): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const { data } = await client.auth.getSession();
  if (!data.session) return;

  const fullName = `${updates.firstName.trim()} ${updates.lastName.trim()}`.trim();
  const payload: Record<string, string> = {
    first_name: updates.firstName.trim(),
    last_name: updates.lastName.trim(),
    full_name: fullName,
    username: updates.username.trim(),
  };
  if (updates.workspaceName !== undefined) {
    payload.workspace_name = updates.workspaceName.trim();
  }
  const { error } = await client.auth.updateUser({
    data: payload,
  });
  if (error) throw error;
}

export async function signOutSupabase(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

export async function getCurrentSessionUser(): Promise<AuthUser | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.auth.getSession();
  if (error || !data.session?.user) return null;
  return mapSupabaseUserToAuthUser(data.session.user);
}

export function subscribeToAuthChanges(callbacks: {
  onSignedIn: (user: AuthUser, event: AuthChangeEvent) => void;
  onSignedOut: () => void;
  onPasswordRecovery: () => void;
}): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  const {
    data: { subscription },
  } = client.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
      callbacks.onPasswordRecovery();
      return;
    }
    if (event === 'SIGNED_OUT') {
      callbacks.onSignedOut();
      return;
    }
    if (
      (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED' || event === 'INITIAL_SESSION') &&
      session?.user
    ) {
      callbacks.onSignedIn(mapSupabaseUserToAuthUser(session.user), event);
    }
  });

  return () => {
    subscription.unsubscribe();
  };
}

export function formatSupabaseAuthError(error: unknown, isAr: boolean): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message?: unknown }).message ?? '')
      : String(error ?? '');

  if (raw === 'SUPABASE_NOT_CONFIGURED') {
    return isAr
      ? 'يرجى إضافة VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY في ملف .env.local ثم إعادة تشغيل السيرفر.'
      : 'Please add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local and restart the dev server.';
  }

  const lower = raw.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return isAr
      ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
      : 'Invalid email or password. Please check your credentials and try again.';
  }
  if (lower.includes('email not confirmed')) {
    return isAr
      ? 'يرجى تأكيد بريدك الإلكتروني أولاً من الرسالة المرسلة إليك.'
      : 'Please confirm your email address from the inbox link before signing in.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return isAr
      ? 'هذا البريد الإلكتروني مسجّل بالفعل. جرّب تسجيل الدخول بدلاً من ذلك.'
      : 'An account with this email already exists. Try logging in instead.';
  }
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return isAr
      ? 'مزود تسجيل الدخول هذا غير مفعّل بعد في لوحة تحكم Supabase (Authentication → Providers).'
      : 'This login provider is not enabled yet in your Supabase Dashboard (Authentication → Providers).';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests') || lower.includes('security purposes')) {
    return isAr
      ? 'تم إرسال عدة طلبات متتالية. انتظر دقيقة واحدة ثم حاول مجدداً.'
      : 'Too many requests in a short time. Please wait a minute and try again.';
  }
  if (lower.includes('password should be at least')) {
    return isAr
      ? 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.'
      : 'Password must be at least 8 characters long.';
  }

  return (
    raw ||
    (isAr
      ? 'حدث خطأ أثناء المصادقة. يرجى المحاولة مرة أخرى.'
      : 'Authentication failed. Please try again.')
  );
}
