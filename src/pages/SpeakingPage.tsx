import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Mic, MicOff, Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { evaluateSpeechTranscript, type SpeechScoreResult } from '../lib/speechScore';
import { playSfx } from '../lib/soundFx';

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function SpeakingPage() {
  const { knowledge, state, awardReward } = useGame();
  const [selectedId, setSelectedId] = useState(knowledge.speaking[0]?.id ?? '');
  const [transcript, setTranscript] = useState('');
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [result, setResult] = useState<SpeechScoreResult | null>(null);
  const [checkedRubric, setCheckedRubric] = useState<number[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const drill = useMemo(
    () => knowledge.speaking.find((d) => d.id === selectedId) ?? knowledge.speaking[0],
    [knowledge.speaking, selectedId],
  );

  const sttCtor =
    typeof window !== 'undefined'
      ? (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance; webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).webkitSpeechRecognition
      : undefined;

  const stopEverything = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    try {
      recRef.current?.stop();
    } catch {
      // Ignore already stopped recognition.
    }
    recRef.current = null;
    try {
      if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
        mediaRecRef.current.stop();
      }
    } catch {
      // Ignore.
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRecording(false);
  };

  useEffect(() => {
    return () => {
      stopEverything();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectDrill = (id: string) => {
    stopEverything();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setSelectedId(id);
    setTranscript('');
    setElapsed(0);
    setResult(null);
    setCheckedRubric([]);
    setNotice(null);
  };

  const playModel = () => {
    if (!drill || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(drill.modelText);
    u.lang = state.settings.preferredAccent;
    u.rate = drill.mode === 'shadowing' ? 0.92 : 1;
    window.speechSynthesis.speak(u);
  };

  const startRecording = async () => {
    setNotice(null);
    setResult(null);
    setElapsed(0);
    setTranscript('');
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }

    let micStarted = false;
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        const mr = new MediaRecorder(stream);
        chunksRef.current = [];
        mr.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };
        mr.onstop = () => {
          const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
          if (blob.size > 0) setAudioUrl(URL.createObjectURL(blob));
        };
        mr.start();
        mediaRecRef.current = mr;
        micStarted = true;
      } catch {
        setNotice('Microphone access was denied or unavailable. You can still type or paste your spoken response below.');
      }
    }

    if (sttCtor) {
      try {
        const rec = new sttCtor();
        rec.lang = state.settings.preferredAccent;
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (ev) => {
          let full = '';
          for (let i = 0; i < ev.results.length; i += 1) {
            full += `${ev.results[i][0].transcript} `;
          }
          setTranscript(full.trim());
        };
        rec.onerror = () => {
          setNotice('Speech recognition encountered an issue; you can edit or type your transcript manually.');
        };
        rec.start();
        recRef.current = rec;
        micStarted = true;
      } catch {
        setNotice('Speech-to-text could not start; recording/manual transcript mode remains ready.');
      }
    } else if (!notice) {
      setNotice('Live SpeechRecognition is not supported in this browser (try Chrome/Edge). You can record playback and/or type your answer below.');
    }

    if (micStarted) {
      setRecording(true);
      timerRef.current = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    }
  };

  const evaluateAndComplete = () => {
    if (!drill) return;
    stopEverything();
    const res = evaluateSpeechTranscript({
      transcript,
      targetKeywords: drill.targetKeywords,
      modelText: drill.mode === 'shadowing' ? drill.modelText : undefined,
      elapsedSeconds: Math.max(10, elapsed || drill.durationSec),
    });
    setResult(res);
    playSfx(res.overallScore >= 60 ? 'correct' : 'xp', state.settings.soundEnabled);
    awardReward({
      skill: 'speaking',
      xp: 30 + Math.round(res.overallScore * 0.4),
      label: `Speaking: ${drill.title} (${res.overallScore}/100)`,
      statDelta: res.overallScore >= 70 ? 4 : 2,
      incrementCounter: 'speaking',
      advanceQuestSkill: 'speaking',
    });
  };

  const toggleRubric = (idx: number) => {
    setCheckedRubric((prev) => (prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]));
  };

  if (!drill) return null;

  return (
    <div className="animate-fade-up space-y-6">
      <div>
        <span className="text-xs font-bold tracking-widest uppercase" style={{ color: 'var(--accent-crimson)' }}>
          Speaking Studio
        </span>
        <h1 className="font-display text-3xl font-bold">Shadowing & Fluency Practice</h1>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Listen to the model, record with your microphone & speech-to-text, inspect keyword coverage and WPM, then self-check with the rubric.
        </p>
      </div>

      {/* Drill Selector */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {knowledge.speaking.map((item) => {
          const active = item.id === drill.id;
          return (
            <button
              key={item.id}
              onClick={() => selectDrill(item.id)}
              className="guild-card p-3.5 text-left"
              style={{
                borderColor: active ? 'var(--accent-crimson)' : 'var(--border-subtle)',
                background: active ? 'var(--accent-crimson-soft)' : 'var(--bg-surface)',
              }}
            >
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="uppercase" style={{ color: 'var(--accent-crimson)' }}>{item.mode}</span>
                <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>{item.cefr}</span>
              </div>
              <div className="mt-1.5 text-sm font-bold">{item.title}</div>
            </button>
          );
        })}
      </div>

      {/* Active Studio */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="guild-card-brass space-y-4 p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono-num rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase" style={{ background: 'var(--accent-crimson-soft)', color: 'var(--accent-crimson)' }}>
                {drill.mode} · {drill.durationSec}s target
              </span>
              <h2 className="font-display mt-1.5 text-xl font-bold">{drill.title}</h2>
            </div>
            <button onClick={playModel} className="guild-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs">
              <Volume2 className="h-4 w-4" /> Hear Model
            </button>
          </div>

          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {drill.prompt}
          </p>

          <div className="rounded-xl p-4 text-sm leading-relaxed" style={{ background: 'var(--bg-surface-muted)' }}>
            <div className="mb-1 text-[11px] font-bold tracking-wider uppercase" style={{ color: 'var(--text-muted)' }}>
              {drill.mode === 'shadowing' ? 'Shadowing Script' : 'Model Sample (use as inspiration)'}
            </div>
            {drill.modelText}
          </div>

          {drill.targetKeywords.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-semibold" style={{ color: 'var(--text-muted)' }}>Target phrases:</span>
              {drill.targetKeywords.map((kw) => {
                const hit = result?.matchedKeywords.includes(kw);
                return (
                  <span
                    key={kw}
                    className="rounded-full px-2.5 py-0.5 font-semibold"
                    style={{
                      background: hit ? 'var(--accent-sage-soft)' : 'var(--bg-surface-muted)',
                      color: hit ? 'var(--accent-sage)' : 'var(--text-primary)',
                    }}
                  >
                    {kw}
                  </span>
                );
              })}
            </div>
          )}

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {recording ? (
              <button onClick={stopEverything} className="guild-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm" style={{ color: 'var(--accent-crimson)' }}>
                <Square className="h-4 w-4" /> Stop (<span className="font-mono-num">{elapsed}s</span>)
              </button>
            ) : (
              <button onClick={startRecording} className="guild-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm">
                <Mic className="h-4 w-4" /> Start Speaking
              </button>
            )}
            <button
              onClick={evaluateAndComplete}
              disabled={!transcript.trim()}
              className="guild-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm disabled:opacity-50"
            >
              <Play className="h-4 w-4" /> Score Response
            </button>
            <button onClick={() => selectDrill(drill.id)} className="rounded-xl p-2" aria-label="Reset drill" style={{ color: 'var(--text-muted)' }}>
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          {notice && (
            <div className="flex items-start gap-2 rounded-xl p-3 text-xs" style={{ background: 'var(--accent-brass-soft)' }}>
              <MicOff className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent-brass)' }} />
              <span>{notice}</span>
            </div>
          )}

          {audioUrl && (
            <div className="rounded-xl p-3" style={{ background: 'var(--bg-surface-muted)' }}>
              <div className="mb-1.5 text-[11px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                Your Recording Playback
              </div>
              <audio controls src={audioUrl} className="w-full" />
            </div>
          )}

          <div>
            <label htmlFor="speaking-transcript" className="mb-1 block text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
              Spoken Transcript (live STT or type manually to test)
            </label>
            <textarea
              id="speaking-transcript"
              rows={4}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Click Start Speaking or type what you said here..."
              className="w-full rounded-xl border p-3 text-sm"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>
        </section>

        {/* Feedback + Rubric */}
        <section className="space-y-4 lg:col-span-5">
          <div className="guild-card p-5">
            <h3 className="font-display text-lg font-bold">Fluency Score</h3>
            {result ? (
              <div className="mt-3 space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Estimated Overall</span>
                  <span className="font-mono-num text-3xl font-bold" style={{ color: result.overallScore >= 70 ? 'var(--accent-sage)' : 'var(--accent-brass)' }}>
                    {result.overallScore}/100
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl p-2.5" style={{ background: 'var(--bg-surface-muted)' }}>
                    <div className="font-mono-num text-base font-bold">{result.wpm}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>WPM</div>
                  </div>
                  <div className="rounded-xl p-2.5" style={{ background: 'var(--bg-surface-muted)' }}>
                    <div className="font-mono-num text-base font-bold">{result.keywordCoveragePct}%</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Keywords</div>
                  </div>
                  <div className="rounded-xl p-2.5" style={{ background: 'var(--bg-surface-muted)' }}>
                    <div className="font-mono-num text-base font-bold">{result.fillerWords.length}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Fillers</div>
                  </div>
                </div>
                {drill.mode === 'shadowing' && (
                  <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Model word overlap: <strong className="font-mono-num">{result.similarityPct}%</strong>
                  </div>
                )}
                {result.missingKeywords.length > 0 && (
                  <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Try adding: <strong>{result.missingKeywords.join(', ')}</strong>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                Record or enter your response, then click <strong>Score Response</strong> for WPM, keyword coverage, filler detection, and EXP.
              </p>
            )}
          </div>

          <div className="guild-card p-5">
            <h3 className="font-display text-lg font-bold">Self-Check Rubric</h3>
            <div className="mt-3 space-y-2">
              {drill.rubric.map((item, idx) => {
                const checked = checkedRubric.includes(idx);
                return (
                  <button
                    key={idx}
                    onClick={() => toggleRubric(idx)}
                    className="flex w-full items-start gap-2.5 rounded-xl border p-2.5 text-left text-xs"
                    style={{
                      borderColor: checked ? 'var(--accent-sage)' : 'var(--border-subtle)',
                      background: checked ? 'var(--accent-sage-soft)' : 'transparent',
                    }}
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" style={{ color: checked ? 'var(--accent-sage)' : 'var(--text-muted)' }} />
                    <span>{item}</span>
                  </button>
                );
              })}
            </div>
            {drill.tips && (
              <p className="mt-3 text-xs italic" style={{ color: 'var(--text-muted)' }}>
                Tip: {drill.tips}
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
