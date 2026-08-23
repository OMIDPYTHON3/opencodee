/* Nebula Strike — synthesized sound effects via Web Audio API (no external assets) */
window.AudioSys = (function () {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch (e) {
      return false;
    }
  }

  function resume() {
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  function setMuted(m) {
    muted = m;
    if (master) master.gain.value = m ? 0 : 0.5;
  }

  function isMuted() { return muted; }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const bufferSize = ctx.sampleRate * dur;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + dur);
  }

  return {
    ensure,
    resume,
    setMuted,
    isMuted,
    shoot: function () { tone(880, 0.08, 'square', 0.12, 320); },
    enemyShoot: function () { tone(220, 0.12, 'sawtooth', 0.06, 140); },
    explode: function (big) {
      noise(big ? 0.6 : 0.35, big ? 0.7 : 0.45, big ? 500 : 900);
      tone(big ? 90 : 140, big ? 0.4 : 0.25, 'triangle', big ? 0.5 : 0.35, 40);
    },
    hit: function () { tone(300, 0.08, 'triangle', 0.2, 200); },
    powerup: function () {
      tone(523, 0.1, 'sine', 0.25);
      setTimeout(function () { tone(784, 0.1, 'sine', 0.25); }, 90);
      setTimeout(function () { tone(1046, 0.16, 'sine', 0.28); }, 180);
    },
    hurt: function () { tone(180, 0.2, 'sawtooth', 0.3, 70); },
    levelUp: function () {
      tone(392, 0.12, 'square', 0.2);
      setTimeout(function () { tone(523, 0.12, 'square', 0.2); }, 110);
      setTimeout(function () { tone(659, 0.12, 'square', 0.2); }, 220);
      setTimeout(function () { tone(784, 0.22, 'square', 0.24); }, 330);
    },
    gameOver: function () {
      tone(440, 0.2, 'sawtooth', 0.25, 220);
      setTimeout(function () { tone(220, 0.35, 'sawtooth', 0.25, 110); }, 220);
    },
    thrust: function () { noise(0.15, 0.05, 1200); }
  };
})();
