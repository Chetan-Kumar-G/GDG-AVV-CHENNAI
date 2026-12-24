// Confetti and sounds, made here: no files to load and nothing anyone else owns.

const COLOURS = ["#4285f4", "#ea4335", "#fbbc04", "#34a853", "#a142f4", "#ff6d9e"];

export function confetti(canvas: HTMLCanvasElement | null, pieces = 220) {
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return;
  const w = (canvas.width = canvas.clientWidth);
  const h = (canvas.height = canvas.clientHeight);
  const bits = Array.from({ length: pieces }, (_, i) => {
    const left = i % 2 === 0; // two cannons, from the bottom corners
    return {
      x: left ? 0 : w, y: h,
      vx: (left ? 1 : -1) * (Math.random() * w * 0.011 + 2),
      vy: -(Math.random() * h * 0.02 + h * 0.008),
      size: Math.random() * 8 + 6, spin: Math.random() * 6, colour: COLOURS[i % COLOURS.length],
    };
  });
  const start = performance.now();
  const frame = (now: number) => {
    ctx.clearRect(0, 0, w, h);
    if (now - start > 5000) return;
    for (const b of bits) {
      b.vy += h * 0.00028;
      b.vx *= 0.99;
      b.vy *= 0.99;
      b.x += b.vx;
      b.y += b.vy;
      b.spin += 0.15;
      ctx.fillStyle = b.colour;
      ctx.fillRect(b.x, b.y, b.size, b.size * Math.abs(Math.cos(b.spin)));
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

let audio: AudioContext | undefined;
function context() {
  audio ??= new AudioContext();
  void audio.resume(); // browsers only start sound after a tap
  return audio;
}

function tone(freq: number, at: number, length: number, type: OscillatorType = "sine", volume = 0.2, slideTo = freq) {
  const ac = context();
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const t = ac.currentTime + at;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.linearRampToValueAtTime(slideTo, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + length);
}

/** A burst of hiss, the raw material for drums and clapping. */
function noise(at: number, length: number, volume: number, pitch: number) {
  const ac = context();
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * length), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  const gain = ac.createGain();
  const t = ac.currentTime + at;
  source.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.value = pitch;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  source.connect(filter).connect(gain).connect(ac.destination);
  source.start(t);
}

export const sounds = {
  "Drum roll": () => {
    for (let t = 0; t < 3; t += 0.045) noise(t, 0.08, 0.15 + t * 0.12, 220);
    noise(3.05, 1.2, 0.8, 4000); // cymbal
    tone(110, 3.05, 0.5, "sine", 0.6, 50);
  },
  Applause: () => {
    for (let i = 0; i < 350; i++) noise(Math.random() * 3.5, 0.05, 0.08 + Math.random() * 0.15, 900 + Math.random() * 1500);
  },
  "Air horn": () => {
    for (const [at, length] of [[0, 0.25], [0.3, 0.25], [0.6, 0.9]]) for (const f of [466, 587, 698]) tone(f, at, length, "sawtooth", 0.12);
  },
  Fanfare: () => {
    [523, 659, 784].forEach((f, i) => tone(f, i * 0.16, 0.2, "square", 0.12));
    for (const f of [523, 659, 784, 1047]) tone(f, 0.5, 1, "square", 0.07);
  },
  Correct: () => {
    tone(880, 0, 0.12);
    tone(1319, 0.12, 0.4);
  },
  Wrong: () => tone(150, 0, 0.7, "sawtooth", 0.25, 110),
  "Sad trombone": () => [311, 294, 277, 247].forEach((f, i) => tone(f, i * 0.42, i === 3 ? 1.1 : 0.38, "sawtooth", 0.15, i === 3 ? 220 : f)),
  Alarm: () => {
    for (let i = 0; i < 8; i++) tone(988, i * 0.3, 0.18, "square", 0.18);
  },
  Tick: () => tone(1200, 0, 0.05, "square", 0.1),
};
export type Sound = keyof typeof sounds;
