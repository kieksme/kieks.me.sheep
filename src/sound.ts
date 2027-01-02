/**
 * Synthesized sounds made with Web Audio, no recorded files: a bleat, a fart and a jump.
 * Silent by default; the settings window or the tray turns them on.
 */

export interface BleatShape { pitch: number; length: number; vibrato: number }
export interface FartShape { pitch: number; length: number; grit: number }
export interface JumpShape { from: number; to: number; length: number }

const COOLDOWN = 1.5; // s between two bleats, so a flock does not bleat in chorus
const FART_COOLDOWN = 1; // s
const JUMP_COOLDOWN = 0.4; // s
const TAKE_OFF_SPEED = 150; // px/s upwards that counts as a jump

let muted = true;
let lastBleat = -Infinity;
let lastFart = -Infinity;
let lastJump = -Infinity;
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

/** Random voice for one fart: low pitch, 0.35–0.65 s, some grit in the noise. */
export function fartShape(random: () => number = Math.random): FartShape {
  return { pitch: 70 + random() * 40, length: 0.35 + random() * 0.3, grit: 0.5 + random() * 0.5 };
}

/** Random shape for one jump: a pitch sweep up from the ground, 0.22–0.3 s. */
export function jumpShape(random: () => number = Math.random): JumpShape {
  return { from: 300 + random() * 80, to: 700 + random() * 150, length: 0.22 + random() * 0.08 };
}

/** Whether a sheep has started to fart, given its action now and in the previous frame. */
export function startedFart(action: string, previous: string | undefined): boolean {
  return action === "fart" && previous !== "fart";
}

/** Whether a sheep took off this frame: it moves up fast, after it was not moving up. */
export function tookOff(vy: number, previousVy: number): boolean {
  return vy < -TAKE_OFF_SPEED && previousVy >= -10;
}

/** Plays a fart now unless muted or the last one was too recent. */
export function maybeFart(now: number, random: () => number = Math.random): void {
  if (muted || now - lastFart < FART_COOLDOWN * 1000) return;
  lastFart = now;
  playFart(fartShape(random));
}

/** Plays a jump now unless muted or the last one was too recent. */
export function maybeJump(now: number, random: () => number = Math.random): void {
  if (muted || now - lastJump < JUMP_COOLDOWN * 1000) return;
  lastJump = now;
  playJump(jumpShape(random));
}

function audioContext(): AudioContext | null {
  try {
    context ??= new AudioContext();
  } catch {
    return null; // no audio in this environment: stay silent
  }
  void context.resume().catch(() => undefined); // webviews may start suspended
  return context;
}

function playFart(shape: FartShape): void {
  const audio = audioContext();
  if (!audio) return;
  const start = audio.currentTime;
  const end = start + shape.length;

  // Low sawtooth that sinks, with a fast flutter on the volume
  const voice = audio.createOscillator();
  voice.type = "sawtooth";
  voice.frequency.setValueAtTime(shape.pitch, start);
  voice.frequency.linearRampToValueAtTime(shape.pitch * 0.7, end);
  const flutter = audio.createOscillator();
  flutter.frequency.value = 28;
  const flutterDepth = audio.createGain();
  flutterDepth.gain.value = 0.05;
  const body = audio.createGain();
  body.gain.value = 0.6;
  flutter.connect(flutterDepth).connect(body.gain);

  // Noise for the grit, shaped by a low-pass so it sounds wet, not hissing
  const noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * shape.length), audio.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * shape.grit;
  const source = audio.createBufferSource();
  source.buffer = noise;
  const wet = audio.createBiquadFilter();
  wet.type = "lowpass";
  wet.frequency.value = 400;

  const envelope = audio.createGain();
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(0.3, start + 0.02);
  envelope.gain.linearRampToValueAtTime(0, end);

  voice.connect(body).connect(envelope);
  source.connect(wet).connect(envelope);
  envelope.connect(audio.destination);
  voice.start(start);
  flutter.start(start);
  source.start(start);
  voice.stop(end);
  flutter.stop(end);
  source.stop(end);
}

function playJump(shape: JumpShape): void {
  const audio = audioContext();
  if (!audio) return;
  const start = audio.currentTime;
  const end = start + shape.length;

  // A spring: the pitch sweeps up quickly, then the sound dies away
  const spring = audio.createOscillator();
  spring.type = "triangle";
  spring.frequency.setValueAtTime(shape.from, start);
  spring.frequency.exponentialRampToValueAtTime(shape.to, start + shape.length * 0.5);
  spring.frequency.exponentialRampToValueAtTime(shape.from, end);

  const envelope = audio.createGain();
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(0.2, start + 0.01);
  envelope.gain.linearRampToValueAtTime(0, end);

  spring.connect(envelope).connect(audio.destination);
  spring.start(start);
  spring.stop(end);
}

function playBleat(shape: BleatShape): void {
  const audio = audioContext();
  if (!audio) return;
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
