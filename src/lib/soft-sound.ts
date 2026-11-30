'use client';

let lastPlayedAt = 0;
const COOLDOWN_MS = 15000;

/**
 * Plays a gentle, low-volume 2-note sine chime using Web Audio API.
 * Rate-limited to at most once every 15 seconds so it never spams.
 */
export function playSoftNotificationTone(force = false): void {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  if (!force && now - lastPlayedAt < COOLDOWN_MS) return;

  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const startTime = ctx.currentTime;

    const playNote = (freq: number, offset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime + offset);

      gain.gain.setValueAtTime(0.0001, startTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.055, startTime + offset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + offset + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime + offset);
      osc.stop(startTime + offset + duration + 0.02);
    };

    // Soft warm chime (C6 -> E6)
    playNote(1046.5, 0, 0.28);
    playNote(1318.5, 0.12, 0.36);

    lastPlayedAt = now;
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore if browser blocks autoplay before user interaction
  }
}
