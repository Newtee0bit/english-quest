import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Headphones,
  Lock,
  Play,
  RotateCcw,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import { playSfx } from '../lib/soundFx';

export function ListeningPage() {
  const { knowledge, state, awardReward, addMistakeCard, updateSettings } = useGame();
  const [selectedId, setSelectedId] = useState(knowledge.listening[0]?.id ?? '');
  const [accent, setAccent] = useState<'en-US' | 'en-GB' | 'en-AU'>(state.settings.preferredAccent);
  const [speed, setSpeed] = useState<number>(state.settings.preferredSpeed);
  const [examMode, setExamMode] = useState(false);
  const [playsUsed, setPlaysUsed] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const mountedRef = useRef(true);

  const track = useMemo(
    () => knowledge.listening.find((t) => t.id === selectedId) ?? knowledge.listening[0],
    [knowledge.listening, selectedId],
  );

  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const maxReplays = examMode ? 2 : 99;

  useEffect(() => {
    mountedRef.current = true;
    if (!ttsSupported) return;
    const loadVoices = () => {
      if (mountedRef.current) setVoices(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      mountedRef.current = false;
      window.speechSynthesis.cancel();
    };
  }, [ttsSupported]);

  const selectTrack = (id: string) => {
    if (ttsSupported) window.speechSynthesis.cancel();
    setSelectedId(id);
    setPlaysUsed(0);
    setIsSpeaking(false);
    setAnswers({});
    setSubmitted(false);
    setShowTranscript(false);
  };

  const stopAudio = () => {
    if (ttsSupported) window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  const playAudio = () => {
    if (!track || !ttsSupported) return;
    if (examMode && playsUsed >= maxReplays) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(track.transcript);
    utter.lang = accent;
    utter.rate = speed;
    const matched = voices.find((v) => v.lang.toLowerCase().startsWith(accent.toLowerCase())) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (matched) utter.voice = matched;
    utter.onstart = () => setIsSpeaking(true);
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setPlaysUsed((p) => p + 1);
    updateSettings({ preferredAccent: accent, preferredSpeed: speed });
    window.speechSynthesis.speak(utter);
  };

  const handleSubmit = () => {
    if (!track || submitted) return;
    setSubmitted(true);
    setShowTranscript(true);
    let correct = 0;
    for (const q of track.questions) {
      const picked = answers[q.id];
      if (picked === q.correctIndex) {
        correct += 1;
      } else {
        addMistakeCard({
          id: `mistake-l-${track.id}-${q.id}`,
          skill: 'listening',
          front: `[Listening] ${q.question}`,
          back: `${q.options[q.correctIndex]} — ${q.explanation}`,
          context: track.title,
          cefr: track.cefr,
        });
      }
    }
    const allCorrect = correct === track.questions.length;
    playSfx(allCorrect ? 'correct' : 'wrong', state.settings.soundEnabled);
    awardReward({
      skill: 'listening',
      xp: 25 + correct * 20,
      label: `Listening: ${track.title} (${correct}/${track.questions.length})`,
      statDelta: correct > 0 ? Math.max(2, correct * 2) : 1,
      correct,
      total: track.questions.length,
      incrementCounter: 'listening',
      advanceQuestSkill: 'listening',
    });
  };

  if (!track) return null;

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="text-xs font-bold tracking-widest uppercase" style={{ color: 'var(--accent-teal)' }}>
            Listening Studio
          </span>
          <h1 className="font-display text-3xl font-bold">Audio Comprehension</h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Train with browser TTS voices, adjust accent/speed, and verify every answer against the transcript.
          </p>
        </div>

        <label className="guild-card flex cursor-pointer items-center gap-2 px-3.5 py-2 text-xs font-bold">
          <input
            type="checkbox"
            checked={examMode}
            onChange={(e) => {
              setExamMode(e.target.checked);
              setPlaysUsed(0);
            }}
            className="accent-amber-600"
          />
          <Lock className="h-3.5 w-3.5" style={{ color: 'var(--accent-brass)' }} />
          Exam Mode (max 2 replays)
        </label>
      </div>

      {/* Track Selector */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {knowledge.listening.map((item) => {
          const active = item.id === track.id;
          return (
            <button
              key={item.id}
              onClick={() => selectTrack(item.id)}
              className="guild-card p-4 text-left transition-all"
              style={{
                borderColor: active ? 'var(--accent-teal)' : 'var(--border-subtle)',
                background: active ? 'var(--accent-teal-soft)' : 'var(--bg-surface)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-num rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: 'var(--bg-surface)', color: 'var(--accent-teal)' }}>
                  {item.cefr}
                </span>
                <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                  {item.accent} · {item.questions.length} Qs
                </span>
              </div>
              <div className="mt-2 text-sm font-bold">{item.title}</div>
              <div className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {item.context}
              </div>
            </button>
          );
        })}
      </div>

      {/* Player Card */}
      <section className="guild-card-brass p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl" style={{ background: 'var(--accent-teal-soft)', color: 'var(--accent-teal)' }}>
              {isSpeaking && <span className="animate-pulse-ring absolute inset-0 rounded-2xl border-2" style={{ borderColor: 'var(--accent-teal)' }} />}
              <Headphones className="h-7 w-7" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold">{track.title}</h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {track.context} · Plays used:{' '}
                <strong className="font-mono-num">
                  {playsUsed}
                  {examMode ? ` / ${maxReplays}` : ''}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Voice accent"
              value={accent}
              onChange={(e) => setAccent(e.target.value as 'en-US' | 'en-GB' | 'en-AU')}
              className="guild-btn-secondary px-3 py-2 text-xs"
            >
              <option value="en-US">US (en-US)</option>
              <option value="en-GB">UK (en-GB)</option>
              <option value="en-AU">AU (en-AU)</option>
            </select>

            <select
              aria-label="Playback speed"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="guild-btn-secondary font-mono-num px-3 py-2 text-xs"
            >
              <option value={0.75}>0.75x</option>
              <option value={0.9}>0.9x</option>
              <option value={1}>1.0x</option>
              <option value={1.15}>1.15x</option>
              <option value={1.25}>1.25x</option>
            </select>

            {isSpeaking ? (
              <button onClick={stopAudio} className="guild-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs">
                <Square className="h-3.5 w-3.5" /> Stop
              </button>
            ) : (
              <button
                onClick={playAudio}
                disabled={!ttsSupported || (examMode && playsUsed >= maxReplays)}
                className="guild-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
              >
                <Play className="h-3.5 w-3.5" /> {playsUsed > 0 ? 'Replay' : 'Play Audio'}
              </button>
            )}
          </div>
        </div>

        {!ttsSupported && (
          <div className="mt-4 rounded-xl p-3 text-xs" style={{ background: 'var(--accent-crimson-soft)', color: 'var(--accent-crimson)' }}>
            Web Speech Synthesis is unavailable in this browser. You can reveal the transcript below to practice reading comprehension instead.
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            onClick={() => setShowTranscript((v) => !v)}
            disabled={examMode && !submitted}
            className="guild-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-50"
          >
            <Eye className="h-3.5 w-3.5" />
            {showTranscript ? 'Hide Transcript' : examMode && !submitted ? 'Transcript locked until submit' : 'Reveal Transcript'}
          </button>
          {track.keyVocab && track.keyVocab.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <Volume2 className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
              {track.keyVocab.map((kw) => (
                <span key={kw} className="rounded-full px-2 py-0.5 font-medium" style={{ background: 'var(--bg-surface-muted)' }}>
                  {kw}
                </span>
              ))}
            </div>
          )}
        </div>

        {showTranscript && (
          <div className="mt-3 rounded-xl p-4 text-sm leading-relaxed" style={{ background: 'var(--bg-surface-muted)' }}>
            <div className="mb-1 text-[11px] font-bold tracking-wider uppercase" style={{ color: 'var(--text-muted)' }}>
              Transcript
            </div>
            {track.transcript}
          </div>
        )}
      </section>

      {/* Comprehension Questions */}
      <section className="space-y-4">
        {track.questions.map((q, qi) => {
          const picked = answers[q.id];
          const isCorrect = picked === q.correctIndex;
          return (
            <div key={q.id} className="guild-card p-5">
              <div className="text-sm font-bold">
                {qi + 1}. {q.question}
              </div>
              <div className="mt-3 grid gap-2">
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
                    bg = 'var(--accent-teal-soft)';
                    border = 'var(--accent-teal)';
                  }
                  return (
                    <button
                      key={oi}
                      disabled={submitted}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                      className="flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors"
                      style={{ background: bg, borderColor: border }}
                    >
                      <span className="font-mono-num text-xs font-bold">{String.fromCharCode(65 + oi)}.</span>
                      <span className="flex-1">{opt}</span>
                      {submitted && oi === q.correctIndex && <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--accent-sage)' }} />}
                      {submitted && selected && oi !== q.correctIndex && <XCircle className="h-4 w-4" style={{ color: 'var(--accent-crimson)' }} />}
                    </button>
                  );
                })}
              </div>
              {submitted && (
                <div
                  className="mt-3 rounded-xl px-3.5 py-2.5 text-xs"
                  style={{
                    background: isCorrect ? 'var(--accent-sage-soft)' : 'var(--accent-brass-soft)',
                  }}
                >
                  <strong>{isCorrect ? 'Correct: ' : 'Review: '}</strong>
                  {q.explanation}
                </div>
              )}
            </div>
          );
        })}

        <div className="flex flex-wrap gap-3">
          {!submitted ? (
            <button
              onClick={handleSubmit}
              disabled={Object.keys(answers).length < track.questions.length}
              className="guild-btn-primary px-5 py-2.5 text-sm"
            >
              Submit Answers & Reveal Transcript
            </button>
          ) : (
            <button onClick={() => selectTrack(track.id)} className="guild-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm">
              <RotateCcw className="h-4 w-4" /> Practice Again
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
