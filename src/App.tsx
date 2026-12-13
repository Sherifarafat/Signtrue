import React, { useEffect, useState } from 'react';
import type {
  AppView,
  AuthMode,
  AuthUser,
  Language,
  SignatureConfig,
  TemplateId,
  ThemeMode,
} from './types/signature';
import { DEFAULT_SIGNATURE, INITIAL_SAVED_SIGNATURES } from './data/presets';
import { Navbar } from './components/Navbar';
import { LandingPage } from './components/LandingPage';
import { SignatureStudio } from './components/SignatureStudio';
import { TeamDashboard } from './components/TeamDashboard';
import { AuthPage } from './components/AuthPage';
import { loadSignatureFromDatabase } from './utils/supabaseDb';

const STORAGE_KEY = 'custom_esignature_saved_v1';
const USER_STORAGE_KEY = 'custom_esignature_user_v1';

function getInitialRoute(): { view: AppView; authMode: AuthMode } {
  const hash = window.location.hash.replace('#', '').toLowerCase();
  if (hash === 'login') return { view: 'auth', authMode: 'login' };
  if (hash === 'signup') return { view: 'auth', authMode: 'signup' };
  if (hash === 'studio') return { view: 'studio', authMode: 'signup' };
  if (hash === 'dashboard') return { view: 'dashboard', authMode: 'signup' };
  return { view: 'landing', authMode: 'signup' };
}

export default function App() {
  const initialRoute = getInitialRoute();
  const [view, setView] = useState<AppView>(initialRoute.view);
  const [authMode, setAuthMode] = useState<AuthMode>(initialRoute.authMode);
  const [authTheme, setAuthTheme] = useState<ThemeMode>('dark');
  const [lang, setLang] = useState<Language>('en');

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
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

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

  // Auto-load saved signature from Supabase Database for the logged-in user
  useEffect(() => {
    const emailToLoad = user?.email || activeConfig.email;
    if (!emailToLoad) return;
    let cancelled = false;
    loadSignatureFromDatabase(emailToLoad).then((remote) => {
      if (!cancelled && remote) {
        setActiveConfig((prev) => ({
          ...prev,
          ...remote,
        }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user?.email]);

  const navigate = (nextView: AppView, nextAuthMode?: AuthMode) => {
    setView(nextView);
    if (nextAuthMode) setAuthMode(nextAuthMode);
    if (nextView === 'auth') {
      window.history.replaceState(null, '', `#${nextAuthMode || authMode}`);
    } else if (nextView === 'landing') {
      window.history.replaceState(null, '', '#');
    } else {
      window.history.replaceState(null, '', `#${nextView}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenTemplateInStudio = (
    template: TemplateId,
    overrides?: Partial<SignatureConfig>
  ) => {
    setActiveConfig((prev) => ({
      ...prev,
      ...overrides,
      template,
    }));
    navigate('studio');
  };

  const handleAuthSuccess = (loggedInUser: AuthUser) => {
    setUser(loggedInUser);
    const fullName = `${loggedInUser.firstName} ${loggedInUser.lastName}`.trim();
    setActiveConfig((prev) => ({
      ...prev,
      fullName: fullName || prev.fullName,
      email: loggedInUser.email || prev.email,
      company: loggedInUser.workspaceName || prev.company,
      jobTitle: loggedInUser.role || prev.jobTitle,
      signOffText: `Best regards, ${loggedInUser.firstName}`,
    }));
    navigate('dashboard');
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

  if (view === 'auth') {
    return (
      <AuthPage
        lang={lang}
        setLang={setLang}
        mode={authMode}
        setMode={(m) => {
          setAuthMode(m);
          window.history.replaceState(null, '', `#${m}`);
        }}
        theme={authTheme}
        setTheme={setAuthTheme}
        onBack={() => navigate('landing')}
        onAuthSuccess={handleAuthSuccess}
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
        onBackToLanding={() => navigate('landing')}
        onSignOut={() => {
          setUser(null);
          navigate('auth', 'login');
        }}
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
        onSignOut={() => setUser(null)}
      />

      <main>
        {view === 'landing' && (
          <LandingPage
            lang={lang}
            setView={(v) => navigate(v)}
            onOpenTemplateInStudio={handleOpenTemplateInStudio}
          />
        )}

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
