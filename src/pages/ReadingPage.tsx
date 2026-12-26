import { useEffect, useMemo, useState } from 'react';
import { BookmarkPlus, CheckCircle2, Clock, RotateCcw, XCircle } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { playSfx } from '../lib/soundFx';

export function ReadingPage() {
  const { knowledge, state, awardReward, addMistakeCard, addVocabCard } = useGame();
  const [selectedId, setSelectedId] = useState(knowledge.reading[0]?.id ?? '');
  const [activeVocab, setActiveVocab] = useState<{ word: string; definition: string } | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [savedWords, setSavedWords] = useState<string[]>([]);

  const passage = useMemo(
    () => knowledge.reading.find((p) => p.id === selectedId) ?? knowledge.reading[0],
    [knowledge.reading, selectedId],
  );

  useEffect(() => {
    if (submitted) return;
    const id = window.setInterval(() => setSecondsElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [selectedId, submitted]);

  const selectPassage = (id: string) => {
    setSelectedId(id);
    setActiveVocab(null);
    setAnswers({});
    setSubmitted(false);
    setSecondsElapsed(0);
  };

  const renderHighlightedParagraph = (paragraph: string) => {
    if (!passage || passage.targetVocab.length === 0) return paragraph;
    const vocabMap = new Map(passage.targetVocab.map((v) => [v.word.toLowerCase(), v]));
    const escaped = passage.targetVocab.map((v) => v.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`\\b(${escaped.join('|')})\\b`, 'gi');
    const parts = paragraph.split(regex);
    return parts.map((part, idx) => {
      const hit = vocabMap.get(part.toLowerCase());
      if (!hit) return <span key={idx}>{part}</span>;
      return (
        <button
          key={idx}
          type="button"
          onClick={() => setActiveVocab(hit)}
          className="mx-0.5 inline rounded px-1 py-0.2 font-semibold underline decoration-dotted underline-offset-4 transition-colors"
          style={{ background: 'var(--accent-brass-soft)', color: 'var(--text-primary)' }}
        >
          {part}
        </button>
      );
    });
  };

  const handleSubmit = () => {
    if (!passage || submitted) return;
    setSubmitted(true);
    let correct = 0;
    for (const q of passage.questions) {
      if (answers[q.id] === q.correctIndex) {
        correct += 1;
      } else {
        addMistakeCard({
          id: `mistake-r-${passage.id}-${q.id}`,
          skill: 'reading',
          front: `[Reading] ${q.question}`,
          back: `${q.options[q.correctIndex]} — ${q.optionExplanations[q.correctIndex] || ''}`,
          context: passage.title,
          cefr: passage.cefr,
        });
      }
    }
    playSfx(correct === passage.questions.length ? 'correct' : 'wrong', state.settings.soundEnabled);
    awardReward({
      skill: 'reading',
      xp: 30 + correct * 20,
      label: `Reading: ${passage.title} (${correct}/${passage.questions.length})`,
      statDelta: correct > 0 ? correct * 2 + 1 : 1,
      correct,
      total: passage.questions.length,
      incrementCounter: 'reading',
      advanceQuestSkill: 'reading',
    });
  };

  if (!passage) return null;

  const mm = String(Math.floor(secondsElapsed / 60)).padStart(2, '0');
  const ss = String(secondsElapsed % 60).padStart(2, '0');

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="text-xs font-bold tracking-widest uppercase" style={{ color: 'var(--accent-sage)' }}>
            Reading Studio
          </span>
          <h1 className="font-display text-3xl font-bold">Passages & Inference</h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Click highlighted vocabulary to inspect definitions, save words straight to your Vault, and review per-option explanations.
          </p>
        </div>
        <div className="guild-card font-mono-num inline-flex items-center gap-2 px-3.5 py-2 text-sm font-bold">
          <Clock className="h-4 w-4" style={{ color: 'var(--accent-sage)' }} />
          {mm}:{ss} <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>/ {passage.recommendedMinutes}m</span>
        </div>
      </div>

      {/* Selector */}
      <div className="flex flex-wrap gap-2">
        {knowledge.reading.map((p) => {
          const active = p.id === passage.id;
          return (
            <button
              key={p.id}
              onClick={() => selectPassage(p.id)}
              className="guild-card px-3.5 py-2 text-left text-xs font-bold"
              style={{
                borderColor: active ? 'var(--accent-sage)' : 'var(--border-subtle)',
                background: active ? 'var(--accent-sage-soft)' : 'var(--bg-surface)',
              }}
            >
              <span className="font-mono-num mr-2" style={{ color: 'var(--accent-sage)' }}>{p.cefr}</span>
              {p.title}
              {p.source === 'web' && (
                <span className="ml-2 rounded px-1.5 py-0.5 text-[10px]" style={{ background: 'var(--accent-teal-soft)', color: 'var(--accent-teal)' }}>
                  WEB
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Passage Column */}
        <article className="guild-card-brass p-6 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono-num rounded-full px-2.5 py-0.5 font-bold" style={{ background: 'var(--accent-sage-soft)', color: 'var(--accent-sage)' }}>
              CEFR {passage.cefr}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>{passage.category}</span>
          </div>
          <h2 className="font-display text-2xl font-bold">{passage.title}</h2>
          <div className="font-display mt-4 space-y-4 text-[16px] leading-8">
            {passage.text.split(/\n\s*\n/).map((para, i) => (
              <p key={i}>{renderHighlightedParagraph(para)}</p>
            ))}
          </div>

          {/* Interactive Vocab Inspector */}
          <div className="mt-6 rounded-xl border p-4" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface-muted)' }}>
            {activeVocab ? (
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-bold">{activeVocab.word}</div>
                  <div className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {activeVocab.definition}
                  </div>
                </div>
                <button
                  onClick={() => {
                    addVocabCard({
                      id: `r-vocab-${activeVocab.word}`,
                      word: activeVocab.word,
                      pos: 'vocab',
                      cefr: passage.cefr,
                      definition: activeVocab.definition,
                      example: `Encountered in "${passage.title}".`,
                    });
                    setSavedWords((prev) => [...new Set([...prev, activeVocab.word])]);
                  }}
                  className="guild-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  {savedWords.includes(activeVocab.word) ? 'Saved to Vault' : 'Add to Vault'}
                </button>
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Click any highlighted word in the passage above to see its definition and save it to your spaced-repetition Vault.
              </p>
            )}
          </div>
        </article>

        {/* Questions Column */}
        <section className="space-y-4 lg:col-span-5">
          {passage.questions.map((q, qi) => {
            const picked = answers[q.id];
            return (
              <div key={q.id} className="guild-card p-4">
                <div className="mb-1 text-[10px] font-bold tracking-wider uppercase" style={{ color: 'var(--accent-sage)' }}>
                  {q.type}
                </div>
                <div className="text-sm font-bold">
                  {qi + 1}. {q.question}
                </div>
                <div className="mt-3 space-y-2">
                  {q.options.map((opt, oi) => {
                    const selected = picked === oi;
                    let bg = 'var(--bg-surface-muted)';
                    let border = 'var(--border-subtle)';
                    if (submitted) {
                      if (oi === q.correctIndex) {
                        bg = 'var(--accent-sage-soft)';
                        border = 'var(--accent-sage)';
                      } else if (selected) {
                        bg = 'var(--accent-crimson-soft)';
                        border = 'var(--accent-crimson)';
                      }
                    } else if (selected) {
                      bg = 'var(--accent-brass-soft)';
                      border = 'var(--accent-brass)';
                    }
                    return (
                      <div key={oi}>
                        <button
                          disabled={submitted}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                          className="flex w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left text-xs"
                          style={{ background: bg, borderColor: border }}
                        >
                          <span className="font-mono-num font-bold">{String.fromCharCode(65 + oi)}.</span>
                          <span className="flex-1">{opt}</span>
                          {submitted && oi === q.correctIndex && <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-sage)' }} />}
                          {submitted && selected && oi !== q.correctIndex && <XCircle className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-crimson)' }} />}
                        </button>
                        {submitted && (oi === q.correctIndex || selected) && q.optionExplanations[oi] && (
                          <div className="mt-1 px-2 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                            {q.optionExplanations[oi]}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {!submitted ? (
            <button
              onClick={handleSubmit}
              disabled={Object.keys(answers).length < passage.questions.length}
              className="guild-btn-primary w-full py-2.5 text-sm"
            >
              Check Answers & Explanations
            </button>
          ) : (
            <button onClick={() => selectPassage(passage.id)} className="guild-btn-secondary inline-flex w-full items-center justify-center gap-2 py-2.5 text-sm">
              <RotateCcw className="h-4 w-4" /> Read Again
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
