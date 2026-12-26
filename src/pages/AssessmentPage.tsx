import { useEffect, useMemo, useState } from 'react';
import { Award, Clock, Heart, Play, Shield, Skull, Swords, Trophy } from 'lucide-react';
import type { PlacementQuestion, SkillKey } from '../types/domain';
import { useGame } from '../context/GameContext';
import { estimateCefrFromScore, SKILL_LABELS } from '../lib/rpg';
import { playSfx } from '../lib/soundFx';

const BOSSES = [
  { id: 'b1-sentinel', name: 'The Syntax Sentinel', tier: 'B1–B2 Trial', minutes: 4, maxHearts: 3, xp: 140 },
  { id: 'b2-archon', name: 'Archon of Nuance', tier: 'B2–C1 Mock Exam', minutes: 6, maxHearts: 3, xp: 220 },
];

export function AssessmentPage() {
  const { knowledge, state, recordPlacement, recordBossResult, addMistakeCard } = useGame();
  const [mode, setMode] = useState<'hub' | 'placement' | 'boss'>('hub');
  const [bossId, setBossId] = useState(BOSSES[0].id);

  // Active exam state
  const [questions, setQuestions] = useState<PlacementQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [hearts, setHearts] = useState(3);
  const [bossHp, setBossHp] = useState(100);
  const [secondsLeft, setSecondsLeft] = useState(240);
  const [finished, setFinished] = useState(false);

  const selectedBoss = useMemo(() => BOSSES.find((b) => b.id === bossId) ?? BOSSES[0], [bossId]);

  useEffect(() => {
    if (mode !== 'boss' || finished) return;
    if (secondsLeft <= 0) {
      finishExam(answers, hearts);
      return;
    }
    const id = window.setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, finished, secondsLeft]);

  const startPlacement = () => {
    setQuestions(knowledge.placement);
    setIndex(0);
    setAnswers({});
    setFinished(false);
    setMode('placement');
  };

  const startBoss = (id: string) => {
    const boss = BOSSES.find((b) => b.id === id) ?? BOSSES[0];
    setBossId(boss.id);
    const pool = [...knowledge.placement];
    setQuestions(pool.slice(0, Math.min(8, pool.length)));
    setIndex(0);
    setAnswers({});
    setHearts(boss.maxHearts);
    setBossHp(100);
    setSecondsLeft(boss.minutes * 60);
    setFinished(false);
    setMode('boss');
    playSfx('boss', state.settings.soundEnabled);
  };

  const finishExam = (finalAnswers: Record<string, number>, finalHearts: number) => {
    if (finished) return;
    setFinished(true);
    let correct = 0;
    const skillTotals: Partial<Record<SkillKey, { ok: number; all: number }>> = {};

    for (const q of questions) {
      const ok = finalAnswers[q.id] === q.correctIndex;
      if (ok) correct += 1;
      else {
        addMistakeCard({
          id: `mistake-exam-${q.id}`,
          skill: q.skill,
          front: `[${mode === 'boss' ? 'Boss' : 'Placement'}] ${q.prompt}`,
          back: `${q.options[q.correctIndex]} — ${q.explanation}`,
          context: q.cefr,
          cefr: q.cefr,
        });
      }
      const prev = skillTotals[q.skill] ?? { ok: 0, all: 0 };
      skillTotals[q.skill] = { ok: prev.ok + (ok ? 1 : 0), all: prev.all + 1 };
    }

    const scorePct = questions.length ? Math.round((correct / questions.length) * 100) : 0;
    if (mode === 'placement') {
      const bySkill: Partial<Record<SkillKey, number>> = {};
      (Object.entries(skillTotals) as [SkillKey, { ok: number; all: number }][]).forEach(([k, v]) => {
        bySkill[k] = Math.round((v.ok / v.all) * 100);
      });
      recordPlacement(estimateCefrFromScore(scorePct), scorePct, bySkill);
      playSfx('levelup', state.settings.soundEnabled);
    } else if (mode === 'boss') {
      const victory = finalHearts > 0 && scorePct >= 60;
      const earned = victory ? selectedBoss.xp : Math.round(selectedBoss.xp * 0.35);
      recordBossResult(selectedBoss.name, victory, scorePct, earned);
      playSfx(victory ? 'levelup' : 'wrong', state.settings.soundEnabled);
    }
  };

  const handleAnswer = (oi: number) => {
    const q = questions[index];
    if (!q || finished) return;
    const nextAnswers = { ...answers, [q.id]: oi };
    setAnswers(nextAnswers);
    const ok = oi === q.correctIndex;
    playSfx(ok ? 'correct' : 'wrong', state.settings.soundEnabled);

    let nextHearts = hearts;
    if (mode === 'boss') {
      if (ok) {
        const dmg = Math.ceil(100 / Math.max(1, questions.length));
        setBossHp((hp) => Math.max(0, hp - dmg));
      } else {
        nextHearts = Math.max(0, hearts - 1);
        setHearts(nextHearts);
      }
    }

    if (mode === 'boss' && nextHearts === 0) {
      finishExam(nextAnswers, 0);
      return;
    }

    if (index + 1 >= questions.length) {
      finishExam(nextAnswers, nextHearts);
    } else {
      setIndex((i) => i + 1);
    }
  };

  const currentQ = questions[index];
  const scorePct = useMemo(() => {
    if (!questions.length) return 0;
    const ok = questions.filter((q) => answers[q.id] === q.correctIndex).length;
    return Math.round((ok / questions.length) * 100);
  }, [questions, answers]);

  if (mode === 'hub') {
    return (
      <div className="animate-fade-up space-y-6">
        <div>
          <span className="text-xs font-bold tracking-widest uppercase" style={{ color: 'var(--accent-crimson)' }}>
            Proving Grounds
          </span>
          <h1 className="font-display text-3xl font-bold">Placement Test & Boss Battles</h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Chart your estimated CEFR level (A2–C1) or enter a timed Boss Mock Exam. Every missed item goes straight into your Mistake Vault.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <section className="guild-card-brass flex flex-col justify-between p-6">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: 'var(--accent-teal-soft)', color: 'var(--accent-teal)' }}>
                <Shield className="h-6 w-6" />
              </div>
              <h2 className="font-display mt-4 text-2xl font-bold">CEFR Placement Test</h2>
              <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                {knowledge.placement.length} calibrated questions spanning A2 to C1 across grammar, vocabulary, and reading. Updates your skill radar and rank tier.
              </p>
              {state.character.estimatedCefr && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold" style={{ background: 'var(--accent-sage-soft)', color: 'var(--accent-sage)' }}>
                  <Award className="h-3.5 w-3.5" /> Latest estimate: CEFR {state.character.estimatedCefr}
                </div>
              )}
            </div>
            <button onClick={startPlacement} className="guild-btn-primary mt-6 w-full py-2.5 text-sm">
              Start Placement Test (+120 EXP)
            </button>
          </section>

          <section className="guild-card flex flex-col justify-between p-6">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: 'var(--accent-crimson-soft)', color: 'var(--accent-crimson)' }}>
                <Swords className="h-6 w-6" />
              </div>
              <h2 className="font-display mt-4 text-2xl font-bold">Boss Battle Arena</h2>
              <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                Timed mock exam with 3 Focus Hearts. Answer correctly to deplete Boss HP before time runs out!
              </p>
              <div className="mt-4 space-y-2.5">
                {BOSSES.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => startBoss(b.id)}
                    className="flex w-full items-center justify-between rounded-xl border p-3 text-left transition-colors hover:border-amber-500"
                    style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface-muted)' }}
                  >
                    <div>
                      <div className="text-sm font-bold">{b.name}</div>
                      <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {b.tier} · {b.minutes} min · {b.maxHearts} Hearts
                      </div>
                    </div>
                    <span className="font-mono-num text-xs font-bold" style={{ color: 'var(--accent-brass)' }}>
                      +{b.xp} EXP
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>

        {(state.placementHistory.length > 0 || state.bossHistory.length > 0) && (
          <section className="guild-card p-5">
            <h3 className="font-display text-lg font-bold">Battle & Placement Log</h3>
            <div className="mt-3 space-y-2 text-xs">
              {state.bossHistory.slice(0, 5).map((bh, i) => (
                <div key={`bh-${i}`} className="flex items-center justify-between rounded-xl px-3 py-2" style={{ background: 'var(--bg-surface-muted)' }}>
                  <span className="flex items-center gap-2 font-semibold">
                    {bh.victory ? <Trophy className="h-4 w-4" style={{ color: 'var(--accent-brass)' }} /> : <Skull className="h-4 w-4" style={{ color: 'var(--accent-crimson)' }} />}
                    {bh.bossName} — {bh.victory ? 'Victory' : 'Defeat'}
                  </span>
                  <span className="font-mono-num">{bh.scorePct}% (+{bh.xpEarned} EXP)</span>
                </div>
              ))}
              {state.placementHistory.slice(0, 3).map((ph, i) => (
                <div key={`ph-${i}`} className="flex items-center justify-between rounded-xl px-3 py-2" style={{ background: 'var(--bg-surface-muted)' }}>
                  <span className="font-semibold">Placement Test — CEFR {ph.cefr}</span>
                  <span className="font-mono-num">{ph.scorePct}%</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  if (finished) {
    const victory = mode === 'placement' || (hearts > 0 && scorePct >= 60);
    return (
      <div className="animate-pop mx-auto max-w-xl">
        <div className="guild-card-brass p-6 text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full" style={{ background: victory ? 'var(--accent-sage-soft)' : 'var(--accent-crimson-soft)' }}>
            {victory ? <Trophy className="h-8 w-8" style={{ color: 'var(--accent-sage)' }} /> : <Skull className="h-8 w-8" style={{ color: 'var(--accent-crimson)' }} />}
          </div>
          <h2 className="font-display text-3xl font-bold">
            {mode === 'placement'
              ? `Estimated Rank: CEFR ${estimateCefrFromScore(scorePct)}`
              : victory
                ? `${selectedBoss.name} Defeated!`
                : 'Retreat & Regroup'}
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Score: <strong className="font-mono-num">{scorePct}%</strong> ({questions.filter((q) => answers[q.id] === q.correctIndex).length}/{questions.length} correct)
          </p>
          <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            Any missed questions have been saved to your <strong>Mistake Vault</strong> for spaced repetition review.
          </p>
          <button onClick={() => setMode('hub')} className="guild-btn-primary mt-6 w-full py-2.5 text-sm">
            Return to Proving Grounds
          </button>
        </div>
      </div>
    );
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="animate-fade-up mx-auto max-w-2xl space-y-5">
      {mode === 'boss' && (
        <div className="guild-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span>{selectedBoss.name}</span>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1" style={{ color: 'var(--accent-crimson)' }}>
                {Array.from({ length: selectedBoss.maxHearts }).map((_, i) => (
                  <Heart key={i} className="h-4 w-4" fill={i < hearts ? 'currentColor' : 'none'} />
                ))}
              </span>
              <span className="font-mono-num inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> {mm}:{ss}
              </span>
            </div>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full" style={{ background: 'var(--bg-surface-muted)' }}>
            <div className="h-full rounded-full transition-all duration-300" style={{ width: `${bossHp}%`, background: 'var(--accent-crimson)' }} />
          </div>
        </div>
      )}

      {currentQ && (
        <div className="guild-card-brass p-6">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="font-mono-num" style={{ color: 'var(--accent-brass)' }}>
              {SKILL_LABELS[currentQ.skill]} · {currentQ.cefr}
            </span>
            <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
              Question {index + 1} / {questions.length}
            </span>
          </div>

          {currentQ.audioScript && (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl p-3.5" style={{ background: 'var(--accent-teal-soft)' }}>
              <span className="text-xs font-semibold" style={{ color: 'var(--accent-teal)' }}>
                Listening prompt — click to hear the spoken clip via browser TTS.
              </span>
              <button
                type="button"
                onClick={() => {
                  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
                  window.speechSynthesis.cancel();
                  const u = new SpeechSynthesisUtterance(currentQ.audioScript!);
                  u.lang = state.settings.preferredAccent;
                  u.rate = currentQ.targetSpeed ?? 0.92;
                  window.speechSynthesis.speak(u);
                }}
                className="guild-btn-primary inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs"
              >
                <Play className="h-3.5 w-3.5" /> Play Clip
              </button>
            </div>
          )}

          {currentQ.passage && (
            <div className="mt-3 rounded-xl p-3.5 text-sm italic" style={{ background: 'var(--bg-surface-muted)' }}>
              {currentQ.passage}
            </div>
          )}

          <h2 className="font-display mt-4 text-xl font-bold">{currentQ.prompt}</h2>

          <div className="mt-4 space-y-2">
            {currentQ.options.map((opt, oi) => (
              <button
                key={oi}
                onClick={() => handleAnswer(oi)}
                className="flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors hover:border-amber-500"
                style={{ background: 'var(--bg-surface-muted)', borderColor: 'var(--border-subtle)' }}
              >
                <span className="font-mono-num font-bold">{String.fromCharCode(65 + oi)}.</span>
                <span>{opt}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <button onClick={() => setMode('hub')} className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
        Cancel exam and return to arena
      </button>
    </div>
  );
}
