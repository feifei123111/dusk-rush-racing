// All sound is synthesised live with WebAudio: an engine hum that follows
// the speed, a skid hush, and short beeps and chimes. No audio files ship,
// and nothing plays until the player first presses a key or clicks.
export function createAudio() {
  const audio = {
    ctx: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    skidGain: null,
    muted: false,
    ready: false,

    ensure() {
      if (this.ready) {
        if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
        return;
      }
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        this.ctx = new Ctx();
        this.ready = true;
        // Engine: two detuned saws through a lowpass.
        this.engineOsc = this.ctx.createOscillator();
        this.engineOsc.type = 'sawtooth';
        this.engineOsc2 = this.ctx.createOscillator();
        this.engineOsc2.type = 'square';
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 900;
        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0;
        this.engineOsc.connect(filter);
        this.engineOsc2.connect(filter);
        filter.connect(this.engineGain);
        this.engineGain.connect(this.ctx.destination);
        this.engineOsc.start();
        this.engineOsc2.start();
        // Skid: looped noise through a bandpass.
        const len = this.ctx.sampleRate * 1;
        const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;
        const band = this.ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.value = 1100;
        this.skidGain = this.ctx.createGain();
        this.skidGain.gain.value = 0;
        noise.connect(band);
        band.connect(this.skidGain);
        this.skidGain.connect(this.ctx.destination);
        noise.start();
      } catch {
        this.ready = false;
      }
    },

    setEngine(ratio, throttle, skidding) {
      if (!this.ready || this.muted) {
        if (this.engineGain) this.engineGain.gain.value = 0;
        if (this.skidGain) this.skidGain.gain.value = 0;
        return;
      }
      const freq = 58 + ratio * 230 + (throttle ? 14 : 0);
      this.engineOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.06);
      this.engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, this.ctx.currentTime, 0.06);
      this.engineGain.gain.setTargetAtTime(throttle ? 0.05 + ratio * 0.05 : 0.02, this.ctx.currentTime, 0.1);
      this.skidGain.gain.setTargetAtTime(skidding ? 0.06 : 0, this.ctx.currentTime, 0.08);
    },

    beep(freq, dur = 0.14) {
      if (!this.ready || this.muted) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.16, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + dur);
    },

    countdown() {
      this.beep(440, 0.12);
    },

    chime() {
      this.beep(660, 0.1);
      setTimeout(() => this.beep(990, 0.16), 90);
    },

    fanfare() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((freq, i) => {
        setTimeout(() => this.beep(freq, 0.22), i * 130);
      });
    },

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    },
  };
  return audio;
}
