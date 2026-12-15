import React from 'react';
import { Sparkles, LayoutDashboard, Sliders, Globe, ArrowUpRight, LogIn, LogOut } from 'lucide-react';
import type { AppView, AuthUser, Language } from '../types/signature';
import { getT } from '../data/i18n';

interface NavbarProps {
  view: AppView;
  setView: (v: AppView) => void;
  lang: Language;
  setLang: (l: Language) => void;
  user: AuthUser | null;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onSignOut: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  view,
  setView,
  lang,
  setLang,
  user,
  onOpenAuth,
  onSignOut,
}) => {
  const t = getT(lang);

  const scrollToSection = (id: string) => {
    if (view !== 'landing') {
      setView('landing');
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <button
          onClick={() => setView('landing')}
          className="group flex items-center gap-2.5 text-start focus:outline-none"
        >
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-slate-900 text-white shadow-sm shadow-indigo-500/30 transition-transform duration-300 group-hover:scale-105">
            <Sparkles className="h-4.5 w-4.5" />
            <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
              <span className="anim-live-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
            </span>
          </div>
          <div className="leading-tight">
            <span className="block text-[15px] font-extrabold tracking-tight text-slate-950">
              {t.brand}
            </span>
            <span className="block text-[11px] font-medium text-slate-500">{t.tagline}</span>
          </div>
        </button>

        {/* Center Nav */}
        <nav className="hidden items-center gap-1 md:flex">
          <button
            onClick={() => scrollToSection('features')}
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
          >
            {t.nav.features}
          </button>
          <button
            onClick={() => scrollToSection('templates')}
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
          >
            {t.nav.templates}
          </button>
          <button
            onClick={() => scrollToSection('pricing')}
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
          >
            {t.nav.pricing}
          </button>

          <div className="mx-2 h-4 w-px bg-slate-200" />

          <button
            onClick={() => setView('studio')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
              view === 'studio'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            {t.nav.studio}
          </button>
          <button
            onClick={() => setView('dashboard')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
              view === 'dashboard'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
            }`}
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            {t.nav.dashboard}
          </button>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            title="Switch Language"
          >
            <Globe className="h-3.5 w-3.5 text-indigo-600" />
            <span>{lang === 'en' ? 'العربية' : 'EN'}</span>
          </button>

          {user ? (
            <div className="flex items-center gap-1.5">
              <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 sm:inline-flex">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.firstName}
                    referrerPolicy="no-referrer"
                    className="h-5 w-5 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                    {user.firstName[0]?.toUpperCase() || 'U'}
                  </span>
                )}
                <span className="text-xs font-bold text-slate-800">{user.firstName}</span>
              </div>
              <button
                onClick={onSignOut}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-rose-50 hover:text-rose-600"
                title={t.nav.signOut}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.nav.signOut}</span>
              </button>
            </div>
          ) : (
            <button
              onClick={() => onOpenAuth('login')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 transition hover:border-purple-300 hover:bg-purple-50 hover:text-purple-700 sm:text-sm"
            >
              <LogIn className="h-3.5 w-3.5 text-purple-600" />
              <span>{t.nav.login}</span>
            </button>
          )}

          <button
            onClick={() => setView('studio')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-600 sm:text-sm"
          >
            <span>{t.nav.createFree}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Mobile quick view bar */}
      <div className="flex items-center justify-center gap-2 border-t border-slate-100 bg-slate-50/90 px-3 py-1.5 md:hidden">
        <button
          onClick={() => setView('landing')}
          className={`rounded-lg px-3 py-1 text-xs font-semibold ${
            view === 'landing' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          {lang === 'ar' ? 'الرئيسية' : 'Home'}
        </button>
        <button
          onClick={() => setView('studio')}
          className={`rounded-lg px-3 py-1 text-xs font-semibold ${
            view === 'studio' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          {t.nav.studio}
        </button>
        <button
          onClick={() => setView('dashboard')}
          className={`rounded-lg px-3 py-1 text-xs font-semibold ${
            view === 'dashboard' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          {t.nav.dashboard}
        </button>
      </div>
    </header>
  );
};
