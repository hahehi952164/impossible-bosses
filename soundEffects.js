(function () {
  'use strict';

  const settings = { music: true, effects: true, musicVolume: .36, effectsVolume: .72 };
  const keys = {
    music: 'ib2_music_enabled',
    effects: 'ib2_sound_enabled',
    musicVolume: 'ib2_music_volume',
    effectsVolume: 'ib2_sound_volume'
  };
  Object.keys(keys).forEach(name => {
    try {
      const saved = localStorage.getItem(keys[name]);
      if (name.endsWith('Volume') && saved !== null && Number.isFinite(Number(saved))) {
        settings[name] = Math.max(0, Math.min(1, Number(saved)));
      } else if (name === 'music' || name === 'effects') {
        settings[name] = saved !== 'false';
      }
    } catch (error) { console.warn('無法讀取音訊設定：', error); }
  });

  const queens = {
    fire: {
      intro: '在無盡的烈焰中化為灰燼吧！',
      ultimate: '末日流星雨！',
      rage: '我還沒燃盡！讓你葬身火海！',
      death: '不……我的王座……'
    },
    ice: {
      intro: '感受永恆冰封的絕望！',
      ultimate: '絕對零度！',
      rage: '竟敢傷我……就讓萬物歸於冰封！',
      death: '這片永冬……怎會終結……'
    },
    vamp: {
      intro: '鮮血……真是甜美的盛宴！',
      ultimate: '血色盛宴！',
      rage: '你竟敢讓我流血？我要你的命！',
      death: '我的血月……不可能……'
    },
    dragon: {
      intro: '凡人，竟敢直視真龍的威嚴！',
      ultimate: '滅世龍息！',
      rage: '凡人，見證真龍真正的怒火！',
      death: '龍族的榮耀……不會……熄滅……'
    }
  };
  let context = null;
  let noiseBuffer = null;
  let musicBus = null;
  let effectsBus = null;
  let reverb = null;
  let reverbSend = null;
  let musicTimer = null;
  let nextMusicTime = 0;
  let musicStep = 0;
  let scene = 'lobby';
  let bossId = 'fire';
  let bossRage = 0;
  let bossHealth = 1;
  let bannerTimer = 0;
  let lastRageVoice = 0;

  function makeAudio() {
    if (context) return context;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    try {
      context = new AudioContext();
      const size = Math.floor(context.sampleRate * .45);
      noiseBuffer = context.createBuffer(1, size, context.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

      musicBus = context.createGain();
      musicBus.gain.value = settings.music ? settings.musicVolume : 0;
      musicBus.connect(context.destination);
      effectsBus = context.createGain();
      effectsBus.gain.value = settings.effects ? settings.effectsVolume : 0;
      effectsBus.connect(context.destination);
      reverb = context.createConvolver();
      const impulseLength = Math.floor(context.sampleRate * 1.8);
      const impulse = context.createBuffer(2, impulseLength, context.sampleRate);
      for (let channel = 0; channel < 2; channel++) {
        const data = impulse.getChannelData(channel);
        for (let i = 0; i < impulseLength; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / impulseLength, 2.8);
        }
      }
      reverb.buffer = impulse;
      reverbSend = context.createGain();
      reverbSend.gain.value = .2;
      reverb.connect(reverbSend);
      reverbSend.connect(effectsBus);
      return context;
    } catch (error) {
      console.warn('無法建立 Web Audio 音訊引擎：', error);
      context = null;
      return null;
    }
  }

  function activate() {
    const audio = makeAudio();
    if (!audio) return;
    if (audio.state === 'suspended') {
      audio.resume().catch(error => console.warn('音訊啟動失敗：', error));
    }
    startMusicScheduler();
  }

  function setGain(bus, enabled, volume) {
    if (!context || !bus) return;
    const now = context.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setTargetAtTime(enabled ? volume : 0, now, .045);
  }

  function persist(name) {
    try { localStorage.setItem(keys[name], String(settings[name])); }
    catch (error) { console.warn('無法儲存音訊設定：', error); }
  }

  function envelope(gain, start, peak, duration, attack, release) {
    const end = start + Math.max(.04, duration);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), start + attack);
    gain.gain.setValueAtTime(Math.max(.0002, peak), Math.max(start + attack, end - release));
    gain.gain.exponentialRampToValueAtTime(.0001, end);
  }

  function oscillator(frequency, duration, type, volume, endFrequency, delay, destination, detune) {
    const audio = makeAudio();
    if (!audio) return;
    const start = audio.currentTime + (delay || 0);
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, frequency), start);
    if (endFrequency) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
    }
    if (detune) osc.detune.setValueAtTime(detune, start);
    envelope(gain, start, volume || .05, duration, Math.min(.035, duration / 4), Math.min(.16, duration / 2));
    osc.connect(gain);
    gain.connect(destination || effectsBus);
    if (reverb && destination !== musicBus) gain.connect(reverb);
    osc.start(start);
    osc.stop(start + duration + .025);
  }

  function noise(duration, volume, frequency, type, delay) {
    const audio = makeAudio();
    if (!audio || !noiseBuffer) return;
    const start = audio.currentTime + (delay || 0);
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = noiseBuffer;
    filter.type = type || 'bandpass';
    filter.frequency.setValueAtTime(frequency || 1200, start);
    filter.Q.value = 1.1;
    envelope(gain, start, volume || .05, duration, .008, Math.min(.2, duration * .7));
    source.connect(filter);
    filter.connect(gain);
    gain.connect(effectsBus);
    gain.connect(reverb);
    source.start(start);
    source.stop(start + duration + .025);
  }

  function chord(notes, duration, volume, delay, destination) {
    notes.forEach((note, index) => {
      oscillator(note, duration, 'sine', volume / Math.sqrt(notes.length), null,
        (delay || 0) + index * .018, destination, index % 2 ? 3 : -3);
    });
  }

  function drumKick(time, intensity) {
    const audio = context;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + .18);
    envelope(gain, time, .15 * intensity, .22, .006, .16);
    osc.connect(gain);
    gain.connect(musicBus);
    osc.start(time);
    osc.stop(time + .24);
  }

  function drumNoise(time, intensity, high) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = noiseBuffer;
    filter.type = 'highpass';
    filter.frequency.value = high ? 3400 : 900;
    envelope(gain, time, .055 * intensity, .13, .004, .1);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(musicBus);
    source.start(time);
    source.stop(time + .15);
  }

  function midi(number) { return 440 * Math.pow(2, (number - 69) / 12); }

  const lobbyProgression = [
    [45, 52, 57, 60], [41, 48, 53, 57], [38, 45, 50, 53], [43, 50, 55, 59]
  ];
  const battleProgression = [
    [40, 47, 52, 55], [36, 43, 48, 52], [38, 45, 50, 53], [35, 42, 47, 50]
  ];
  const melody = [0, 7, 12, 7, 3, 7, 10, 7, 0, 5, 12, 10, 7, 5, 3, 5];

  function scheduleStep(time) {
    if (!context || !settings.music || context.state !== 'running') return;
    time = Math.max(time || 0, context.currentTime + .015);
    const bar = Math.floor(musicStep / 16);
    const beat = musicStep % 16;
    const progression = scene === 'boss' ? battleProgression : lobbyProgression;
    const chordNotes = progression[bar % progression.length];
    if (scene === 'boss') {
      const intensity = Math.min(1, Math.max(bossRage / 100, 1 - bossHealth) * 1.25);
      if (beat === 0 || beat === 8) drumKick(time, .75 + intensity * .7);
      if (beat % 4 === 2) drumNoise(time, .7 + intensity * .65, false);
      if (beat % 4 === 1 || beat % 4 === 3) drumNoise(time, .28 + intensity * .35, true);
      if (beat === 0 || beat === 8) {
        oscillator(midi(chordNotes[0] - 12), .42, 'sawtooth', .075, midi(chordNotes[0] - 17), 0, musicBus);
        chord(chordNotes.map(note => midi(note + Math.round(intensity * 3))), .95, .065, 0, musicBus);
      }
      if ([0, 3, 6, 8, 11, 14].includes(beat)) {
        const note = chordNotes[1] + melody[(musicStep + bar) % melody.length] + Math.round(intensity * 3);
        oscillator(midi(note + 12), .32, 'sawtooth', .038 + intensity * .018, midi(note + 11), 0, musicBus);
        oscillator(midi(note + 24), .25, 'triangle', .014, null, .01, musicBus);
      }
    } else {
      if (beat === 0) {
        chord(chordNotes.map(note => midi(note)), 2.6, .055, 0, musicBus);
        oscillator(midi(chordNotes[0] - 12), 2.9, 'triangle', .085, midi(chordNotes[0] - 13), 0, musicBus);
      }
      if (beat === 4 || beat === 12) {
        const note = chordNotes[2] + (beat === 12 ? 7 : 0);
        oscillator(midi(note + 12), .7, 'sine', .025, null, 0, musicBus);
      }
    }
    musicStep++;
  }

  function currentTempo() {
    if (scene !== 'boss') return 62;
    const fury = Math.max(bossRage / 100, bossHealth < .3 ? .85 : 0);
    return 108 + fury * 34;
  }

  function startMusicScheduler() {
    if (!context || musicTimer) return;
    nextMusicTime = context.currentTime;
    musicTimer = window.setInterval(() => {
      if (!context || context.state !== 'running' || !settings.music) return;
      if (nextMusicTime < context.currentTime - .5) nextMusicTime = context.currentTime;
      const stepDuration = 60 / currentTempo() / 4;
      while (nextMusicTime < context.currentTime + .16) {
        scheduleStep(nextMusicTime);
        nextMusicTime += stepDuration;
      }
    }, 60);
  }

  function setScene(nextScene, nextBoss) {
    const changedBoss = nextBoss && nextBoss !== bossId;
    const changedScene = scene !== (nextScene === 'boss' ? 'boss' : 'lobby');
    scene = nextScene === 'boss' ? 'boss' : 'lobby';
    if (nextBoss) bossId = nextBoss;
    if (changedBoss || changedScene) {
      lastRageVoice = 0;
      bossRage = 0;
      bossHealth = 1;
    }
    musicStep = 0;
    if (context) nextMusicTime = context.currentTime;
    if (musicBus && context) {
      musicBus.gain.cancelScheduledValues(context.currentTime);
      musicBus.gain.setTargetAtTime(settings.music ? settings.musicVolume : 0, context.currentTime, .35);
    }
    activate();
  }

  function showBanner(text) {
    if (!document.body) return;
    let banner = document.getElementById('bossVoiceBanner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'bossVoiceBanner';
      banner.className = 'boss-voice-banner';
      banner.setAttribute('role', 'status');
      banner.setAttribute('aria-live', 'polite');
      document.body.appendChild(banner);
    }
    banner.textContent = text;
    banner.classList.add('visible');
    window.clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(() => banner.classList.remove('visible'), 4300);
  }

  function speak(kind, id, explicitLine) {
    const line = explicitLine || (queens[id] && queens[id][kind]);
    if (!line) return;
    showBanner(line);
    const speech = window.speechSynthesis;
    if (!speech || typeof window.SpeechSynthesisUtterance !== 'function') return;
    try {
      speech.cancel();
      const utterance = new window.SpeechSynthesisUtterance(line);
      utterance.lang = 'zh-TW';
      utterance.rate = kind === 'ultimate' ? .92 : .88;
      utterance.pitch = kind === 'rage' ? .82 : 1.12;
      utterance.volume = settings.effects ? settings.effectsVolume : 0;
      const voices = speech.getVoices();
      const chineseVoices = voices.filter(voice => /^zh(-|_|$)/i.test(voice.lang));
      const preferred = chineseVoices.find(voice => /female|woman|mei|ting|xia|hui|lily|sin-ji/i.test(voice.name))
        || chineseVoices.find(voice => /tw|hk|cn/i.test(voice.lang))
        || chineseVoices[0];
      if (preferred) utterance.voice = preferred;
      if (settings.effects) speech.speak(utterance);
    } catch (error) { console.warn('Boss 語音播放失敗：', error); }
  }

  function updateBossState(rage, health) {
    bossRage = Math.max(0, Math.min(100, Number(rage) || 0));
    bossHealth = Math.max(0, Math.min(1, Number(health) || 0));
    if (bossHealth > 0 && bossHealth <= .3 && lastRageVoice !== bossId) {
      lastRageVoice = bossId;
      speak('rage', bossId);
    }
  }

  const effects = {
    slash() {
      oscillator(310, .2, 'sawtooth', .075, 72);
      oscillator(520, .11, 'triangle', .025, 150, .012);
      noise(.14, .065, 1750, 'bandpass');
      noise(.08, .035, 4100, 'highpass', .035);
    },
    fireball() {
      oscillator(90, .4, 'sawtooth', .09, 38);
      oscillator(180, .26, 'triangle', .055, 620, .02);
      oscillator(365, .2, 'sawtooth', .025, 120);
      noise(.27, .075, 750, 'lowpass', .02);
      noise(.16, .035, 1700, 'bandpass', .05);
    },
    explosion() {
      oscillator(72, .62, 'sine', .16, 29);
      oscillator(118, .37, 'sawtooth', .06, 44, .012);
      noise(.48, .16, 420, 'lowpass');
      noise(.3, .075, 1050, 'bandpass', .025);
    },
    ice() {
      oscillator(1120, .42, 'triangle', .05, 230);
      oscillator(1760, .26, 'sine', .03, 520, .02);
      oscillator(590, .34, 'triangle', .035, 1420, .035);
      noise(.2, .055, 3300, 'highpass');
      noise(.12, .04, 1100, 'bandpass', .1);
    },
    holy() {
      chord([523, 659, 784, 1047], .75, .13);
      oscillator(262, .8, 'triangle', .04, 392, .04);
    },
    shield() {
      chord([392, 494, 587, 740], .9, .15);
      oscillator(196, .7, 'sine', .055, 294, .035);
      noise(.32, .03, 2800, 'highpass', .08);
    },
    interrupt() {
      oscillator(1450, .16, 'square', .07, 680);
      oscillator(2100, .23, 'triangle', .045, 1240, .055);
      noise(.1, .035, 3600, 'highpass');
    },
    alert() {
      [174.6, 261.6, 349.2, 523.3].forEach((frequency, index) =>
        oscillator(frequency, .72, 'sawtooth', .05, frequency * 1.015, index * .035));
      oscillator(880, .22, 'square', .045, 880, .05);
      oscillator(660, .24, 'square', .045, 660, .38);
      noise(.65, .04, 1350, 'bandpass', .04);
    }
  };

  function createControls() {
    if (!document.body || document.getElementById('audioConsole')) return;
    const panel = document.createElement('section');
    panel.id = 'audioConsole';
    panel.className = 'audio-console';
    panel.setAttribute('aria-label', '音訊設定');
    panel.innerHTML =
      '<div class="audio-control"><button type="button" data-audio-toggle="music" aria-label="切換背景音樂"></button>' +
      '<label>🎵 <input type="range" min="0" max="1" step="0.01" data-audio-volume="music" aria-label="音樂音量"></label></div>' +
      '<div class="audio-control"><button type="button" data-audio-toggle="effects" aria-label="切換音效與配音"></button>' +
      '<label>🔊 <input type="range" min="0" max="1" step="0.01" data-audio-volume="effects" aria-label="音效與配音音量"></label></div>';
    document.body.appendChild(panel);
    panel.querySelectorAll('[data-audio-volume]').forEach(input => {
      const bus = input.dataset.audioVolume;
      input.value = String(settings[bus + 'Volume']);
      input.addEventListener('input', () => {
        settings[bus + 'Volume'] = Number(input.value);
        persist(bus + 'Volume');
        setGain(bus === 'music' ? musicBus : effectsBus, settings[bus], settings[bus + 'Volume']);
        if (bus === 'effects' && window.speechSynthesis) {
          window.speechSynthesis.getVoices();
        }
      });
    });
    panel.addEventListener('click', event => {
      const button = event.target.closest('[data-audio-toggle]');
      if (!button) return;
      const bus = button.dataset.audioToggle;
      settings[bus] = !settings[bus];
      persist(bus);
      if (bus === 'music' && settings.music) {
        if (context) nextMusicTime = context.currentTime;
        activate();
      }
      if (bus === 'effects' && !settings.effects && window.speechSynthesis) window.speechSynthesis.cancel();
      setGain(bus === 'music' ? musicBus : effectsBus, settings[bus], settings[bus + 'Volume']);
      syncControls();
    });
    syncControls();
  }

  function syncControls() {
    const panel = document.getElementById('audioConsole');
    if (!panel) return;
    panel.querySelector('[data-audio-toggle="music"]').textContent = settings.music ? '音樂 開' : '音樂 關';
    panel.querySelector('[data-audio-toggle="effects"]').textContent = settings.effects ? '音效／配音 開' : '音效／配音 關';
    panel.querySelectorAll('[data-audio-toggle]').forEach(button => {
      const bus = button.dataset.audioToggle;
      button.setAttribute('aria-pressed', String(settings[bus]));
    });
    panel.querySelectorAll('[data-audio-volume]').forEach(input => {
      input.value = String(settings[input.dataset.audioVolume + 'Volume']);
    });
  }

  document.addEventListener('pointerdown', activate);
  document.addEventListener('keydown', activate);
  createControls();
  window.IBSound = {
    play(name) {
      if (settings.effects && effects[name]) effects[name]();
    },
    enabled: () => settings.effects,
    setScene,
    setBossState: updateBossState,
    voice: speak,
    getSettings: () => Object.assign({}, settings)
  };
})();
