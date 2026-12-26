import { Award, Sparkles, X } from 'lucide-react';
import type { LevelUpEvent } from '../types/domain';
import { BADGE_DEFINITIONS } from '../lib/rpg';

export function LevelUpModal({
  event,
  onClose,
}: {
  event: LevelUpEvent | null;
  onClose: () => void;
}) {
  if (!event) return null;

  const badgeLabels = event.newBadges
    .map((id) => BADGE_DEFINITIONS.find((b) => b.id === id))
    .filter((b): b is NonNullable<typeof b> => Boolean(b));

  const leveledUp = event.newLevel > event.oldLevel;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(11, 16, 24, 0.72)', backdropFilter: 'blur(4px)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="levelup-title"
    >
      <div className="guild-card-brass animate-pop relative w-full max-w-md p-6 text-center">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 rounded-lg p-1.5"
          style={{ color: 'var(--text-muted)' }}
          aria-label="Close celebration dialog"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full" style={{ background: 'var(--accent-brass-soft)' }}>
          {leveledUp ? (
            <Sparkles className="h-8 w-8" style={{ color: 'var(--accent-brass)' }} />
          ) : (
            <Award className="h-8 w-8" style={{ color: 'var(--accent-brass)' }} />
          )}
        </div>

        <p className="text-xs font-bold tracking-widest uppercase" style={{ color: 'var(--accent-brass)' }}>
          {leveledUp ? 'Rank Ascended' : 'Badge Unlocked'}
        </p>
        <h2 id="levelup-title" className="font-display mt-1 text-3xl font-bold">
          {leveledUp ? `Level ${event.newLevel}!` : 'Achievement Earned'}
        </h2>
        {leveledUp && (
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            You earned the title <strong>{event.newTitle}</strong>.
          </p>
        )}

        {badgeLabels.length > 0 && (
          <div className="mt-4 space-y-2 text-left">
            {badgeLabels.map((b) => (
              <div
                key={b.id}
                className="flex items-center gap-3 rounded-xl px-3.5 py-2.5"
                style={{ background: 'var(--bg-surface-muted)' }}
              >
                <Award className="h-5 w-5 shrink-0" style={{ color: 'var(--accent-brass)' }} />
                <div>
                  <div className="text-sm font-bold">{b.title}</div>
                  <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {b.description}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <button onClick={onClose} className="guild-btn-primary mt-6 w-full py-2.5 text-sm">
          Continue Quest
        </button>
      </div>
    </div>
  );
}
