import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppView,
  AuthMode,
  AuthUser,
  CompanyUser,
  Language,
  MemberTemplatePolicy,
  SignatureConfig,
  TemplateId,
  ThemeMode,
} from './types/signature';
import { DEFAULT_SIGNATURE, INITIAL_SAVED_SIGNATURES } from './data/presets';
import { Navbar } from './components/Navbar';
import { SignatureStudio } from './components/SignatureStudio';
import { TeamDashboard } from './components/TeamDashboard';
import { AuthPage } from './components/AuthPage';
import {
  deleteUserSignaturesFromDatabase,
  loadSignatureFromDatabase,
} from './utils/supabaseDb';
import {
  getCurrentSessionUser,
  isSupabaseAuthConfigured,
  signOutSupabase,
  subscribeToAuthChanges,
} from './utils/supabaseAuth';
import {
  buildMemberPolicy,
  lookupCompanyMember,
  markCompanyMemberActive,
} from './utils/companyUsersDb';
import {
  syncAuthUserWithProfileDb,
  upsertUserProfileInDb,
} from './utils/userProfilesDb';

const STORAGE_KEY = 'custom_esignature_saved_v1';
const USER_STORAGE_KEY = 'custom_esignature_user_v1';

function getInitialRoute(): { view: AppView; authMode: AuthMode; isRecovery: boolean } {
  const hash = window.location.hash.replace('#', '').toLowerCase();
  if (hash === 'reset-password' || hash.includes('type=recovery')) {
    return { view: 'auth', authMode: 'login', isRecovery: true };
  }
  if (hash === 'signup') return { view: 'auth', authMode: 'signup', isRecovery: false };
  if (hash === 'studio') return { view: 'studio', authMode: 'login', isRecovery: false };
  if (hash === 'dashboard') return { view: 'dashboard', authMode: 'login', isRecovery: false };
  return { view: 'auth', authMode: 'login', isRecovery: false };
}

export default function App() {
  const initialRoute = getInitialRoute();
  const [view, setView] = useState<AppView>(initialRoute.view);
  const [authMode, setAuthMode] = useState<AuthMode>(initialRoute.authMode);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(initialRoute.isRecovery);
  const [authTheme, setAuthTheme] = useState<ThemeMode>('dark');
  const [lang, setLang] = useState<Language>('en');
  const [pendingInviteToken] = useState<string | null>(() => {
    const token = new URLSearchParams(window.location.search).get('invite');
    return token ? token.trim() : null;
  });
  const [inviteInfo, setInviteInfo] = useState<CompanyUser | null>(null);
  const [memberPolicy, setMemberPolicy] = useState<MemberTemplatePolicy | null>(null);
  const viewRef = useRef<AppView>(view);
  const activeEmailRef = useRef<string | null>(null);
  viewRef.current = view;

  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const raw = localStorage.getItem(USER_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return null;
  });

  const [savedSignatures, setSavedSignatures] = useState<SignatureConfig[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((item) => ({
            ...DEFAULT_SIGNATURE,
            ...item,
            website: '',
            department: '',
            location: '',
            template:
              item.template === 'editorial-mono' ||
              item.template === 'fintech-pill' ||
              item.template === 'sovereign-ministry' ||
              item.template === 'editorial-studio' ||
              item.template === 'swiss-grotesk'
                ? (item.template as TemplateId)
                : ('minimal-verified' as TemplateId),
            showVerifiedBadge:
              typeof item.showVerifiedBadge === 'boolean'
                ? item.showVerifiedBadge
                : DEFAULT_SIGNATURE.showVerifiedBadge,
            customLinks: Array.isArray(item.customLinks)
              ? item.customLinks
              : DEFAULT_SIGNATURE.customLinks,
          }));
        }
      }
    } catch {
      // Fallback to defaults
    }
    return INITIAL_SAVED_SIGNATURES;
  });

  const [activeConfig, setActiveConfig] = useState<SignatureConfig>(DEFAULT_SIGNATURE);

  useEffect(() => {
    const onHashChange = () => {
      const route = getInitialRoute();
      setView(route.view);
      if (route.view === 'auth') setAuthMode(route.authMode);
      setIsPasswordRecovery(route.isRecovery);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const buildFreshConfigForUser = useCallback((loggedInUser: AuthUser): SignatureConfig => {
    const normalizedEmail = (loggedInUser.email || '').trim().toLowerCase();
    const fullName = `${loggedInUser.firstName} ${loggedInUser.lastName}`.trim();
    const scopedId = normalizedEmail
      ? `sig-${normalizedEmail.replace(/[^a-z0-9]+/g, '-')}`
      : `sig-${Date.now()}`;

    return {
      ...DEFAULT_SIGNATURE,
      id: scopedId,
      name: `${fullName || 'My'} — Signature`,
      fullName: fullName || loggedInUser.email.split('@')[0] || 'User',
      email: loggedInUser.email || '',
      company: loggedInUser.workspaceName || '',
      jobTitle: loggedInUser.role || '',
      avatarUrl: '',
      logoUrl: '',
      logoText: (loggedInUser.workspaceName || '').toUpperCase(),
      signOffText: `Best regards, ${loggedInUser.firstName}`,
    };
  }, []);

  const applyAuthenticatedUser = useCallback(
    (loggedInUser: AuthUser) => {
      const normalizedEmail = (loggedInUser.email || '').trim().toLowerCase();
      const accountSwitched =
        Boolean(normalizedEmail) && activeEmailRef.current !== normalizedEmail;

      setUser(loggedInUser);

      if (accountSwitched) {
        activeEmailRef.current = normalizedEmail;
        // Fresh per-account config with empty Profile Photo until that user's own DB record loads
        setActiveConfig(buildFreshConfigForUser(loggedInUser));
      }

      // Hydrate authoritative Solo/Company accountType, planName, and userSeatLimit from Postgres
      if (loggedInUser.email) {
        void syncAuthUserWithProfileDb(loggedInUser).then((hydrated) => {
          setUser((curr) =>
            curr && curr.email.toLowerCase() === hydrated.email.toLowerCase()
              ? hydrated
              : curr
          );
          if (hydrated.workspaceName) {
            setActiveConfig((prev) => ({
              ...prev,
              company: prev.company || hydrated.workspaceName || '',
            }));
          }
        });
      }
    },
    [buildFreshConfigForUser]
  );

  // Sync real Supabase Auth session (Google, Email/Password, Magic Link)
  useEffect(() => {
    if (!isSupabaseAuthConfigured()) return;

    const searchParams = new URLSearchParams(window.location.search);
    let pendingAuthCallback =
      searchParams.has('code') ||
      window.location.hash.includes('access_token=') ||
      window.location.hash.includes('refresh_token=');

    getCurrentSessionUser().then((sessionUser) => {
      if (sessionUser) {
        applyAuthenticatedUser(sessionUser);
        if (!initialRoute.isRecovery && viewRef.current === 'auth') {
          setView('dashboard');
          window.history.replaceState(null, '', `${window.location.pathname}#dashboard`);
        }
      } else if (!pendingAuthCallback) {
        setUser(null);
      }
    });

    const unsubscribe = subscribeToAuthChanges({
      onSignedIn: (loggedInUser, event) => {
        applyAuthenticatedUser(loggedInUser);

        const shouldNavigateToDashboard =
          !initialRoute.isRecovery &&
          ((pendingAuthCallback && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) ||
            (event === 'SIGNED_IN' && viewRef.current === 'auth'));

        if (shouldNavigateToDashboard) {
          pendingAuthCallback = false;
          setIsPasswordRecovery(false);
          setView('dashboard');
          window.history.replaceState(null, '', `${window.location.pathname}#dashboard`);
        }
      },
      onPasswordRecovery: () => {
        pendingAuthCallback = false;
        setIsPasswordRecovery(true);
        setAuthMode('login');
        setView('auth');
        window.history.replaceState(null, '', `${window.location.pathname}#reset-password`);
      },
      onSignedOut: () => {
        pendingAuthCallback = false;
        activeEmailRef.current = null;
        setUser(null);
        setMemberPolicy(null);
        setActiveConfig(DEFAULT_SIGNATURE);
        setView('auth');
        setAuthMode('login');
        window.history.replaceState(null, '', `${window.location.pathname}#login`);
      },
    });

    return unsubscribe;
  }, [applyAuthenticatedUser, initialRoute.isRecovery]);

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedSignatures));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedSignatures]);

  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(USER_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [user]);

  // Resolve ?invite=<token> preview info even before the invited employee signs in
  useEffect(() => {
    if (!pendingInviteToken) return;
    let cancelled = false;
    lookupCompanyMember({ inviteToken: pendingInviteToken }).then((member) => {
      if (!cancelled && member) {
        setInviteInfo(member);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [pendingInviteToken]);

  // Resolve company member policy + mark invite active once authenticated
  useEffect(() => {
    if (!user?.email) {
      setMemberPolicy(null);
      return;
    }
    let cancelled = false;
    lookupCompanyMember({
      inviteToken: pendingInviteToken,
      email: user.email,
    }).then((member) => {
      if (cancelled) return;
      if (!member) {
        setMemberPolicy(null);
        return;
      }

      const policy = buildMemberPolicy(member, user.email);
      setMemberPolicy(policy);

      // Mark invite as active on first login
      if (member.inviteStatus !== 'active') {
        void markCompanyMemberActive(member.id, user.id);
      }

      // Apply company defaults & enforce locked template if configured by admin
      setActiveConfig((prev) => ({
        ...prev,
        fullName:
          prev.fullName === DEFAULT_SIGNATURE.fullName && member.fullName
            ? member.fullName
            : prev.fullName,
        email: member.email || prev.email,
        company: member.companyName || prev.company,
        template: policy.allowTemplateSelection ? prev.template : policy.assignedTemplate,
      }));
    });

    return () => {
      cancelled = true;
    };
  }, [user?.email, user?.id, pendingInviteToken]);

  // Auto-load saved signature from Supabase Database ONLY for the currently logged-in user
  useEffect(() => {
    const emailToLoad = user?.email?.trim().toLowerCase();
    if (!emailToLoad) return;
    let cancelled = false;
    loadSignatureFromDatabase(emailToLoad).then((remote) => {
      if (!cancelled && remote) {
        setActiveConfig((prev) => ({
          ...prev,
          ...remote,
          template:
            memberPolicy && !memberPolicy.allowTemplateSelection
              ? memberPolicy.assignedTemplate
              : remote.template === 'editorial-mono' || remote.template === 'fintech-pill'
              ? remote.template
              : 'minimal-verified',
        }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user?.email, memberPolicy]);

  const navigate = (nextView: AppView, nextAuthMode?: AuthMode) => {
    const resolvedView: AppView = nextView === 'landing' ? 'auth' : nextView;
    const resolvedAuthMode: AuthMode =
      nextView === 'landing' ? 'login' : nextAuthMode || authMode;
    setView(resolvedView);
    if (nextAuthMode || nextView === 'landing') setAuthMode(resolvedAuthMode);
    if (resolvedView === 'auth') {
      window.history.replaceState(null, '', `#${resolvedAuthMode}`);
    } else {
      window.history.replaceState(null, '', `#${resolvedView}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthSuccess = (loggedInUser: AuthUser) => {
    applyAuthenticatedUser(loggedInUser);
    setIsPasswordRecovery(false);
    navigate('dashboard');
  };

  const handleSignOut = async (redirectToLogin = false) => {
    await signOutSupabase();
    activeEmailRef.current = null;
    setUser(null);
    setMemberPolicy(null);
    setActiveConfig(DEFAULT_SIGNATURE);
    if (redirectToLogin) {
      navigate('auth', 'login');
    }
  };

  const handleUpdateUser = (updatedUser: AuthUser) => {
    setUser(updatedUser);
    if (updatedUser.email) {
      const fullName = `${updatedUser.firstName} ${updatedUser.lastName}`.trim();
      void upsertUserProfileInDb({
        authUserId: updatedUser.id,
        email: updatedUser.email,
        fullName,
        username: updatedUser.username || updatedUser.email.split('@')[0] || 'user',
        accountType: updatedUser.accountType === 'company' ? 'company' : 'solo',
        companyName: updatedUser.workspaceName || '',
        planName: updatedUser.subscription?.planName,
        userSeatLimit:
          updatedUser.userSeatLimit ?? updatedUser.subscription?.userSeatLimit ?? 0,
      });
    }
  };

  const handleDeleteAccount = async () => {
    if (user?.email) {
      await deleteUserSignaturesFromDatabase(user.email);
    }
    await signOutSupabase();
    try {
      localStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setUser(null);
    setSavedSignatures(INITIAL_SAVED_SIGNATURES);
    setActiveConfig(DEFAULT_SIGNATURE);
    navigate('auth', 'login');
  };

  const handleSaveSignature = (sig: SignatureConfig) => {
    setSavedSignatures((prev) => {
      const exists = prev.some((item) => item.id === sig.id);
      if (exists) {
        return prev.map((item) =>
          item.id === sig.id
            ? { ...sig, name: `${sig.fullName} — ${sig.jobTitle}` }
            : item
        );
      }
      return [
        {
          ...sig,
          name: `${sig.fullName} — ${sig.jobTitle}`,
          views: sig.views || 1240,
          clicks: sig.clicks || 108,
        },
        ...prev,
      ];
    });
  };

  const handleCreateNew = () => {
    const newSig: SignatureConfig = {
      ...DEFAULT_SIGNATURE,
      id: `sig-${Date.now()}`,
      name: 'New Animated Signature',
      views: 0,
      clicks: 0,
      status: 'draft',
    };
    setActiveConfig(newSig);
    navigate('studio');
  };

  const handleEditSignature = (sig: SignatureConfig) => {
    setActiveConfig(sig);
    navigate('studio');
  };

  const handleDuplicateSignature = (sig: SignatureConfig) => {
    const copy: SignatureConfig = {
      ...sig,
      id: `sig-${Date.now()}`,
      name: `${sig.name} (Copy)`,
      updatedAt: 'Just now',
      status: 'draft',
    };
    setSavedSignatures((prev) => [copy, ...prev]);
  };

  const handleDeleteSignature = (id: string) => {
    setSavedSignatures((prev) => prev.filter((item) => item.id !== id));
  };

  const handleToggleStatus = (id: string) => {
    setSavedSignatures((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: item.status === 'draft' ? 'active' : 'draft' }
          : item
      )
    );
  };

  if (view === 'auth' || view === 'landing') {
    return (
      <AuthPage
        lang={lang}
        setLang={setLang}
        mode={authMode}
        setMode={(m) => {
          setAuthMode(m);
          setIsPasswordRecovery(false);
          window.history.replaceState(null, '', `#${m}`);
        }}
        theme={authTheme}
        setTheme={setAuthTheme}
        onBack={() => {
          setIsPasswordRecovery(false);
          navigate('auth', 'login');
        }}
        onAuthSuccess={handleAuthSuccess}
        isPasswordRecovery={isPasswordRecovery}
        inviteInfo={inviteInfo}
        onPasswordResetComplete={() => {
          setIsPasswordRecovery(false);
          navigate('dashboard');
        }}
      />
    );
  }

  if (view === 'dashboard') {
    return (
      <TeamDashboard
        lang={lang}
        setLang={setLang}
        theme={authTheme}
        setTheme={setAuthTheme}
        user={user}
        signatures={savedSignatures}
        activeConfig={activeConfig}
        setActiveConfig={setActiveConfig}
        onSaveSignature={handleSaveSignature}
        onCreateNew={() => {
          const newSig: SignatureConfig = {
            ...DEFAULT_SIGNATURE,
            id: `sig-${Date.now()}`,
            name: 'New Animated Signature',
            views: 0,
            clicks: 0,
            status: 'draft',
          };
          setActiveConfig(newSig);
        }}
        onDuplicateSignature={handleDuplicateSignature}
        onDeleteSignature={handleDeleteSignature}
        onToggleStatus={handleToggleStatus}
        onBackToLanding={() => navigate('dashboard')}
        onSignOut={() => {
          void handleSignOut(true);
        }}
        onUpdateUser={handleUpdateUser}
        onDeleteAccount={handleDeleteAccount}
        memberPolicy={memberPolicy}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFB] text-[#0B0D12]">
      <Navbar
        view={view}
        setView={(v) => navigate(v)}
        lang={lang}
        setLang={setLang}
        user={user}
        onOpenAuth={(m) => navigate('auth', m)}
        onSignOut={() => {
          void handleSignOut(true);
        }}
      />

      <main>
        {view === 'studio' && (
          <SignatureStudio
            lang={lang}
            config={activeConfig}
            setConfig={setActiveConfig}
            onSaveSignature={handleSaveSignature}
          />
        )}
      </main>
    </div>
  );
}
