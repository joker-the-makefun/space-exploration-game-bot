// Small sounds made by the browser itself: no audio files, nothing fetched.
// The context starts on the first user gesture, as browsers require, and every
// call before that is a no-op. Thrust is a low sawtooth hum whose gain follows
// the engine; the rest are short pings and chimes.
export function createAudio() {
  const audio = { context: null, master: null, thrustOsc: null, thrustGain: null, muted: false };

  audio.ensure = function ensure() {
    if (audio.context !== null) {
      if (audio.context.state === 'suspended') audio.context.resume();
      return;
    }
    try {
      const Context = window.AudioContext ?? window.webkitAudioContext;
      if (!Context) return;
      audio.context = new Context();
      audio.master = audio.context.createGain();
      audio.master.gain.value = 0.16;
      audio.master.connect(audio.context.destination);
      audio.thrustOsc = audio.context.createOscillator();
      audio.thrustOsc.type = 'sawtooth';
      audio.thrustOsc.frequency.value = 52;
      audio.thrustGain = audio.context.createGain();
      audio.thrustGain.gain.value = 0;
      const filter = audio.context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      audio.thrustOsc.connect(filter);
      filter.connect(audio.thrustGain);
      audio.thrustGain.connect(audio.master);
      audio.thrustOsc.start();
    } catch {
      audio.context = null;
    }
  };

  audio.setThrust = function setThrust(on) {
    if (audio.context === null || audio.thrustGain === null) return;
    const target = on && !audio.muted ? 0.5 : 0;
    audio.thrustGain.gain.setTargetAtTime(target, audio.context.currentTime, 0.08);
  };

  function tone(frequency, duration, type, volume, delay) {
    if (audio.context === null || audio.master === null || audio.muted) return;
    const start = audio.context.currentTime + (delay ?? 0);
    const osc = audio.context.createOscillator();
    const gain = audio.context.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  audio.ping = function ping() {
    tone(880, 0.35, 'sine', 0.5);
    tone(1318, 0.3, 'sine', 0.25, 0.05);
  };

  audio.chime = function chime() {
    tone(523, 0.5, 'triangle', 0.5);
    tone(659, 0.5, 'triangle', 0.45, 0.09);
    tone(784, 0.7, 'triangle', 0.5, 0.18);
  };

  audio.clunk = function clunk() {
    tone(140, 0.18, 'square', 0.35);
    tone(90, 0.25, 'square', 0.3, 0.08);
  };

  audio.alarm = function alarm() {
    tone(220, 0.4, 'square', 0.3);
    tone(185, 0.4, 'square', 0.3, 0.22);
  };

  return audio;
}
