/** Bleating: a synthesized "baa" made with Web Audio, no recorded sounds. Muted from the tray menu. */

export interface BleatShape { pitch: number; length: number; vibrato: number }

const COOLDOWN = 1.5; // s between two bleats, so a flock does not bleat in chorus

let muted = false;
let lastBleat = -Infinity;
let context: AudioContext | null = null;

export function setMuted(value: boolean): void {
  muted = value;
}

export function isMuted(): boolean {
  return muted;
}

/** Whether enough time has passed since the last bleat. */
export function canBleat(now: number, last: number): boolean {
  return now - last >= COOLDOWN * 1000;
}

/** Random voice for one bleat: pitch 260–340 Hz, 0.45–0.75 s long, 5–7 Hz vibrato. */
export function bleatShape(random: () => number = Math.random): BleatShape {
  return { pitch: 260 + random() * 80, length: 0.45 + random() * 0.3, vibrato: 5 + random() * 2 };
}

/** Bleats now unless the sound is muted or the last bleat was too recent. */
export function maybeBleat(now: number, random: () => number = Math.random): void {
  if (muted || !canBleat(now, lastBleat)) return;
  lastBleat = now;
  playBleat(bleatShape(random));
}

function playBleat(shape: BleatShape): void {
  try {
    context ??= new AudioContext();
  } catch {
    return; // no audio in this environment: stay silent
  }
  const audio = context;
  void audio.resume().catch(() => undefined); // webviews may start suspended
  const start = audio.currentTime;
  const end = start + shape.length;

  // Sawtooth voice that glides down a little, like a real "baa"
  const voice = audio.createOscillator();
  voice.type = "sawtooth";
  voice.frequency.setValueAtTime(shape.pitch * 1.08, start);
  voice.frequency.linearRampToValueAtTime(shape.pitch * 0.92, end);

  // Vibrato: a slow wobble on the pitch
  const wobble = audio.createOscillator();
  wobble.frequency.value = shape.vibrato;
  const depth = audio.createGain();
  depth.gain.value = shape.pitch * 0.04;
  wobble.connect(depth).connect(voice.frequency);

  // Band-pass around an "a" vowel, so it sounds like a throat and not a buzzer
  const vowel = audio.createBiquadFilter();
  vowel.type = "bandpass";
  vowel.frequency.value = 900;
  vowel.Q.value = 2;

  const envelope = audio.createGain();
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(0.25, start + 0.05);
  envelope.gain.setValueAtTime(0.25, end - 0.12);
  envelope.gain.linearRampToValueAtTime(0, end);

  voice.connect(vowel).connect(envelope).connect(audio.destination);
  voice.start(start);
  wobble.start(start);
  voice.stop(end);
  wobble.stop(end);
}
