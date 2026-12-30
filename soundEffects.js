(function () {
  'use strict';

  const storageKey = 'ib2_sound_enabled';
  let enabled = true;
  try { enabled = localStorage.getItem(storageKey) !== 'false'; }
  catch (error) { console.warn('無法讀取音效設定：', error); }
  let audio = null;
  let noise = null;

  function getAudio() {
    if (audio) return audio;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    audio = new AudioContext();
    const buffer = audio.createBuffer(1, audio.sampleRate * .5, audio.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    noise = buffer;
    return audio;
  }

  function tone(frequency, duration, type, volume, endFrequency, delay) {
    if (!enabled) return;
    const context = getAudio();
    if (!context) return;
    if (context.state === 'suspended') context.resume().catch(error => console.warn('音效音訊啟動失敗：', error));
    const start = context.currentTime + (delay || 0);
    const oscillator = context.createOscillator(), gain = context.createGain();
    oscillator.type = type || 'sine';
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002, volume || .08), start + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(gain); gain.connect(context.destination);
    oscillator.start(start); oscillator.stop(start + duration + .02);
  }

  function noiseBurst(duration, volume, frequency) {
    if (!enabled) return;
    const context = getAudio();
    if (!context || !noise) return;
    if (context.state === 'suspended') context.resume().catch(error => console.warn('音效音訊啟動失敗：', error));
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
    source.buffer = noise; filter.type = 'lowpass'; filter.frequency.value = frequency || 1400;
    gain.gain.setValueAtTime(volume || .08, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(.0001, context.currentTime + duration);
    source.connect(filter); filter.connect(gain); gain.connect(context.destination);
    source.start(); source.stop(context.currentTime + duration);
  }

  const effects = {
    slash() { tone(420, .13, 'sawtooth', .075, 95); noiseBurst(.08, .045, 1800); },
    fireball() { tone(180, .22, 'sawtooth', .07, 720); },
    explosion() { noiseBurst(.35, .14, 700); tone(95, .3, 'sine', .11, 42); },
    ice() { tone(1400, .18, 'triangle', .06, 240); noiseBurst(.12, .04, 3600); },
    holy() { tone(660, .35, 'sine', .06, 990); tone(880, .45, 'sine', .045, 1320, .05); },
    shield() { tone(440, .5, 'sine', .05, 660); tone(554, .5, 'sine', .045, 830); tone(659, .55, 'sine', .04, 990); },
    interrupt() { tone(1700, .12, 'square', .08, 760); tone(2200, .2, 'triangle', .045, 1200, .07); },
    alert() { tone(880, .18, 'square', .09, 880); tone(660, .2, 'square', .08, 660, .28); }
  };

  function syncButtons() {
    document.querySelectorAll('.sound-toggle').forEach(button => {
      button.textContent = enabled ? '🔊 音效開啟' : '🔇 音效關閉';
      button.setAttribute('aria-pressed', String(enabled));
    });
  }

  document.addEventListener('pointerdown', () => {
    if (enabled && !audio) getAudio();
  }, { once: true });
  document.addEventListener('click', event => {
    if (!event.target.closest('.sound-toggle')) return;
    enabled = !enabled;
    try { localStorage.setItem(storageKey, String(enabled)); }
    catch (error) { console.warn('無法儲存音效設定：', error); }
    if (enabled) {
      const context = getAudio();
      if (context && context.state === 'suspended') context.resume().catch(error => console.warn('音效音訊啟動失敗：', error));
    }
    syncButtons();
  });
  syncButtons();
  window.IBSound = {
    play(name) { if (effects[name]) effects[name](); },
    enabled: () => enabled
  };
})();
