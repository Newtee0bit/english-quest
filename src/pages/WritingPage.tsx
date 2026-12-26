import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, FileText, Pause, Play, Sparkles } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { analyzeWriting } from '../lib/writingAnalyzer';
import { playSfx } from '../lib/soundFx';

export function WritingPage() {
  const { knowledge, state, awardReward, saveWritingSubmission } = useGame();
  const [selectedId, setSelectedId] = useState(knowledge.writing[0]?.id ?? '');
  const [draft, setDraft] = useState('');
  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState((knowledge.writing[0]?.recommendedMinutes ?? 15) * 60);
  const [checkedRubric, setCheckedRubric] = useState<number[]>([]);
  const [savedNotice, setSavedNotice] = useState(false);

  const prompt = useMemo(
    () => knowledge.writing.find((w) => w.id === selectedId) ?? knowledge.writing[0],
    [knowledge.writing, selectedId],
  );

  useEffect(() => {
    if (!running || secondsLeft <= 0) return;
    const id = window.setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [running, secondsLeft]);

  const analysis = useMemo(() => analyzeWriting(draft, prompt), [draft, prompt]);

  const selectPrompt = (id: string) => {
    const next = knowledge.writing.find((w) => w.id === id);
    setSelectedId(id);
    setDraft('');
    setRunning(false);
    setSecondsLeft((next?.recommendedMinutes ?? 15) * 60);
    setCheckedRubric([]);
    setSavedNotice(false);
  };

  const handleSaveAndScore = () => {
    if (!prompt || analysis.wordCount < 10) return;
    saveWritingSubmission({
      id: `wsub-${Date.now()}`,
      promptId: prompt.id,
      promptTitle: prompt.title,
      text: draft.trim(),
      wordCount: analysis.wordCount,
      estimatedScore: analysis.estimatedScore,
      createdAt: new Date().toISOString(),
      checkedRubric,
    });
    playSfx('correct', state.settings.soundEnabled);
    awardReward({
      skill: 'writing',
      xp: 35 + Math.round(analysis.estimatedScore * 0.45),
      label: `Writing: ${prompt.title} (${analysis.wordCount} words)`,
      statDelta: analysis.estimatedScore >= 65 ? 5 : 3,
      incrementCounter: 'writing',
      advanceQuestSkill: 'writing',
    });
    setSavedNotice(true);
    setRunning(false);
  };

  if (!prompt) return null;

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const inWordRange = analysis.wordCount >= prompt.minWords && analysis.wordCount <= prompt.maxWords;

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="text-xs font-bold tracking-widest uppercase" style={{ color: 'var(--accent-plum)' }}>
            Writing Studio
          </span>
          <h1 className="font-display text-3xl font-bold">Timed Composition Desk</h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Draft essays and emails with live CEFR vocabulary detection, discourse connectors, readability heuristics, and saved history.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="guild-card font-mono-num inline-flex items-center gap-2 px-3.5 py-2 text-sm font-bold">
            <Clock className="h-4 w-4" style={{ color: 'var(--accent-plum)' }} />
            {mm}:{ss}
          </div>
          <button
            onClick={() => setRunning((r) => !r)}
            className="guild-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs"
          >
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {running ? 'Pause' : 'Start Timer'}
          </button>
        </div>
      </div>

      {/* Prompt Selector */}
      <div className="flex flex-wrap gap-2">
        {knowledge.writing.map((w) => {
          const active = w.id === prompt.id;
          return (
            <button
              key={w.id}
              onClick={() => selectPrompt(w.id)}
              className="guild-card px-3.5 py-2 text-left text-xs font-bold"
              style={{
                borderColor: active ? 'var(--accent-plum)' : 'var(--border-subtle)',
                background: active ? 'var(--accent-plum-soft)' : 'var(--bg-surface)',
              }}
            >
              <span className="font-mono-num mr-2 uppercase" style={{ color: 'var(--accent-plum)' }}>{w.cefr} · {w.taskType}</span>
              {w.title}
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Editor Column */}
        <section className="space-y-4 lg:col-span-8">
          <div className="guild-card-brass p-5">
            <div className="text-xs font-bold uppercase" style={{ color: 'var(--accent-plum)' }}>
              Task Prompt ({prompt.minWords}–{prompt.maxWords} words)
            </div>
            <h2 className="font-display mt-1 text-xl font-bold">{prompt.title}</h2>
            <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {prompt.prompt}
            </p>
            {prompt.guidingPoints.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {prompt.guidingPoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="guild-card p-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold" style={{ color: inWordRange ? 'var(--accent-sage)' : 'var(--text-muted)' }}>
                Word count: <span className="font-mono-num">{analysis.wordCount}</span> / {prompt.minWords}–{prompt.maxWords}
              </span>
              <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                {analysis.paragraphCount} paragraphs · {analysis.avgWordsPerSentence} words/sentence · {analysis.readabilityLabel}
              </span>
            </div>
            <textarea
              rows={12}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setSavedNotice(false);
              }}
              placeholder="Write your response here. Separate paragraphs with a blank line..."
              className="w-full rounded-xl border p-4 text-[15px] leading-relaxed"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Local heuristic analyzer (no external AI calls needed).
              </span>
              <button
                onClick={handleSaveAndScore}
                disabled={analysis.wordCount < 10}
                className="guild-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
              >
                <Sparkles className="h-4 w-4" /> Submit & Save Draft
              </button>
            </div>
            {savedNotice && (
              <div className="mt-3 rounded-xl px-3.5 py-2 text-xs font-semibold" style={{ background: 'var(--accent-sage-soft)', color: 'var(--accent-sage)' }}>
                Draft saved to your Writing History and Writing EXP awarded!
              </div>
            )}
          </div>
        </section>

        {/* Analyzer + Rubric */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="guild-card p-5">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-lg font-bold">Live Analyzer</h3>
              <span className="font-mono-num rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: 'var(--accent-plum-soft)', color: 'var(--accent-plum)' }}>
                Est. {analysis.estimatedCefr}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <div className="font-mono-num text-3xl font-bold" style={{ color: analysis.estimatedScore >= 65 ? 'var(--accent-sage)' : 'var(--accent-brass)' }}>
                {analysis.estimatedScore}
              </div>
              <div className="flex-1">
                <div className="h-2 overflow-hidden rounded-full" style={{ background: 'var(--bg-surface-muted)' }}>
                  <div className="h-full rounded-full transition-all duration-300" style={{ width: `${analysis.estimatedScore}%`, background: 'var(--accent-plum)' }} />
                </div>
                <div className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Lexical variety: {analysis.uniqueWordRatio}% unique
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <div className="font-bold">Connectors Found ({analysis.foundConnectors.length})</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {analysis.foundConnectors.length > 0 ? (
                    analysis.foundConnectors.map((c) => (
                      <span key={c} className="rounded-full px-2 py-0.5 font-semibold" style={{ background: 'var(--accent-sage-soft)', color: 'var(--accent-sage)' }}>
                        {c}
                      </span>
                    ))
                  ) : (
                    <span style={{ color: 'var(--text-muted)' }}>Try: {prompt.targetConnectors.slice(0, 4).join(', ')}</span>
                  )}
                </div>
              </div>

              <div>
                <div className="font-bold">Academic / Target Vocab ({analysis.foundAcademicWords.length + analysis.foundTargetVocab.length})</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {Array.from(new Set([...analysis.foundAcademicWords, ...analysis.foundTargetVocab])).length > 0 ? (
                    Array.from(new Set([...analysis.foundAcademicWords, ...analysis.foundTargetVocab])).map((v) => (
                      <span key={v} className="rounded-full px-2 py-0.5 font-semibold" style={{ background: 'var(--accent-brass-soft)' }}>
                        {v}
                      </span>
                    ))
                  ) : (
                    <span style={{ color: 'var(--text-muted)' }}>Target: {prompt.targetVocab.join(', ')}</span>
                  )}
                </div>
              </div>

              {analysis.grammarNotes.length > 0 && (
                <div className="rounded-xl p-2.5" style={{ background: 'var(--accent-brass-soft)' }}>
                  <div className="font-bold">Style Hints</div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {analysis.grammarNotes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          <div className="guild-card p-5">
            <h3 className="font-display text-lg font-bold">Rubric Checklist</h3>
            <div className="mt-2.5 space-y-2">
              {prompt.rubric.map((item, idx) => {
                const checked = checkedRubric.includes(idx);
                return (
                  <button
                    key={idx}
                    onClick={() => setCheckedRubric((prev) => (prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]))}
                    className="flex w-full items-start gap-2 rounded-xl border p-2.5 text-left text-xs"
                    style={{
                      borderColor: checked ? 'var(--accent-sage)' : 'var(--border-subtle)',
                      background: checked ? 'var(--accent-sage-soft)' : 'transparent',
                    }}
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: checked ? 'var(--accent-sage)' : 'var(--text-muted)' }} />
                    <span>{item}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {state.writings.length > 0 && (
            <div className="guild-card p-5">
              <h3 className="font-display text-lg font-bold">Saved Drafts</h3>
              <div className="mt-2 space-y-2">
                {state.writings.slice(0, 4).map((w) => (
                  <button
                    key={w.id}
                    onClick={() => {
                      setDraft(w.text);
                      setSavedNotice(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs"
                    style={{ background: 'var(--bg-surface-muted)' }}
                  >
                    <span className="flex items-center gap-1.5 truncate font-semibold">
                      <FileText className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{w.promptTitle}</span>
                    </span>
                    <span className="font-mono-num shrink-0 pl-2 font-bold">{w.estimatedScore}/100</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
