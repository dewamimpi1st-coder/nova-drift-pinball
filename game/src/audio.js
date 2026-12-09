// Nova Drift Pinball: sound. Every sound is synthesised with the Web Audio
// API — short oscillator blips and filtered noise — so the game ships no
// audio files and plays offline. The audio context is created on the first
// user gesture, and every call is guarded, so a browser without audio still
// plays the game silently.

export function makeAudio() {
  return { ctx: null, muted: false, master: null };
}

export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') {
      audio.ctx.resume();
    }
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) {
      return;
    }
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.22;
    audio.master.connect(audio.ctx.destination);
  } catch (err) {
    audio.ctx = null;
  }
}

function tone(audio, freq, dur, type, vol, slideTo) {
  if (!audio.ctx || audio.muted || !audio.master) {
    return;
  }
  try {
    const now = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(vol || 0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  } catch (err) {
    // A sound that fails must never break the game.
  }
}

function noise(audio, dur, vol, low) {
  if (!audio.ctx || audio.muted || !audio.master) {
    return;
  }
  try {
    const now = audio.ctx.currentTime;
    const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
    const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = audio.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low || 1200;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    src.start(now);
  } catch (err) {
    // A sound that fails must never break the game.
  }
}

export function playFlipper(audio) {
  tone(audio, 220, 0.06, 'square', 0.25, 440);
}

export function playBumper(audio) {
  tone(audio, 180, 0.12, 'sine', 0.7, 60);
  noise(audio, 0.05, 0.3, 3000);
}

export function playSling(audio) {
  tone(audio, 320, 0.07, 'triangle', 0.4, 180);
}

export function playTarget(audio) {
  tone(audio, 880, 0.1, 'square', 0.35, 1320);
}

export function playLane(audio) {
  tone(audio, 660, 0.12, 'sine', 0.4, 990);
}

export function playRamp(audio) {
  tone(audio, 440, 0.25, 'sine', 0.4, 1760);
}

export function playOrbit(audio) {
  tone(audio, 520, 0.2, 'triangle', 0.4, 1560);
}

export function playKickout(audio) {
  tone(audio, 300, 0.18, 'sine', 0.5, 900);
  tone(audio, 450, 0.18, 'sine', 0.3, 1350);
}

export function playLaunch(audio) {
  noise(audio, 0.25, 0.3, 2500);
  tone(audio, 200, 0.3, 'sawtooth', 0.2, 900);
}

export function playDrain(audio) {
  tone(audio, 400, 0.5, 'sawtooth', 0.35, 90);
}

export function playSave(audio) {
  tone(audio, 523, 0.12, 'sine', 0.4);
  tone(audio, 784, 0.18, 'sine', 0.4);
}

export function playNovaMode(audio) {
  const notes = [523, 659, 784, 1047];
  for (let i = 0; i < notes.length; i++) {
    setTimeout(function () {
      tone(audio, notes[i], 0.16, 'sine', 0.45);
    }, i * 90);
  }
}

export function playMultiball(audio) {
  const notes = [392, 523, 659, 784, 1047, 1319];
  for (let i = 0; i < notes.length; i++) {
    setTimeout(function () {
      tone(audio, notes[i], 0.2, 'square', 0.35);
    }, i * 70);
  }
}

export function playJackpot(audio) {
  tone(audio, 1047, 0.15, 'sine', 0.5);
  tone(audio, 1319, 0.25, 'sine', 0.5);
  tone(audio, 1568, 0.35, 'sine', 0.5);
}

export function playGameOver(audio) {
  const notes = [392, 330, 262, 196];
  for (let i = 0; i < notes.length; i++) {
    setTimeout(function () {
      tone(audio, notes[i], 0.3, 'triangle', 0.4);
    }, i * 160);
  }
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
