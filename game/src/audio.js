// Procedural sound: engine hum that follows the throttle, wind that
// follows airspeed, a chime for deliveries, a thud for arrivals that
// read as what happened. No audio files; starts on first input.

export function makeAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.2;
    }
    noise.buffer = buffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
    return true;
  }

  function tone(freq, seconds, type = 'sine', volume = 0.16, delay = 0) {
    if (!ensure() || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
      return muted;
    },
    // Called every frame while flying.
    update(plane, flying) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      const engineLevel = flying && !plane.engineOut ? 0.028 + plane.throttle * 0.05 : 0;
      engineGain.gain.setTargetAtTime(engineLevel, t, 0.12);
      engineOsc.frequency.setTargetAtTime(52 + plane.throttle * 74 + plane.speed * 0.35, t, 0.1);
      const windLevel = flying ? Math.min(0.14, plane.speed / 620) : 0;
      windGain.gain.setTargetAtTime(windLevel, t, 0.2);
    },
    delivery() {
      tone(880, 0.22, 'sine', 0.16);
      tone(1318, 0.34, 'sine', 0.14, 0.1);
    },
    landing(smooth) {
      tone(smooth ? 523 : 392, 0.3, 'triangle', 0.18);
      tone(smooth ? 784 : 330, 0.42, 'triangle', 0.15, 0.13);
    },
    crash() {
      tone(96, 0.7, 'sawtooth', 0.22);
      tone(64, 0.9, 'triangle', 0.2, 0.06);
    },
    stallWarning() {
      tone(1180, 0.14, 'square', 0.05);
    },
    click() {
      tone(660, 0.08, 'triangle', 0.1);
    },
  };
}
