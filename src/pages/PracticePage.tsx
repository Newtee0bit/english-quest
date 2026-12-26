import { useMemo, useState } from 'react';
import { BookmarkPlus, CheckCircle2, RotateCcw, Sparkles, Volume2, XCircle } from 'lucide-react';
import type { CEFRLevel } from '../types/domain';
import { useGame } from '../context/GameContext';
import { playSfx } from '../lib/soundFx';

export function PracticePage() {
  const { knowledge, state, awardReward, addVocabCard, addMistakeCard } = useGame();
  const [tab, setTab] = useState<'vocab' | 'grammar'>('vocab');
  const [cefrFilter, setCefrFilter] = useState<'ALL' | CEFRLevel>('ALL');
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [savedWords, setSavedWords] = useState<string[]>([]);

  const [grammarIdx, setGrammarIdx] = useState(0);
  const [pickedOption, setPickedOption] = useState<number | null>(null);

  const filteredVocab = useMemo(
    () => (cefrFilter === 'ALL' ? knowledge.vocab : knowledge.vocab.filter((v) => v.cefr === cefrFilter)),
    [knowledge.vocab, cefrFilter],
  );
  const filteredGrammar = useMemo(
    () => (cefrFilter === 'ALL' ? knowledge.grammar : knowledge.grammar.filter((g) => g.cefr === cefrFilter)),
    [knowledge.grammar, cefrFilter],
  );

  const currentVocab = filteredVocab[cardIdx % Math.max(1, filteredVocab.length)];
  const currentGrammar = filteredGrammar[grammarIdx % Math.max(1, filteredGrammar.length)];

  const speakWord = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = state.settings.preferredAccent;
    window.speechSynthesis.speak(u);
  };

  const handleGrammarPick = (oi: number) => {
    if (!currentGrammar || pickedOption !== null) return;
    setPickedOption(oi);
    const correct = oi === currentGrammar.correctIndex;
    playSfx(correct ? 'correct' : 'wrong', state.settings.soundEnabled);
    if (!correct) {
      addMistakeCard({
        id: `mistake-g-${currentGrammar.id}`,
        skill: 'grammar',
        front: `[Grammar] ${currentGrammar.question}`,
        back: `${currentGrammar.options[currentGrammar.correctIndex]?.text} — ${currentGrammar.explanation}`,
        context: currentGrammar.topic,
        cefr: currentGrammar.cefr,
      });
    }
    awardReward({
      skill: 'grammar',
      xp: correct ? 22 : 8,
      label: `Grammar: ${currentGrammar.topic}`,
      statDelta: correct ? 2 : 0,
      correct: correct ? 1 : 0,
      total: 1,
      advanceQuestSkill: 'grammar',
    });
  };

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="text-xs font-bold tracking-widest uppercase" style={{ color: 'var(--accent-brass)' }}>
            Core Foundations
          </span>
          <h1 className="font-display text-3xl font-bold">Vocabulary & Grammar</h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Flip flashcards with pronunciation audio, enroll words into SM-2 review, and drill high-frequency exam grammar.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'A2', 'B1', 'B2', 'C1'] as const).map((lvl) => (
            <button
              key={lvl}
              onClick={() => {
                setCefrFilter(lvl);
                setCardIdx(0);
                setGrammarIdx(0);
                setFlipped(false);
                setPickedOption(null);
              }}
              className="font-mono-num rounded-full px-3 py-1 text-xs font-bold"
              style={{
                background: cefrFilter === lvl ? 'var(--bg-sidebar)' : 'var(--bg-surface-muted)',
                color: cefrFilter === lvl ? '#f6d586' : 'var(--text-primary)',
              }}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setTab('vocab')}
          className={tab === 'vocab' ? 'guild-btn-primary px-4 py-2 text-sm' : 'guild-btn-secondary px-4 py-2 text-sm'}
        >
          Vocab Deck ({filteredVocab.length})
        </button>
        <button
          onClick={() => setTab('grammar')}
          className={tab === 'grammar' ? 'guild-btn-primary px-4 py-2 text-sm' : 'guild-btn-secondary px-4 py-2 text-sm'}
        >
          Grammar Drills ({filteredGrammar.length})
        </button>
      </div>

      {tab === 'vocab' && currentVocab && (
        <div className="mx-auto max-w-xl space-y-4">
          <button
            onClick={() => setFlipped((f) => !f)}
            className="guild-card-brass flex min-h-[260px] w-full flex-col justify-between p-6 text-left transition-transform hover:scale-[1.005]"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono-num rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: 'var(--accent-brass-soft)', color: 'var(--accent-brass)' }}>
                {currentVocab.cefr} · {currentVocab.pos}
              </span>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {(cardIdx % filteredVocab.length) + 1} / {filteredVocab.length}
              </span>
            </div>

            {!flipped ? (
              <div className="my-6 text-center">
                <div className="font-display text-4xl font-bold">{currentVocab.word}</div>
                {currentVocab.phonetic && (
                  <div className="font-mono-num mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
                    {currentVocab.phonetic}
                  </div>
                )}
                <div className="mt-4 text-xs" style={{ color: 'var(--text-muted)' }}>
                  Click card to reveal meaning & example
                </div>
              </div>
            ) : (
              <div className="my-4 space-y-3">
                <div className="font-display text-2xl font-bold">{currentVocab.word}</div>
                <p className="text-base font-medium">{currentVocab.definition}</p>
                {currentVocab.thaiHint && (
                  <p className="text-sm" style={{ color: 'var(--accent-teal)' }}>
                    Hint: {currentVocab.thaiHint}
                  </p>
                )}
                <p className="rounded-xl p-3 text-sm italic" style={{ background: 'var(--bg-surface-muted)' }}>
                  “{currentVocab.example}”
                </p>
                {currentVocab.synonyms && currentVocab.synonyms.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {currentVocab.synonyms.map((s) => (
                      <span key={s} className="rounded-full px-2 py-0.5" style={{ background: 'var(--bg-surface-muted)' }}>
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
              Source: {currentVocab.source === 'web' ? 'Web Library' : currentVocab.source === 'local' ? 'Local Pack' : 'Core Seed'}
            </div>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button onClick={() => speakWord(currentVocab.word)} className="guild-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs">
                <Volume2 className="h-4 w-4" /> Pronounce
              </button>
              <button
                onClick={() => {
                  addVocabCard(currentVocab);
                  setSavedWords((prev) => [...new Set([...prev, currentVocab.word])]);
                  awardReward({ skill: 'vocab', xp: 10, label: `Saved vocab: ${currentVocab.word}`, statDelta: 1, advanceQuestSkill: 'vocab' });
                }}
                className="guild-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
              >
                <BookmarkPlus className="h-4 w-4" />
                {savedWords.includes(currentVocab.word) ? 'Added to Vault' : 'Add to SM-2 Vault'}
              </button>
            </div>
            <button
              onClick={() => {
                setCardIdx((i) => i + 1);
                setFlipped(false);
              }}
              className="guild-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
            >
              Next Word <Sparkles className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {tab === 'grammar' && currentGrammar && (
        <div className="mx-auto max-w-2xl space-y-4">
          <div className="guild-card-brass p-6">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono-num rounded-full px-2.5 py-0.5 font-bold" style={{ background: 'var(--accent-brass-soft)', color: 'var(--accent-brass)' }}>
                {currentGrammar.cefr} · {currentGrammar.topic}
              </span>
              <span style={{ color: 'var(--text-muted)' }}>
                {(grammarIdx % filteredGrammar.length) + 1} / {filteredGrammar.length}
              </span>
            </div>

            <div className="mt-3 rounded-xl p-3 text-xs" style={{ background: 'var(--bg-surface-muted)' }}>
              <strong>Rule:</strong> {currentGrammar.rule}
            </div>

            <h2 className="font-display mt-4 text-xl font-bold">{currentGrammar.question}</h2>

            <div className="mt-4 space-y-2">
              {currentGrammar.options.map((opt, oi) => {
                const selected = pickedOption === oi;
                const answered = pickedOption !== null;
                let bg = 'var(--bg-surface-muted)';
                let border = 'var(--border-subtle)';
                if (answered) {
                  if (oi === currentGrammar.correctIndex) {
                    bg = 'var(--accent-sage-soft)';
                    border = 'var(--accent-sage)';
                  } else if (selected) {
                    bg = 'var(--accent-crimson-soft)';
                    border = 'var(--accent-crimson)';
                  }
                }
                return (
                  <div key={oi}>
                    <button
                      disabled={answered}
                      onClick={() => handleGrammarPick(oi)}
                      className="flex w-full items-center gap-3 rounded-xl border px-4 py-2.5 text-left text-sm"
                      style={{ background: bg, borderColor: border }}
                    >
                      <span className="font-mono-num font-bold">{opt.label}.</span>
                      <span className="flex-1">{opt.text}</span>
                      {answered && oi === currentGrammar.correctIndex && <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--accent-sage)' }} />}
                      {answered && selected && oi !== currentGrammar.correctIndex && <XCircle className="h-4 w-4" style={{ color: 'var(--accent-crimson)' }} />}
                    </button>
                    {answered && (selected || oi === currentGrammar.correctIndex) && opt.explanation && (
                      <div className="mt-1 px-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {opt.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {pickedOption !== null && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
                <p className="flex-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <strong>Takeaway:</strong> {currentGrammar.explanation}
                </p>
                <button
                  onClick={() => {
                    setGrammarIdx((i) => i + 1);
                    setPickedOption(null);
                  }}
                  className="guild-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                >
                  Next Drill <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
