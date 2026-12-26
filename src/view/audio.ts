// Everything you hear is made here, from oscillators and noise. No files.

const EFFECTS_LEVEL = 0.5;
const MUSIC_LEVEL = 0.3;

let context: AudioContext | null = null;
let effects: GainNode;
let music: GainNode;
let musicDip: GainNode;
let noise: AudioBuffer;
let effectsVolume = 0.8;
let musicVolume = 0.6;
const lastPlayed: Record<string, number> = {};

function wire(audio: AudioContext): void {
  const squeeze = audio.createDynamicsCompressor();
  squeeze.connect(audio.destination);
  effects = audio.createGain();
  effects.gain.value = EFFECTS_LEVEL * effectsVolume;
  effects.connect(squeeze);
  music = audio.createGain();
  music.gain.value = MUSIC_LEVEL * musicVolume;
  music.connect(squeeze);
  musicDip = audio.createGain();
  musicDip.connect(music);
  noise = audio.createBuffer(1, audio.sampleRate * 0.5, audio.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
}

/** Browsers allow sound only after a touch, so every touch calls this. */
export function unlock(): void {
  try {
    if (!context) {
      context = new AudioContext();
      wire(context);
    }
    if (context.state !== 'running') context.resume().catch(() => {});
  } catch {
    // The game plays fine silent.
  }
}
export function suspend(): void {
  context?.suspend().catch(() => {});
  beat = -1;
}

/** 0 is silent, 1 is as loud as it gets. */
export function setVolumes(forMusic: number, forEffects: number): void {
  musicVolume = forMusic;
  effectsVolume = forEffects;
  if (!context) return;
  effects.gain.value = EFFECTS_LEVEL * forEffects;
  music.gain.value = MUSIC_LEVEL * forMusic;
}

/** The music steps back for a moment, so the big sounds land. */
function duck(to: number, seconds: number): void {
  if (!context) return;
  const now = context.currentTime;
  musicDip.gain.cancelScheduledValues(now);
  musicDip.gain.setValueAtTime(1, now);
  musicDip.gain.linearRampToValueAtTime(to, now + 0.02);
  musicDip.gain.linearRampToValueAtTime(1, now + 0.02 + seconds);
}

/** False if there is no sound yet, or the same sound has only just started. */
function ready(name: string, gap: number): boolean {
  if (!context || context.state !== 'running') return false;
  if (context.currentTime - (lastPlayed[name] ?? -9) < gap) return false;
  lastPlayed[name] = context.currentTime;
  return true;
}

type Note = {
  wave: OscillatorType;
  from: number;
  to?: number;
  lasts: number;
  loud: number;
  after?: number;
};

function note(
  { wave, from, to = from, lasts, loud, after = 0 }: Note,
  output: AudioNode = effects,
) {
  const audio = context!;
  const start = audio.currentTime + after;
  const voice = audio.createOscillator();
  const level = audio.createGain();
  voice.type = wave;
  voice.frequency.setValueAtTime(from, start);
  voice.frequency.exponentialRampToValueAtTime(to, start + lasts);
  level.gain.setValueAtTime(loud, start);
  level.gain.exponentialRampToValueAtTime(0.001, start + lasts);
  voice.connect(level);
  level.connect(output);
  voice.start(start);
  voice.stop(start + lasts);
}

function hiss(from: number, lasts: number, loud: number, after = 0, output: AudioNode = effects) {
  const audio = context!;
  const start = audio.currentTime + after;
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const level = audio.createGain();
  source.buffer = noise;
  filter.type = from > 5000 ? 'highpass' : 'lowpass';
  filter.frequency.setValueAtTime(from, start);
  if (from <= 5000) filter.frequency.exponentialRampToValueAtTime(80, start + lasts);
  level.gain.setValueAtTime(loud, start);
  level.gain.exponentialRampToValueAtTime(0.001, start + lasts);
  source.connect(filter);
  filter.connect(level);
  level.connect(output);
  source.start(start);
  source.stop(start + lasts);
}

const tune = (wave: OscillatorType, pitches: number[], gap: number, lasts: number, loud: number) =>
  pitches.forEach((from, i) => note({ wave, from, lasts, loud, after: i * gap }));
const semi = (n: number) => 2 ** (n / 12);

export const sounds = {
  shoot(tool: number): void {
    if (!ready('shoot', 0.06)) return;
    if (tool === 0) note({ wave: 'sine', from: 420, to: 210, lasts: 0.07, loud: 0.09 });
    if (tool === 1) {
      note({ wave: 'square', from: 900, to: 300, lasts: 0.03, loud: 0.035 });
      hiss(4000, 0.03, 0.07);
    }
    if (tool === 2) note({ wave: 'triangle', from: 620, to: 260, lasts: 0.12, loud: 0.13 });
    if (tool === 3) note({ wave: 'sine', from: 1300, to: 1750, lasts: 0.07, loud: 0.05 });
    if (tool === 4) note({ wave: 'sine', from: 170, to: 340, lasts: 0.16, loud: 0.2 });
  },
  /** Every biscuit in a row is a semitone higher. */
  crumble(streak: number): void {
    if (!ready('crumble', 0.045)) return;
    const from = 290 * semi(Math.min(streak, 24));
    note({ wave: 'triangle', from, to: from * 0.5, lasts: 0.09, loud: 0.26 });
  },
  crash(): void {
    if (!ready('crash', 0.08)) return;
    hiss(1900, 0.22, 0.42);
    note({ wave: 'triangle', from: 240, to: 70, lasts: 0.18, loud: 0.34 });
  },
  blast(): void {
    if (!ready('blast', 0.1)) return;
    hiss(1100, 0.28, 0.42);
    note({ wave: 'sine', from: 120, to: 40, lasts: 0.24, loud: 0.42 });
  },
  freeze(): void {
    if (ready('freeze', 0.14))
      note({ wave: 'sine', from: 1900, to: 2700, lasts: 0.08, loud: 0.06 });
  },
  /** More elves, more notes. */
  joined(count: number): void {
    if (!ready('joined', 0.1)) return;
    duck(0.5, 0.5);
    const steps = [0, 4, 7, 12, 16, 19, 24];
    const many = Math.max(2, Math.min(steps.length, 1 + Math.ceil(Math.sqrt(count))));
    steps.slice(0, many).forEach((step, i) => {
      note({ wave: 'triangle', from: 523 * semi(step), lasts: 0.22, loud: 0.24, after: i * 0.05 });
    });
  },
  newTool(): void {
    if (!ready('tool', 0.1)) return;
    duck(0.3, 0.8);
    hiss(2600, 0.1, 0.4);
    note({ wave: 'square', from: 150, to: 75, lasts: 0.1, loud: 0.28 });
    tune('triangle', [392, 587, 784, 1175], 0.06, 0.3, 0.24);
  },
  climb(share: number): void {
    if (!ready('climb', 0.07)) return;
    const from = 330 + share * 520;
    note({ wave: 'square', from, lasts: 0.035, loud: 0.05 });
  },
  climbed(): void {
    if (ready('climbed', 0.2)) tune('triangle', [784, 1047, 1568], 0.06, 0.25, 0.22);
  },
  lost(count: number): void {
    if (!ready('lost', 0.09)) return;
    const loud = Math.min(0.42, 0.18 + count * 0.02);
    note({ wave: 'sawtooth', from: 330, to: 110, lasts: 0.2, loud: loud * 0.6 });
    note({ wave: 'sine', from: 150, to: 50, lasts: 0.2, loud });
  },
  warn(): void {
    if (ready('warn', 0.3)) {
      [0, 0.18, 0.36].forEach((after) =>
        note({ wave: 'square', from: 880, lasts: 0.09, loud: 0.08, after }),
      );
    }
  },
  slam(): void {
    if (!ready('slam', 0.2)) return;
    duck(0.2, 0.8);
    hiss(800, 0.3, 0.6);
    note({ wave: 'sine', from: 120, to: 32, lasts: 0.4, loud: 0.7 });
  },
  boss(): void {
    if (!ready('boss', 1)) return;
    duck(0.1, 1.6);
    [0, 0.32, 0.64].forEach((after) => {
      note({ wave: 'sawtooth', from: 110, to: 104, lasts: 0.28, loud: 0.26, after });
      note({ wave: 'sawtooth', from: 165, to: 155, lasts: 0.28, loud: 0.16, after });
    });
  },
  won(): void {
    if (!ready('end', 0.5)) return;
    duck(0, 2);
    tune('triangle', [523, 659, 784, 1047, 784, 1047, 1319], 0.12, 0.36, 0.26);
  },
  gone(): void {
    if (!ready('end', 0.5)) return;
    duck(0, 2);
    tune('triangle', [392, 370, 349, 262], 0.2, 0.42, 0.26);
  },
  star(number: number): void {
    note1('star', 660 * semi(number * 4));
  },
  tap(): void {
    if (!ready('tap', 0.05)) return;
    note({ wave: 'square', from: 260, to: 200, lasts: 0.05, loud: 0.1 });
    note({ wave: 'triangle', from: 520, to: 660, lasts: 0.12, loud: 0.18, after: 0.04 });
  },
};
function note1(name: string, from: number): void {
  if (!ready(name, 0.05)) return;
  note({ wave: 'triangle', from, lasts: 0.4, loud: 0.3 });
  note({ wave: 'sine', from: from * 2, lasts: 0.5, loud: 0.12, after: 0.03 });
}

// ---- the march: sleigh bells and a bass in D minor. The worse it gets, the more of the band plays ----

const LENGTH = 0.225;
const ROOTS = [0, 0, -4, -2, 0, 3, -5, -5];
const MELODY = [12, -1, 12, 14, 15, -1, 14, 12, 10, -1, 7, -1, 8, 7, -1, -1];
const ANSWER = [15, -1, 14, 12, 10, -1, 12, -1, 7, -1, 3, 5, 7, -1, -1, -1];
let beat = -1;
let nextBeat = 0;

function play(n: number, after: number, heat: number): void {
  const step = n % 8;
  const bar = Math.floor(n / 8);
  const root = 73.4 * semi(ROOTS[bar % 8]);
  const bells = step % 2 ? 0.05 : 0.11;
  hiss(7500, 0.05, bells, after, musicDip);
  if (step % 4 === 0) {
    note({ wave: 'triangle', from: root, lasts: 0.36, loud: 0.42, after }, musicDip);
    note({ wave: 'sine', from: 115, to: 45, lasts: 0.14, loud: 0.5, after }, musicDip);
  } else if (step % 2 === 0) {
    note({ wave: 'triangle', from: root * 2, lasts: 0.16, loud: 0.22, after }, musicDip);
    hiss(2400, 0.08, 0.13, after, musicDip);
  }
  const line = bar % 4 < 2 ? MELODY : ANSWER;
  const tone = line[n % 16];
  if (tone >= 0) {
    const from = 293.7 * semi(tone);
    note({ wave: 'triangle', from, lasts: 0.3, loud: 0.17, after }, musicDip);
    if (heat > 0.5)
      note({ wave: 'square', from: from / 2, lasts: 0.2, loud: 0.05, after }, musicDip);
  }
  if (heat > 0.25 && step % 2 === 1) {
    note({ wave: 'triangle', from: root * 3, lasts: 0.1, loud: 0.12, after }, musicDip);
  }
  if (heat > 0.75 && step % 4 === 2) {
    note({ wave: 'sawtooth', from: root * 2, lasts: 0.3, loud: 0.09, after }, musicDip);
  }
}

/** Call every frame. heat 0 to 1: how bad it is. null stops it. */
export function playMusic(heat: number | null): void {
  if (!context || context.state !== 'running') return;
  if (heat === null || musicVolume === 0) {
    beat = -1;
    return;
  }
  const now = context.currentTime;
  if (beat < 0 || nextBeat < now - 0.5) {
    beat = 0;
    nextBeat = now + 0.06;
  }
  while (nextBeat < now + 0.2) {
    play(beat++, nextBeat - now, heat);
    nextBeat += LENGTH;
  }
}
