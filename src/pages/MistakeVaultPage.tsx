import { useMemo, useState } from 'react';
import { CheckCircle2, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { isCardDue, previewIntervals, type ReviewRating } from '../lib/sm2';
import { playSfx } from '../lib/soundFx';

export function MistakeVaultPage() {
  const { state, reviewCard, deleteCard, addMistakeCard } = useGame();
  const [filter, setFilter] = useState<'due' | 'all' | 'mistake' | 'vocab'>('due');
  const [revealed, setRevealed] = useState(false);
  const [frontInput, setFrontInput] = useState('');
  const [backInput, setBackInput] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const visibleCards = useMemo(() => {
    if (filter === 'due') return state.cards.filter((c) => isCardDue(c));
    if (filter === 'mistake') return state.cards.filter((c) => c.kind === 'mistake');
    if (filter === 'vocab') return state.cards.filter((c) => c.kind === 'vocab');
    return state.cards;
  }, [state.cards, filter]);

  const activeCard = filter === 'due' ? visibleCards[0] : null;
  const intervals = activeCard ? previewIntervals(activeCard) : null;

  const handleRate = (rating: ReviewRating) => {
    if (!activeCard) return;
    reviewCard(activeCard.id, rating);
    playSfx(rating >= 3 ? 'correct' : 'xp', state.settings.soundEnabled);
    setRevealed(false);
  };

  const handleCreateCustom = () => {
    if (!frontInput.trim() || !backInput.trim()) return;
    addMistakeCard({
      id: `custom-${Date.now()}`,
      skill: 'vocab',
      front: frontInput.trim(),
      back: backInput.trim(),
      context: 'Personal note',
    });
    setFrontInput('');
    setBackInput('');
    setShowAdd(false);
  };

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="text-xs font-bold tracking-widest uppercase" style={{ color: 'var(--accent-brass)' }}>
            SM-2 Spaced Repetition
          </span>
          <h1 className="font-display text-3xl font-bold">Mistake & Vocab Vault</h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Missed quiz questions and saved words return right before you forget them.
          </p>
        </div>
        <button onClick={() => setShowAdd((v) => !v)} className="guild-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs">
          <Plus className="h-4 w-4" /> Add Card
        </button>
      </div>

      {showAdd && (
        <div className="guild-card grid gap-3 p-4 sm:grid-cols-2">
          <input
            value={frontInput}
            onChange={(e) => setFrontInput(e.target.value)}
            placeholder="Front (word, phrase, or question)..."
            className="rounded-xl border px-3 py-2 text-sm"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
          <input
            value={backInput}
            onChange={(e) => setBackInput(e.target.value)}
            placeholder="Back (definition, rule, or answer)..."
            className="rounded-xl border px-3 py-2 text-sm"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
          <div className="sm:col-span-2 flex justify-end">
            <button onClick={handleCreateCustom} className="guild-btn-primary px-4 py-2 text-xs">
              Save to Vault
            </button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['due', `Due Today (${state.cards.filter((c) => isCardDue(c)).length})`],
            ['all', `All (${state.cards.length})`],
            ['mistake', `Mistakes (${state.cards.filter((c) => c.kind === 'mistake').length})`],
            ['vocab', `Vocab (${state.cards.filter((c) => c.kind === 'vocab').length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => {
              setFilter(id);
              setRevealed(false);
            }}
            className={filter === id ? 'guild-btn-primary px-3.5 py-1.5 text-xs' : 'guild-btn-secondary px-3.5 py-1.5 text-xs'}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Review Mode */}
      {filter === 'due' && (
        activeCard ? (
          <div className="mx-auto max-w-xl space-y-4">
            <div className="guild-card-brass p-6">
              <div className="flex items-center justify-between text-xs">
                <span className="rounded-full px-2.5 py-0.5 font-bold uppercase" style={{ background: activeCard.kind === 'mistake' ? 'var(--accent-crimson-soft)' : 'var(--accent-teal-soft)', color: activeCard.kind === 'mistake' ? 'var(--accent-crimson)' : 'var(--accent-teal)' }}>
                  {activeCard.kind} · {activeCard.skill}
                </span>
                <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                  Ease {activeCard.easeFactor.toFixed(2)} · Rep {activeCard.repetitions}
                </span>
              </div>

              <div className="my-6 text-center">
                <div className="font-display text-2xl font-bold">{activeCard.front}</div>
                {activeCard.context && (
                  <div className="mt-2 text-xs italic" style={{ color: 'var(--text-muted)' }}>
                    {activeCard.context}
                  </div>
                )}
              </div>

              {revealed ? (
                <div className="rounded-xl p-4 text-sm" style={{ background: 'var(--bg-surface-muted)' }}>
                  {activeCard.back}
                </div>
              ) : (
                <button onClick={() => setRevealed(true)} className="guild-btn-primary w-full py-2.5 text-sm">
                  Reveal Answer
                </button>
              )}
            </div>

            {revealed && intervals && (
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    [1, 'Again', 'var(--accent-crimson)', 'var(--accent-crimson-soft)'],
                    [2, 'Hard', 'var(--accent-brass)', 'var(--accent-brass-soft)'],
                    [3, 'Good', 'var(--accent-sage)', 'var(--accent-sage-soft)'],
                    [4, 'Easy', 'var(--accent-teal)', 'var(--accent-teal-soft)'],
                  ] as const
                ).map(([rating, label, color, bg]) => (
                  <button
                    key={rating}
                    onClick={() => handleRate(rating)}
                    className="rounded-xl border px-2 py-2.5 text-center text-xs font-bold"
                    style={{ background: bg, borderColor: color, color }}
                  >
                    <div>{label}</div>
                    <div className="font-mono-num mt-0.5 text-[10px] opacity-85">{intervals[rating]}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="guild-card p-8 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10" style={{ color: 'var(--accent-sage)' }} />
            <h2 className="font-display mt-3 text-xl font-bold">Vault Cleared for Today!</h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              Zero due cards remaining. Complete more drills or look up new web words to expand your queue.
            </p>
          </div>
        )
      )}

      {/* List Mode */}
      {filter !== 'due' && (
        <div className="grid gap-3 md:grid-cols-2">
          {visibleCards.map((c) => (
            <div key={c.id} className="guild-card flex flex-col justify-between p-4">
              <div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold uppercase" style={{ color: c.kind === 'mistake' ? 'var(--accent-crimson)' : 'var(--accent-teal)' }}>
                    {c.kind} · {c.skill}
                  </span>
                  <span className="font-mono-num flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                    <RotateCcw className="h-3 w-3" /> Due {c.dueDate}
                  </span>
                </div>
                <div className="mt-2 text-sm font-bold">{c.front}</div>
                <div className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>{c.back}</div>
              </div>
              <div className="mt-3 flex justify-end">
                <button
                  onClick={() => deleteCard(c.id)}
                  className="inline-flex items-center gap-1 text-xs"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
