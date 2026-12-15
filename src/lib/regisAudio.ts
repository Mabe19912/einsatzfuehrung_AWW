// Authentic Dräger REGIS 300 Piezo Alarm Audio Synthesizer (Web Audio API)
// Zero external assets required; gracefully handles autoplay restrictions.

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {
      // Ignored if triggered outside user gesture
    });
  }
  return sharedAudioCtx;
}

export function unlockRegisAudio(): void {
  getAudioContext();
}

export function playRegisKeyClick(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(1450, now);
  gain.gain.setValueAtTime(0.035, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.04);
}

/**
 * Plays authentic high-pitched Dräger REGIS 300 piezo warning tones:
 * - 'check_1_3': Double piezo beep (1/3 Druckkontrolle)
 * - 'check_2_3': Triple urgent piezo beep (2/3 Rückzugs- / Druckkontrolle)
 * - 'zero': High-urgency alternating continuous alarm burst (0-Minuten-Alarm)
 */
export function playRegisAlarmTone(
  level: 'check_1_3' | 'check_2_3' | 'zero',
  muted: boolean
): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const scheduleBeep = (startOffset: number, duration: number, freq: number, vol = 0.14) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, now + startOffset);
    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.linearRampToValueAtTime(vol, now + startOffset + 0.01);
    gain.gain.setValueAtTime(vol, now + startOffset + duration - 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.01);
  };

  if (level === 'check_1_3') {
    scheduleBeep(0, 0.14, 2850, 0.12);
    scheduleBeep(0.22, 0.14, 2850, 0.12);
  } else if (level === 'check_2_3') {
    scheduleBeep(0, 0.13, 3050, 0.14);
    scheduleBeep(0.19, 0.13, 3050, 0.14);
    scheduleBeep(0.38, 0.18, 3250, 0.14);
  } else {
    // 0-Minuten-Daueralarm (hochfrequent alternierend)
    scheduleBeep(0, 0.16, 3300, 0.18);
    scheduleBeep(0.18, 0.16, 2650, 0.18);
    scheduleBeep(0.36, 0.16, 3300, 0.18);
    scheduleBeep(0.54, 0.16, 2650, 0.18);
  }
}
