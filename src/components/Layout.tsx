import { useState, type ReactNode } from 'react';
import {
  BookOpen,
  Cloud,
  CloudOff,
  Compass,
  Flame,
  Headphones,
  Library,
  Menu,
  Mic,
  Moon,
  PenTool,
  RotateCcw,
  Shield,
  Sparkles,
  Sun,
  Swords,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { RouteId } from '../types/domain';
import { useGame } from '../context/GameContext';
import { getLevelInfo } from '../lib/rpg';
import { isSupabaseConfigured } from '../lib/supabase';
import { ClassEmblem, GuildShieldLogo } from './BrandEmblem';

const NAV_ITEMS: { id: RouteId; label: string; group: 'core' | 'skills' | 'growth'; icon: typeof Compass }[] = [
  { id: 'home', label: 'Guild Hall', group: 'core', icon: Compass },
  { id: 'listening', label: 'Listening', group: 'skills', icon: Headphones },
  { id: 'speaking', label: 'Speaking', group: 'skills', icon: Mic },
  { id: 'reading', label: 'Reading', group: 'skills', icon: BookOpen },
  { id: 'writing', label: 'Writing', group: 'skills', icon: PenTool },
  { id: 'practice', label: 'Vocab & Grammar', group: 'skills', icon: Sparkles },
  { id: 'assessment', label: 'Placement & Boss', group: 'growth', icon: Swords },
  { id: 'vault', label: 'Mistake Vault', group: 'growth', icon: RotateCcw },
  { id: 'library', label: 'Library & Web', group: 'growth', icon: Library },
  { id: 'character', label: 'Character', group: 'growth', icon: User },
];

export function Layout({
  route,
  onNavigate,
  children,
}: {
  route: RouteId;
  onNavigate: (r: RouteId) => void;
  children: ReactNode;
}) {
  const { state, dueCardsCount, updateSettings } = useGame();
  const [mobileOpen, setMobileOpen] = useState(false);
  const lvl = getLevelInfo(state.character.totalXp);

  const handleNav = (id: RouteId) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col" style={{ background: 'var(--bg-sidebar)', color: 'var(--text-on-dark)' }}>
      <div className="flex items-center justify-between px-4 py-4">
        <button onClick={() => handleNav('home')} className="flex items-center gap-2.5 text-left">
          <GuildShieldLogo size={34} />
          <div>
            <div className="font-display text-base font-bold leading-tight tracking-wide">English Quest</div>
            <div className="text-[11px]" style={{ color: 'var(--text-on-dark-muted)' }}>
              Proficiency Guild
            </div>
          </div>
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 lg:hidden"
          aria-label="Close navigation"
          style={{ color: 'var(--text-on-dark-muted)' }}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Character Mini Badge */}
      <button
        onClick={() => handleNav('character')}
        className="mx-3 mb-3 flex items-center gap-3 rounded-xl p-2.5 text-left transition-colors"
        style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(217,164,65,0.28)' }}
      >
        <ClassEmblem classId={state.character.classId} size={40} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold">{state.character.name}</div>
          <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-on-dark-muted)' }}>
            <span>
              Lv.{lvl.level} {lvl.title}
            </span>
            <span className="font-mono-num flex items-center gap-1" style={{ color: '#f2c464' }}>
              <Flame className="h-3 w-3" /> {state.character.streakDays}d
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full" style={{ background: 'rgba(255,255,255,0.14)' }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${lvl.progressPct}%`, background: 'linear-gradient(90deg,#d9a441,#f2c464)' }}
            />
          </div>
        </div>
      </button>

      {/* Navigation */}
      <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-4" aria-label="Main navigation">
        {(['core', 'skills', 'growth'] as const).map((group) => (
          <div key={group}>
            <div
              className="mb-1 px-2.5 text-[10px] font-bold tracking-widest uppercase"
              style={{ color: 'var(--text-on-dark-muted)' }}
            >
              {group === 'core' ? 'Overview' : group === 'skills' ? '4-Skill Training' : 'Guild Archive'}
            </div>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNav(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors"
                    style={{
                      background: active ? 'rgba(217, 164, 65, 0.2)' : 'transparent',
                      color: active ? '#f6d586' : 'var(--text-on-dark)',
                      borderLeft: active ? '3px solid #d9a441' : '3px solid transparent',
                    }}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1 text-left">{item.label}</span>
                    {item.id === 'vault' && dueCardsCount > 0 && (
                      <span
                        className="font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                        style={{ background: '#d9a441', color: '#162436' }}
                      >
                        {dueCardsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom toggles */}
      <div
        className="flex items-center justify-between border-t px-4 py-3"
        style={{ borderColor: 'rgba(255,255,255,0.1)' }}
      >
        <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-on-dark-muted)' }}>
          <Shield className="h-3.5 w-3.5" style={{ color: '#d9a441' }} />
          <span>{state.character.estimatedCefr ? `CEFR ${state.character.estimatedCefr}` : 'Unranked'}</span>
          <span
            title={isSupabaseConfigured ? 'Cloud Sync available in Character page' : 'Local-first storage mode'}
            className="ml-1 inline-flex items-center opacity-80"
          >
            {isSupabaseConfigured ? <Cloud className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5" />}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => updateSettings({ soundEnabled: !state.settings.soundEnabled })}
            className="rounded-lg p-1.5 hover:bg-white/10"
            title={state.settings.soundEnabled ? 'Mute chimes' : 'Enable chimes'}
            aria-label={state.settings.soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          >
            {state.settings.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 opacity-60" />}
          </button>
          <button
            onClick={() => updateSettings({ theme: state.settings.theme === 'dark' ? 'light' : 'dark' })}
            className="rounded-lg p-1.5 hover:bg-white/10"
            title="Toggle Atlas / Lantern theme"
            aria-label="Toggle color theme"
          >
            {state.settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/55" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-50 h-full w-64 max-w-[82vw]">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-30 flex items-center justify-between border-b px-4 py-2.5 lg:hidden"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-1.5"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="font-display text-base font-bold">English Quest</div>
          <div className="font-mono-num flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: 'var(--accent-brass-soft)' }}>
            Lv.{lvl.level}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
