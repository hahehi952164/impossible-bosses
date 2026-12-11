/* Supabase Realtime room lobby, Presence roster and lightweight host snapshots. */
(function () {
  'use strict';
  const classes = { warrior: ['戰士', '#c79c6e'], fire: ['火法', '#ff7a2a'], frost: ['冰法', '#69ccf0'], priest: ['牧師', '#ffffff'], druid: ['德魯伊', '#ff8a0a'] };
  const bosses = ['火焰女王', '冰雪女王', '女吸血鬼', '龍女'];
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const $ = id => document.getElementById(id);
  let selectedClass = null;
  let room = null;
  let channel = null;
  let roomPlayers = [];
  let gameStarted = false;
  let snapshotTimer = null;
  let lastInputAt = 0;
  let inputKeys = new Set();
  const playerId = () => window.IBAuth && window.IBAuth.user ? window.IBAuth.user.id : null;
  const displayName = () => ((window.IBAuth && window.IBAuth.user && window.IBAuth.user.email) || '玩家').split('@')[0];
  const isHost = () => !!room && room.hostId === playerId();
  const setText = (id, value) => { if ($(id)) $(id).textContent = value; };
  const showScreen = id => ['menu', 'levels', 'modeScreen', 'multiplayerScreen', 'end'].forEach(name => { const el = $(name); if (el) el.classList.toggle('hidden', name !== id); });
  function randomCode() { let s = ''; for (let i = 0; i < 5; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)]; return s; }
  function authReady() { return !!(window.IBAuth && window.IBAuth.authenticated && window.IBAuth.mode === 'supabase' && window.sbClient); }
  function showLobbyMessage(message) { setText('lobbyMessage', message || ''); }
  function currentProfile() {
    const cls = selectedClass || 'warrior';
    return { playerId: playerId(), name: displayName(), cls, className: classes[cls][0], color: classes[cls][1], host: isHost(), ready: isHost() };
  }

  // game.js owns existing solo flow; intercept only profession selection to insert a mode chooser.
  document.addEventListener('click', function (event) {
    const menu = $('menu');
    if (!menu || menu.classList.contains('hidden')) return;
    const card = event.target.closest('#cls .card');
    if (!card) return;
    const name = card.querySelector('h2') && card.querySelector('h2').textContent.trim();
    selectedClass = Object.keys(classes).find(key => classes[key][0] === name) || 'warrior';
    setTimeout(function () {
      if ($('levels') && !$('levels').classList.contains('hidden')) showScreen('modeScreen');
      setText('modeMessage', '');
    }, 0);
  }, true);
  $('soloMode').addEventListener('click', () => { $('modeScreen').classList.add('hidden'); $('levels').classList.remove('hidden'); });
  $('modeBack').addEventListener('click', () => showScreen('menu'));
  $('multiMode').addEventListener('click', () => {
    if (!authReady()) { setText('modeMessage', '請先登入帳號以使用線上聯機功能'); return; }
    showScreen('multiplayerScreen'); showLobbyMessage('建立房間或輸入房號加入（最多 5 人）');
  });
  $('lobbyBack').addEventListener('click', () => { if (room) leaveRoom(false); showScreen('modeScreen'); });

  function renderRoster() {
    const list = $('playerList'); if (!list) return;
    list.replaceChildren();
    roomPlayers.forEach(p => {
      const card = document.createElement('div'); card.className = 'player-card';
      const dot = document.createElement('span'); dot.className = 'player-dot'; dot.style.backgroundColor = p.color || '#aaa';
      const details = document.createElement('div'); details.className = 'player-details';
      const name = document.createElement('div'); name.className = 'player-name'; name.textContent = (p.host ? '👑 ' : '') + (p.name || '玩家');
      const meta = document.createElement('div'); meta.className = 'player-meta'; meta.textContent = (p.className || classes[p.cls] && classes[p.cls][0] || '未選職業') + ' · ' + (p.color || '');
      const ready = document.createElement('div'); ready.className = p.ready || p.host ? 'player-ready' : 'player-wait';
      ready.textContent = p.host ? '房主（已準備）' : (p.ready ? '✓ 準備就緒' : '尚未準備');
      details.append(name, meta); card.append(dot, details, ready); list.append(card);
    });
    setText('playerCount', '(' + roomPlayers.length + '/5)');
    const teammatesReady = roomPlayers.filter(p => !p.host).every(p => p.ready);
    $('startBattle').classList.toggle('hidden', !isHost());
    $('startBattle').disabled = !isHost() || !teammatesReady;
    $('readyToggle').classList.toggle('hidden', isHost());
    $('bossSelect').disabled = !isHost(); $('multiFree').disabled = !isHost();
    $('roomActions').classList.add('hidden'); $('roomPanel').classList.remove('hidden');
  }
  function rosterFromPresence() {
    if (!channel) return [];
    const state = channel.presenceState();
    const unique = new Map();
    Object.values(state).flat().forEach(p => { if (p && p.playerId) unique.set(p.playerId, p); });
    return [...unique.values()].slice(0, 5).sort((a, b) => Number(b.host) - Number(a.host) || String(a.name).localeCompare(String(b.name)));
  }
  async function enterRoom(code, host) {
    if (!authReady()) throw new Error('請先登入帳號以使用線上聯機功能');
    const clean = String(code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{5}$/.test(clean)) throw new Error('請輸入 5 位英數字房號');
    await leaveRoom(false);
    room = { code: clean, hostId: host ? playerId() : null, bossIndex: 0, free: false };
    const client = window.sbClient;
    channel = client.channel('ib-room-' + clean, { config: { presence: { key: playerId() }, broadcast: { self: false, ack: false } } });
    channel.on('presence', { event: 'sync' }, function () {
      roomPlayers = rosterFromPresence();
      if (!room.hostId && roomPlayers.length) {
        const owner = roomPlayers.find(p => p.host);
        if (owner) room.hostId = owner.playerId;
      }
      renderRoster();
      if (roomPlayers.length > 5) leaveRoom(false, '房間已滿');
    });
    channel.on('broadcast', { event: 'room-start' }, ({ payload }) => {
      if (payload && Number.isInteger(payload.bossIndex)) launchBattle(payload.bossIndex, payload.free, false);
    });
    channel.on('broadcast', { event: 'snapshot' }, ({ payload }) => {
      if (!isHost() && payload) applySnapshot(payload);
    });
    channel.on('broadcast', { event: 'player-input' }, ({ payload }) => {
      if (isHost() && payload) applyPlayerInput(payload);
    });
    channel.on('broadcast', { event: 'battle-result' }, ({ payload }) => {
      if (!isHost() && payload) showBattleResult(payload);
    });
    channel.on('broadcast', { event: 'host-left' }, () => { showLobbyMessage('房主已離開房間'); setTimeout(() => leaveRoom(true, '房主已離開房間'), 700); });
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('連線逾時，請稍後重試')), 10000);
      channel.subscribe(async status => {
        if (status === 'SUBSCRIBED') {
          clearTimeout(timeout);
          if (host) room.hostId = playerId();
          const before = rosterFromPresence();
          if (before.length >= 5 && !before.some(p => p.playerId === playerId())) { reject(new Error('房間已滿')); return; }
          const { error } = await channel.track(currentProfile());
          if (error) { reject(error); return; }
          resolve();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') { clearTimeout(timeout); reject(new Error('無法連接房間，請確認 Supabase Realtime 設定')); }
      });
    });
    setText('roomCodeLabel', clean);
    if (host) { roomPlayers = rosterFromPresence(); renderRoster(); }
    showLobbyMessage('房間已連線。選好職業後請按準備就緒。');
  }
  $('createRoom').addEventListener('click', async () => {
    try { await enterRoom(randomCode(), true); }
    catch (error) { showLobbyMessage(error.message || '建立房間失敗'); await leaveRoom(false); }
  });
  $('joinRoom').addEventListener('click', async () => {
    try { await enterRoom($('roomInput').value, false); }
    catch (error) { showLobbyMessage(error.message || '加入房間失敗'); await leaveRoom(false); }
  });
  $('copyRoom').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(room.code); showLobbyMessage('房號已複製'); }
    catch (_) { showLobbyMessage('複製失敗，請手動抄下房號：' + room.code); }
  });
  $('readyToggle').addEventListener('click', async () => {
    if (!channel || !room) return;
    const me = roomPlayers.find(p => p.playerId === playerId());
    await channel.track(Object.assign(currentProfile(), { ready: !(me && me.ready) }));
    roomPlayers = rosterFromPresence(); renderRoster();
  });
  $('bossSelect').addEventListener('change', () => { if (room && isHost()) room.bossIndex = Number($('bossSelect').value); });
  $('multiFree').addEventListener('change', () => { if (room && isHost()) room.free = $('multiFree').checked; });
  $('startBattle').addEventListener('click', async () => {
    if (!isHost() || !channel) return;
    const teammates = roomPlayers.filter(p => !p.host);
    if (teammates.some(p => !p.ready)) {
      showLobbyMessage('請等待所有非房主隊友按下準備就緒');
      return;
    }
    const payload = { bossIndex: Number($('bossSelect').value), free: $('multiFree').checked };
    await channel.send({ type: 'broadcast', event: 'room-start', payload });
    launchBattle(payload.bossIndex, payload.free, true);
  });
  $('leaveRoom').addEventListener('click', () => leaveRoom(true));

  function toPlainUnit(u) {
    return { id: u.netId || (u.playerId || (u.boss ? 'boss' : u.name)), playerId: u.playerId || null, name: u.name, cls: u.cls || null,
      color: u.color, x: u.x, y: u.y, tx: u.tx, ty: u.ty, hp: u.hp, maxhp: u.maxhp, baseHp: u.baseHp, mana: u.mana, maxMana: u.maxMana,
      armor: u.armor, speed: u.speed, r: u.r, team: u.team, player: !!u.player, boss: !!u.boss, dead: !!u.dead, face: u.face,
      buffs: (u.buffs || []).map(b => ({ id: b.id, name: b.name, dur: b.dur, t: b.t, icon: b.icon, debuff: b.debuff, stacks: b.stacks })) };
  }
  function launchBattle(bossIndex, free, hostLaunch) {
    if (!room || !window.__startGame) return;
    if (!free && bossIndex > Number(window.IBAuth.getProgress())) { showLobbyMessage('尚未解鎖這個 Boss；請勾選自由挑戰或先完成前一關。'); return; }
    gameStarted = true; room.bossIndex = bossIndex; room.free = !!free;
    window.__startGame(selectedClass || 'warrior', bossIndex);
    const g = window.__G(); if (!g) return;
    g.netMode = true; g.netHost = !!hostLaunch; g.netRoom = room.code;
    g.playerId = playerId(); g.p.playerId = playerId(); g.p.netId = playerId(); g.p.name = displayName();
    if (hostLaunch) {
      const players = rosterFromPresence();
      players.filter(p => p.playerId !== playerId()).forEach((profile, i) => {
        const C = classes[profile.cls] || classes.warrior;
        const stats = { warrior: [5200, 100, .35, 150, 70], fire: [2600, 1000, .05, 150, 520], frost: [2700, 1000, .08, 150, 520], priest: [2500, 1200, .05, 150, 520], druid: [3000, 1100, .12, 155, 520] }[profile.cls] || [3000, 1000, .05, 150, 400];
        const max = stats[0];
        const u = { name: profile.name, cls: profile.cls, color: profile.color || C[1], maxhp: max, baseHp: max, hp: max, mana: stats[1], maxMana: stats[1], armor: stats[2], speed: stats[3], range: stats[4], r: 16, team: 0, player: true, playerId: profile.playerId, netId: profile.playerId, x: innerWidth / 2 + (i - 1) * 55, y: innerHeight * .72, cds: [0,0,0,0,0], buffs: [], dead: false, tx: null, ty: null, auto: 0, swing: 0, face: 0 };
        g.units.push(u); g.boss.threatTable.set(u, 1);
      });
      const multiplier = 1 + (players.length - 1) * 0.85;
      g.boss.maxhp = Math.round(g.boss.maxhp * multiplier); g.boss.baseHp = g.boss.maxhp; g.boss.hp = g.boss.maxhp;
      snapshotTimer = setInterval(sendSnapshot, 60);
    } else {
      window.__speed(0);
    }
    showScreen('none');
    $('bQuit').style.display = 'block';
    $('bQuit').textContent = '返回房間';
    $('bQuit').onclick = () => { if (snapshotTimer) clearInterval(snapshotTimer); snapshotTimer = null; window.__speed(1); gameStarted = false; showLobby(); };
    showLobbyMessage('戰鬥進行中：右鍵移動，Q/W/E/R/空白鍵施放技能。');
  }
  function sendSnapshot() {
    if (!channel || !isHost() || !gameStarted) return;
    const g = window.__G(); if (!g) return;
    const payload = { units: g.units.map(toPlainUnit), boss: toPlainUnit(g.boss), time: g.time, zones: g.zones, pillars: g.pillars,
      cast: g.boss.cast && { kind: g.boss.cast.kind, name: g.boss.cast.name, t: g.boss.cast.t, dur: g.boss.cast.dur, inter: g.boss.cast.inter },
      result: g.over || null, bossIndex: g.bi };
    channel.send({ type: 'broadcast', event: 'snapshot', payload });
  }
  function applySnapshot(data) {
    const g = window.__G(); if (!g || !g.netMode || g.netHost) return;
    const all = [...(data.units || []), data.boss].filter(Boolean);
    const localId = playerId();
    all.forEach(s => {
      let u = s.boss ? g.boss : g.units.find(x => x.netId === s.id || x.playerId === s.playerId || x.name === s.name);
      if (!u && !s.boss) { u = { buffs: [], cds: [0,0,0,0,0], auto: 0, swing: 0 }; g.units.push(u); }
      if (!u) return;
      Object.assign(u, s, { netId: s.id, buffs: (s.buffs || []).map(b => Object.assign({}, b, { acc: 0 })) });
      if (s.boss) { u.B = g.B; u.boss = true; u.cast = data.cast; }
      if (s.playerId === localId) { g.p = u; g.cls = u.cls || g.cls; }
    });
    g.units = g.units.filter(u => u.boss || all.some(s => s.id === u.netId));
    g.boss.hp = data.boss.hp; g.boss.maxhp = data.boss.maxhp; g.time = data.time || 0;
    g.zones = data.zones || []; g.pillars = data.pillars || [];
    if (data.result) showBattleResult({ result: data.result, bossIndex: data.bossIndex });
  }
  function applyPlayerInput(input) {
    const g = window.__G(); if (!g || !isHost() || !input.playerId) return;
    const u = g.units.find(x => x.playerId === input.playerId); if (!u || u.dead) return;
    if (Number.isFinite(input.tx) && Number.isFinite(input.ty)) { u.tx = input.tx; u.ty = input.ty; }
    if (input.targetId) g.target = g.units.find(x => x.playerId === input.targetId) || g.boss;
    if (Number.isInteger(input.skill) && input.skill >= 0 && input.skill <= 4) {
      // Host applies a conservative authoritative base action; clients never author boss damage/state.
      if (input.skill === 4) u.buffs.push({ id: 'bubble', name: '神聖庇護', icon: 'bubble', t: 5, dur: 5, acc: 0 });
      else if (input.skill === 0 && u.cls === 'warrior') { g.boss.hp = Math.max(0, g.boss.hp - 320); g.boss.threatTable.set(u, (g.boss.threatTable.get(u) || 0) + 1600); }
      else if (input.skill === 0 && u.cls !== 'priest') g.boss.hp = Math.max(0, g.boss.hp - ({ fire: 1300, frost: 700, druid: 350 }[u.cls] || 250));
      if (g.boss.hp <= 0 && !g.boss.dead) { g.boss.dead = true; g.over = 'win'; window.IBAuth.saveProgress(g.bi + 1).catch(console.error); channel.send({ type: 'broadcast', event: 'battle-result', payload: { result: 'win', bossIndex: g.bi } }); }
    }
  }
  function showBattleResult(result) {
    const g = window.__G(); if (!g) return;
    g.over = result.result || 'lose';
    if (g.over === 'win') window.IBAuth.saveProgress((result.bossIndex || 0) + 1).catch(console.error);
    if ($('end')) {
      $('end').classList.remove('hidden'); $('endT').textContent = g.over === 'win' ? '勝利！' : '戰敗';
      $('endS').textContent = (bosses[result.bossIndex || 0] || 'Boss') + ' · 多人聯機';
      if (!$('backToLobby')) {
        const b = document.createElement('button'); b.id = 'backToLobby'; b.className = 'mbtn'; b.textContent = '返回房間大廳';
        b.addEventListener('click', showLobby); $('end').querySelector('.row').append(b);
      }
    }
  }
  function showLobby() {
    if (snapshotTimer) clearInterval(snapshotTimer); snapshotTimer = null;
    window.__speed(1); gameStarted = false;
    if (room) { showScreen('multiplayerScreen'); $('end').classList.add('hidden'); $('bQuit').style.display = 'none'; $('bQuit').textContent = '返回選關'; showLobbyMessage('已返回房間大廳，可準備下一場。'); }
  }
  // Movement stays responsive locally; inputs are sent to the host for authoritative resolution.
  document.addEventListener('contextmenu', e => { if (gameStarted && window.__G() && window.__G().netMode) e.preventDefault(); });
  document.addEventListener('mousedown', e => {
    if (!gameStarted || !channel || e.button !== 2) return;
    const g = window.__G(); if (!g || !g.p) return;
    g.p.tx = e.clientX; g.p.ty = e.clientY;
    channel.send({ type: 'broadcast', event: 'player-input', payload: { playerId: playerId(), tx: e.clientX, ty: e.clientY, targetId: g.target && g.target.playerId || null } });
  });
  document.addEventListener('keydown', e => {
    if (!gameStarted || !channel || e.repeat) return;
    const skill = { KeyQ: 0, KeyW: 1, KeyE: 2, KeyR: 3, Space: 4 }[e.code];
    if (skill === undefined) return;
    const g = window.__G();
    if (g && !g.netHost) channel.send({ type: 'broadcast', event: 'player-input', payload: { playerId: playerId(), skill, targetId: g.target && g.target.playerId || null } });
  });
  function leaveRoom(returnToMenu, message) {
    if (snapshotTimer) clearInterval(snapshotTimer); snapshotTimer = null;
    const oldChannel = channel, wasHost = isHost();
    channel = null; room = null; roomPlayers = []; gameStarted = false;
    if (oldChannel) {
      if (wasHost) oldChannel.send({ type: 'broadcast', event: 'host-left', payload: {} });
      window.sbClient.removeChannel(oldChannel).catch(() => {});
    }
    $('roomPanel').classList.add('hidden'); $('roomActions').classList.remove('hidden');
    if (returnToMenu) showScreen('modeScreen');
    if (message) setText('modeMessage', message);
    showLobbyMessage(message || '');
  }
  window.IBMultiplayer = { leaveRoom, getRoom: () => room, getPlayers: () => roomPlayers.slice() };
})();
