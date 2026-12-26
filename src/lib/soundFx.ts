let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'triangle',
  volume = 0.08,
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
  gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + startOffset + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.02);
}

export function playSfx(
  kind: 'correct' | 'wrong' | 'xp' | 'levelup' | 'boss' | 'claim',
  enabled: boolean,
): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    switch (kind) {
      case 'correct':
        playTone(ctx, 523.25, 0, 0.14, 'triangle', 0.08);
        playTone(ctx, 659.25, 0.08, 0.18, 'triangle', 0.09);
        break;
      case 'wrong':
        playTone(ctx, 220, 0, 0.16, 'sawtooth', 0.045);
        playTone(ctx, 185, 0.09, 0.22, 'sawtooth', 0.04);
        break;
      case 'xp':
        playTone(ctx, 740, 0, 0.1, 'sine', 0.06);
        break;
      case 'claim':
        playTone(ctx, 587.33, 0, 0.12, 'triangle', 0.08);
        playTone(ctx, 880, 0.09, 0.22, 'triangle', 0.09);
        break;
      case 'levelup':
        playTone(ctx, 523.25, 0, 0.16, 'triangle', 0.09);
        playTone(ctx, 659.25, 0.12, 0.16, 'triangle', 0.09);
        playTone(ctx, 783.99, 0.24, 0.18, 'triangle', 0.09);
        playTone(ctx, 1046.5, 0.36, 0.42, 'triangle', 0.11);
        break;
      case 'boss':
        playTone(ctx, 146.83, 0, 0.35, 'sawtooth', 0.05);
        playTone(ctx, 138.59, 0.2, 0.42, 'sawtooth', 0.05);
        break;
    }
  } catch {
    // Ignore autoplay restrictions gracefully.
  }
}
