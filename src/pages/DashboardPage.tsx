import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  Headphones,
  Library,
  Mic,
  PenTool,
  RotateCcw,
  Sparkles,
  Swords,
} from 'lucide-react';
import type { RouteId } from '../types/domain';
import { useGame } from '../context/GameContext';
import { CHARACTER_CLASSES, ensureDailyQuests, getLevelInfo } from '../lib/rpg';
import { todayIsoDate, addDays } from '../lib/sm2';
import { ClassEmblem } from '../components/BrandEmblem';
import { SkillRadar } from '../components/SkillRadar';

export function DashboardPage({ onNavigate }: { onNavigate: (r: RouteId) => void }) {
  const { state, dueCardsCount, knowledge, claimDailyQuest } = useGame();
  const c = state.character;
  const lvl = getLevelInfo(c.totalXp);
  const classMeta = CHARACTER_CLASSES[c.classId];
  const daily = ensureDailyQuests(state.dailyQuests);
  const today = todayIsoDate();

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i - 6);
    const label = new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { weekday: 'narrow' });
    return { date: d, label, active: c.activeDates.includes(d) };
  });

  const skillCards: { id: RouteId; label: string; desc: string; count: string; color: string; bg: string; icon: typeof Headphones }[] = [
    {
      id: 'listening',
      label: 'Listening',
      desc: 'TTS accent/speed studio & transcript reveal',
      count: `${knowledge.listening.length} clips`,
      color: 'var(--accent-teal)',
      bg: 'var(--accent-teal-soft)',
      icon: Headphones,
    },
    {
      id: 'speaking',
      label: 'Speaking',
      desc: 'Shadowing, mic recording & fluency scoring',
      count: `${knowledge.speaking.length} drills`,
      color: 'var(--accent-crimson)',
      bg: 'var(--accent-crimson-soft)',
      icon: Mic,
    },
    {
      id: 'reading',
      label: 'Reading',
      desc: 'Timed passages & per-option rationales',
      count: `${knowledge.reading.length} passages`,
      color: 'var(--accent-sage)',
      bg: 'var(--accent-sage-soft)',
      icon: BookOpen,
    },
    {
      id: 'writing',
      label: 'Writing',
      desc: 'Live word count, connectors & rubric checks',
      count: `${knowledge.writing.length} prompts`,
      color: 'var(--accent-plum)',
      bg: 'var(--accent-plum-soft)',
      icon: PenTool,
    },
  ];

  const accuracyPct = c.totalAnswers > 0 ? Math.round((c.correctAnswers / c.totalAnswers) * 100) : null;

  return (
    <div className="animate-fade-up space-y-6">
      {/* Hero Banner */}
      <section
        className="guild-card-brass overflow-hidden p-6"
        style={{
          background:
            'linear-gradient(125deg, var(--bg-surface) 0%, var(--bg-surface) 58%, var(--accent-brass-soft) 100%)',
        }}
      >
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <ClassEmblem classId={c.classId} size={74} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="font-mono-num rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider"
                  style={{ background: 'var(--bg-sidebar)', color: '#f6d586' }}
                >
                  Lv.{lvl.level} · {lvl.title}
                </span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  style={{ background: 'var(--bg-surface-muted)', color: 'var(--text-secondary)' }}
                >
                  {classMeta.name}
                </span>
                <span
                  className="font-mono-num rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                  style={{ background: 'var(--accent-sage-soft)', color: 'var(--accent-sage)' }}
                >
                  {c.estimatedCefr ? `CEFR ${c.estimatedCefr}` : 'Unplaced'}
                </span>
              </div>
              <h1 className="font-display mt-1.5 text-2xl font-bold sm:text-3xl">
                Welcome back, {c.name}
              </h1>
              <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
                {classMeta.bonusLabel} · <strong className="font-mono-num">{c.totalXp}</strong> total EXP
              </p>
              <div className="mt-3 max-w-sm">
                <div className="flex justify-between text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                  <span>Level {lvl.level} Progress</span>
                  <span className="font-mono-num">
                    {lvl.currentLevelXp} / {lvl.xpForNextLevel} EXP
                  </span>
                </div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full" style={{ background: 'var(--bg-surface-muted)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${lvl.progressPct}%`,
                      background: 'linear-gradient(90deg, var(--accent-brass), var(--accent-brass-bright))',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button onClick={() => onNavigate('assessment')} className="guild-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm">
              <Swords className="h-4 w-4" />
              {c.estimatedCefr ? 'Challenge Boss' : 'Placement Test'}
            </button>
            <button onClick={() => onNavigate('vault')} className="guild-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm">
              <RotateCcw className="h-4 w-4" />
              Review Vault ({dueCardsCount})
            </button>
          </div>
        </div>
      </section>

      {/* Main Grid: Skill Radar + Daily Quests */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="guild-card p-5 lg:col-span-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">6-Stat Skill Radar</h2>
            <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              {accuracyPct !== null ? `${accuracyPct}% accuracy` : 'Start training'}
            </span>
          </div>
          <SkillRadar stats={c.stats} size={276} />
          <div className="mt-3 grid grid-cols-3 gap-2 border-t pt-3 text-center" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <div className="font-mono-num text-lg font-bold">{c.sessionsCompleted}</div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Sessions</div>
            </div>
            <div>
              <div className="font-mono-num text-lg font-bold">{c.bossWins}</div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Bosses Won</div>
            </div>
            <div>
              <div className="font-mono-num text-lg font-bold">{c.unlockedBadges.length}</div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Badges</div>
            </div>
          </div>
        </section>

        <section className="guild-card flex flex-col justify-between p-5 lg:col-span-7">
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold">Daily Guild Quests</h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Complete quests today to claim bonus EXP and keep your streak burning.
                </p>
              </div>
              <div className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold" style={{ background: 'var(--accent-crimson-soft)', color: 'var(--accent-crimson)' }}>
                <Flame className="h-3.5 w-3.5" />
                {c.streakDays}-day streak
              </div>
            </div>

            <div className="space-y-3">
              {daily.quests.map((q) => {
                const done = q.progress >= q.target;
                const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
                return (
                  <div
                    key={q.id}
                    className="flex flex-col gap-2 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    style={{
                      borderColor: done && !q.claimed ? 'var(--accent-brass)' : 'var(--border-subtle)',
                      background: q.claimed ? 'var(--bg-surface-muted)' : 'transparent',
                    }}
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        {q.claimed ? (
                          <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--accent-sage)' }} />
                        ) : (
                          <Sparkles className="h-4 w-4" style={{ color: 'var(--accent-brass)' }} />
                        )}
                        <span className="text-sm font-bold">{q.title}</span>
                        <span className="font-mono-num text-[11px] font-semibold" style={{ color: 'var(--accent-brass)' }}>
                          +{q.xpReward} EXP
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {q.description}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: 'var(--bg-surface-muted)' }}>
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${pct}%`, background: done ? 'var(--accent-sage)' : 'var(--accent-brass)' }}
                          />
                        </div>
                        <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {q.progress}/{q.target}
                        </span>
                      </div>
                    </div>

                    {done && !q.claimed ? (
                      <button
                        onClick={() => claimDailyQuest(q.id)}
                        className="guild-btn-primary shrink-0 px-3.5 py-1.5 text-xs"
                      >
                        Claim
                      </button>
                    ) : q.claimed ? (
                      <span className="text-xs font-bold" style={{ color: 'var(--accent-sage)' }}>
                        Claimed
                      </span>
                    ) : (
                      <button
                        onClick={() =>
                          onNavigate(
                            q.skill === 'listening'
                              ? 'listening'
                              : q.skill === 'speaking'
                                ? 'speaking'
                                : q.skill === 'vocab'
                                  ? 'practice'
                                  : 'reading',
                          )
                        }
                        className="guild-btn-secondary shrink-0 px-3 py-1.5 text-xs"
                      >
                        Go
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 7-day Streak Strip */}
          <div className="mt-5 flex items-center justify-between border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
            <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              Last 7 days (Best: <span className="font-mono-num">{c.bestStreak}d</span>)
            </span>
            <div className="flex items-center gap-1.5">
              {weekDays.map((wd) => (
                <div
                  key={wd.date}
                  title={wd.date}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[11px] font-bold"
                  style={{
                    background: wd.active ? 'var(--accent-brass)' : 'var(--bg-surface-muted)',
                    color: wd.active ? '#162436' : 'var(--text-muted)',
                  }}
                >
                  {wd.label}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* 4-Skill Launch Grid */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">4-Skill Training Halls</h2>
          <button onClick={() => onNavigate('library')} className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--accent-navy)' }}>
            <Library className="h-3.5 w-3.5" /> Find More Knowledge
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {skillCards.map((sc) => {
            const Icon = sc.icon;
            return (
              <button
                key={sc.id}
                onClick={() => onNavigate(sc.id)}
                className="guild-card group flex flex-col justify-between p-4 text-left transition-transform hover:-translate-y-0.5"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: sc.bg, color: sc.color }}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono-num text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      {sc.count}
                    </span>
                  </div>
                  <h3 className="font-display mt-3 text-lg font-bold">{sc.label}</h3>
                  <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {sc.desc}
                  </p>
                </div>
                <div className="mt-3 inline-flex items-center gap-1 text-xs font-bold" style={{ color: sc.color }}>
                  Enter Hall <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Activity */}
      <section className="guild-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Recent Guild Log</h2>
          <button onClick={() => onNavigate('character')} className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            <Award className="h-3.5 w-3.5" /> View Badges
          </button>
        </div>
        {state.history.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            No quests recorded yet. Try the Placement Test or complete a Listening clip to begin your log!
          </p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {state.history.slice(0, 5).map((item) => (
              <div key={item.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <span className="font-semibold">{item.label}</span>
                  <span className="ml-2 text-xs uppercase" style={{ color: 'var(--text-muted)' }}>
                    {item.skill}
                  </span>
                </div>
                <span className="font-mono-num text-xs font-bold" style={{ color: 'var(--accent-brass)' }}>
                  +{item.xp} EXP
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
