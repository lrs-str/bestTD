// Tiny WebAudio sounds. iOS needs a first tap ("unlock") before audio plays.
let ctx = null;
let on = (() => { try { return localStorage.getItem('agtd-sound') !== 'off'; } catch { return true; } })();
export const soundOn = () => on;
export function toggleSound() { on = !on; try { localStorage.setItem('agtd-sound', on ? 'on' : 'off'); } catch {} if (on) sound('ok'); }

function tone(freq, start, dur, type = 'sine', vol = 0.18) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, ctx.currentTime + start);
  g.gain.linearRampToValueAtTime(vol, ctx.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + start); o.stop(ctx.currentTime + start + dur + 0.02);
}

export function sound(name) {
  try {
    if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); }
    if (ctx.state === 'suspended') ctx.resume();
    if (!on || name === 'unlock') { if (name === 'unlock') tone(1, 0, 0.01, 'sine', 0.0001); return; }
    switch (name) {
      case 'ok': tone(660, 0, 0.12); tone(990, 0.07, 0.14); break;
      case 'wrong': tone(160, 0, 0.25, 'sawtooth', 0.12); break;
      case 'tick': tone(520, 0, 0.1, 'triangle'); break;
      case 'go': tone(880, 0, 0.25, 'triangle', 0.22); break;
      case 'join': tone(740, 0, 0.1); tone(1100, 0.08, 0.12); break;
      case 'done': [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.1, 0.25, 'triangle', 0.2)); break;
    }
  } catch {}
}
