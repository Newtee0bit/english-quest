import { useState } from 'react';
import { Award, Lock, RotateCcw, Save } from 'lucide-react';
import type { CharacterClassId, SkillKey } from '../types/domain';
import { useGame } from '../context/GameContext';
import {
  BADGE_DEFINITIONS,
  CHARACTER_CLASSES,
  getLevelInfo,
  SKILL_COLORS,
  SKILL_LABELS,
} from '../lib/rpg';
import { ClassEmblem } from '../components/BrandEmblem';
import { CloudSyncPanel } from '../components/CloudSyncPanel';

export function CharacterPage() {
  const { state, updateCharacter, resetAllProgress } = useGame();
  const c = state.character;
  const lvl = getLevelInfo(c.totalXp);
  const [nameInput, setNameInput] = useState(c.name);
  const [savedToast, setSavedToast] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSaveName = () => {
    updateCharacter({ name: nameInput });
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1800);
  };

  return (
    <div className="animate-fade-up space-y-6">
      <div>
        <span className="text-xs font-bold tracking-widest uppercase" style={{ color: 'var(--accent-brass)' }}>
          Guild Profile
        </span>
        <h1 className="font-display text-3xl font-bold">Character & Achievements</h1>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Customize your adventurer identity, choose a class bonus that matches your study goal, and track unlocked badges.
        </p>
      </div>

      {/* Identity Card */}
      <section className="guild-card-brass p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <ClassEmblem classId={c.classId} size={88} />
          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-num rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: 'var(--bg-sidebar)', color: '#f6d586' }}>
                Level {lvl.level} · {lvl.title}
              </span>
              <span className="font-mono-num text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                {c.totalXp} EXP total
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                aria-label="Character name"
                className="rounded-xl border px-3 py-2 text-sm font-semibold"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
              <button onClick={handleSaveName} className="guild-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs">
                <Save className="h-3.5 w-3.5" /> Save Name
              </button>
              {savedToast && <span className="self-center text-xs font-semibold" style={{ color: 'var(--accent-sage)' }}>Saved!</span>}
            </div>
          </div>
        </div>

        {/* Class Picker */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.keys(CHARACTER_CLASSES) as CharacterClassId[]).map((cid) => {
            const meta = CHARACTER_CLASSES[cid];
            const active = c.classId === cid;
            return (
              <button
                key={cid}
                onClick={() => updateCharacter({ classId: cid })}
                className="rounded-xl border p-3.5 text-left transition-all"
                style={{
                  borderColor: active ? 'var(--accent-brass)' : 'var(--border-subtle)',
                  background: active ? 'var(--accent-brass-soft)' : 'var(--bg-surface-muted)',
                }}
              >
                <div className="flex items-center gap-2.5">
                  <ClassEmblem classId={cid} size={34} />
                  <span className="font-display text-base font-bold">{meta.name}</span>
                </div>
                <p className="mt-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {meta.tagline}
                </p>
                <div className="mt-2 text-[11px] font-bold" style={{ color: meta.color }}>
                  {meta.bonusLabel}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Stat Bars */}
      <section className="guild-card p-5">
        <h2 className="font-display text-lg font-bold">Proficiency Attributes</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {(Object.keys(c.stats) as SkillKey[]).map((key) => (
            <div key={key}>
              <div className="flex justify-between text-xs font-bold">
                <span>{SKILL_LABELS[key]}</span>
                <span className="font-mono-num">{c.stats[key]}/100</span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full" style={{ background: 'var(--bg-surface-muted)' }}>
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${c.stats[key]}%`, background: SKILL_COLORS[key] }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Badges */}
      <section className="guild-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Achievements ({c.unlockedBadges.length}/{BADGE_DEFINITIONS.length})</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {BADGE_DEFINITIONS.map((b) => {
            const unlocked = c.unlockedBadges.includes(b.id);
            return (
              <div
                key={b.id}
                className="flex items-start gap-3 rounded-xl border p-3.5"
                style={{
                  borderColor: unlocked ? 'var(--accent-brass)' : 'var(--border-subtle)',
                  background: unlocked ? 'var(--accent-brass-soft)' : 'var(--bg-surface-muted)',
                  opacity: unlocked ? 1 : 0.7,
                }}
              >
                {unlocked ? (
                  <Award className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--accent-brass)' }} />
                ) : (
                  <Lock className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                )}
                <div>
                  <div className="text-sm font-bold">{b.title}</div>
                  <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{b.description}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Cloud Sync */}
      <CloudSyncPanel />

      {/* Danger Zone */}
      <section className="guild-card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <div className="text-sm font-bold">Reset Local Progress</div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Export a JSON backup from Library first if you want to keep your history.
          </div>
        </div>
        {!confirmReset ? (
          <button onClick={() => setConfirmReset(true)} className="guild-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs" style={{ color: 'var(--accent-crimson)' }}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset Progress
          </button>
        ) : (
          <div className="flex gap-2">
            <button onClick={() => setConfirmReset(false)} className="guild-btn-secondary px-3 py-1.5 text-xs">
              Cancel
            </button>
            <button
              onClick={() => {
                resetAllProgress();
                setConfirmReset(false);
              }}
              className="rounded-xl px-3 py-1.5 text-xs font-bold text-white"
              style={{ background: 'var(--accent-crimson)' }}
            >
              Confirm Reset
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
