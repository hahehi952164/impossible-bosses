/* Authenticated game hub for class selection, solo trials and the queen codex. */
(function () {
  'use strict';
  const game = window.IBGame;
  const $ = id => document.getElementById(id);
  if (!game) return;

  let selectedClass = 'warrior';
  let selectedBoss = 0;
  const classEntries = Object.entries(game.classes);

  function formatTime(seconds) {
    if (!Number.isFinite(Number(seconds)) || Number(seconds) <= 0) return '尚無紀錄';
    const whole = Math.floor(Number(seconds));
    return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
  }

  function progress() {
    return Math.max(0, Math.min(4, Number(game.getProgress()) || 0));
  }

  function renderClasses() {
    const choices = $('heroChoices');
    choices.replaceChildren();
    classEntries.forEach(([key, info]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'hero-choice' + (key === selectedClass ? ' selected' : '');
      button.dataset.class = key;
      button.style.setProperty('--hero-color', info.color);
      button.textContent = info.name;
      button.setAttribute('aria-pressed', String(key === selectedClass));
      button.addEventListener('click', () => selectClass(key));
      choices.append(button);
    });
  }

  function selectClass(key) {
    if (!game.classes[key]) return;
    selectedClass = key;
    game.setClass(key);
    if (window.IBMultiplayer) window.IBMultiplayer.setClass(key);
    renderClasses();
    renderClassDetails();
  }

  function renderClassDetails() {
    const info = game.classes[selectedClass];
    $('heroPreviewName').textContent = info.name;
    $('heroRole').textContent = info.desc.split('。')[0];
    $('heroVitals').textContent = '生命 ' + info.hp.toLocaleString() + ' · 護甲 ' + Math.round(info.armor * 100) + '%';
    $('heroDetailName').textContent = info.name;
    $('heroDetailName').style.color = info.color;
    $('heroDescription').textContent = info.desc;
    const skills = $('heroSkills');
    skills.replaceChildren();
    [...info.skills, game.space].forEach(skill => {
      const row = document.createElement('div');
      row.className = 'skill-row';
      const key = document.createElement('b');
      key.textContent = skill.k === '空白' ? 'SPACE' : skill.k;
      const content = document.createElement('span');
      const title = document.createElement('strong');
      title.textContent = skill.n;
      const detail = document.createElement('small');
      const cooldown = Number.isFinite(skill.cd) ? '冷卻 ' + skill.cd + ' 秒' : '';
      const cost = Number.isFinite(skill.cost) ? '消耗 ' + skill.cost + (selectedClass === 'warrior' ? ' 怒氣' : ' 法力') : '';
      detail.textContent = [skill.d, cooldown, cost].filter(Boolean).join(' · ');
      content.append(title, detail);
      row.append(key, content);
      skills.append(row);
    });
  }

  function renderSoloTrials() {
    const list = $('soloBossList');
    const unlocked = progress();
    const free = $('free').checked;
    list.replaceChildren();
    game.bosses.forEach((boss, index) => {
      const button = document.createElement('button');
      const isUnlocked = index <= unlocked || free;
      button.type = 'button';
      button.className = 'solo-boss' + (isUnlocked ? '' : ' locked');
      button.disabled = !isUnlocked;
      button.style.setProperty('--boss-color', boss.color);
      const name = document.createElement('strong');
      name.textContent = (index + 1) + '. ' + boss.name;
      const state = document.createElement('small');
      state.textContent = isUnlocked ? (index < unlocked ? '已解鎖 · 點擊出戰' : '已解鎖 · 點擊出戰') : '尚未解鎖';
      button.append(name, state);
      button.addEventListener('click', () => {
        game.setClass(selectedClass);
        game.startGame(selectedClass, index);
      });
      list.append(button);
    });
  }

  function renderCodex() {
    const list = $('bossCodex');
    const unlocked = progress();
    const times = game.getBestTimes();
    list.replaceChildren();
    game.bosses.forEach((boss, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'codex-entry' + (index < unlocked ? ' defeated' : '');
      button.style.setProperty('--boss-color', boss.color);
      button.setAttribute('aria-pressed', String(index === selectedBoss));
      const name = document.createElement('strong');
      name.textContent = boss.name;
      const status = document.createElement('small');
      status.textContent = index < unlocked ? '已擊敗' : (index === unlocked ? '已解鎖' : '未解鎖');
      const time = document.createElement('small');
      time.textContent = '最佳 ' + formatTime(times[index]);
      button.append(name, status, time);
      button.addEventListener('click', () => {
        selectedBoss = index;
        renderCodex();
      });
      list.append(button);
    });
    const boss = game.bosses[selectedBoss];
    $('bossDetailName').textContent = boss.name;
    $('bossDetailName').style.color = boss.color;
    $('bossDetailMechanic').textContent = boss.desc.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '');
  }

  function renderLobby() {
    const auth = window.IBAuth;
    const user = auth && auth.user;
    const name = user && user.email ? user.email.split('@')[0] : '訪客';
    $('lobbyPlayerName').textContent = name;
    $('lobbyProgress').textContent = progress() + '/4';
    renderClasses();
    renderClassDetails();
    renderSoloTrials();
    renderCodex();
  }

  function drawHeroPreview(now) {
    const canvas = $('heroCanvas');
    if (!canvas) return;
    const context = canvas.getContext('2d');
    const info = game.classes[selectedClass];
    const w = canvas.width, h = canvas.height;
    const t = now / 1000;
    context.clearRect(0, 0, w, h);
    const glow = context.createRadialGradient(w / 2, h / 2 + 5, 5, w / 2, h / 2, 78);
    glow.addColorStop(0, info.color + '44');
    glow.addColorStop(1, 'rgba(7,10,18,0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, w, h);
    context.strokeStyle = info.color + '88';
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(w / 2, h / 2 + 18, 35 + Math.sin(t * 2) * 2, 12, 0, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = 'rgba(0,0,0,.7)';
    context.beginPath();
    context.ellipse(w / 2, h / 2 + 21, 28, 9, 0, 0, Math.PI * 2);
    context.fill();
    const radius = 25;
    const orb = context.createRadialGradient(w / 2 - 9, h / 2 - 12, 2, w / 2, h / 2, radius + 3);
    orb.addColorStop(0, '#fff');
    orb.addColorStop(.14, info.color);
    orb.addColorStop(1, '#171b28');
    context.fillStyle = orb;
    context.beginPath();
    context.arc(w / 2, h / 2, radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#05060a';
    context.lineWidth = 3;
    context.stroke();
    context.fillStyle = '#080a10';
    context.beginPath();
    context.arc(w / 2 + 8, h / 2 - 5, 2.5, 0, Math.PI * 2);
    context.arc(w / 2 + 8, h / 2 + 5, 2.5, 0, Math.PI * 2);
    context.fill();
    if (selectedClass === 'warrior') {
      context.strokeStyle = '#d7c5a1';
      context.lineWidth = 4;
      context.beginPath(); context.moveTo(w / 2 - 32, h / 2 - 25); context.lineTo(w / 2 - 35, h / 2 + 19); context.stroke();
    } else if (selectedClass === 'fire' || selectedClass === 'frost') {
      context.strokeStyle = selectedClass === 'fire' ? '#ffb34e' : '#b9f4ff';
      context.lineWidth = 3;
      context.beginPath(); context.moveTo(w / 2 + 28, h / 2 - 30); context.lineTo(w / 2 + 24, h / 2 + 30); context.stroke();
    } else {
      context.strokeStyle = selectedClass === 'priest' ? '#fff1b0' : '#9aeb9a';
      context.lineWidth = 2;
      context.beginPath(); context.arc(w / 2, h / 2, radius + 7, t, t + Math.PI * 1.4); context.stroke();
    }
    requestAnimationFrame(drawHeroPreview);
  }

  $('soloMode').addEventListener('click', () => {
    $('soloBosses').classList.toggle('hidden');
    if (!$('soloBosses').classList.contains('hidden')) renderSoloTrials();
  });
  $('tutorialMode').addEventListener('click', () => game.startTutorial(selectedClass));
  $('free').addEventListener('change', renderSoloTrials);
  if (window.IBAuth) window.IBAuth.onChange(renderLobby);
  window.renderGameLobby = renderLobby;
  renderLobby();
  requestAnimationFrame(drawHeroPreview);
})();
