(function () {
  'use strict';

  const queenFiles = {
    fire: { card: ['assets/card_flame.jpeg', 'assets/card_flame.jpg', 'assets/card_flame.png'], boss: 'assets/boss_flame.png', color: '#ff5a1f' },
    ice: { card: ['assets/card_ice.jpeg', 'assets/card_ice.jpg', 'assets/card_ice.png'], boss: 'assets/boss_ice.png', color: '#7fd8ff' },
    vamp: { card: ['assets/card_vampire.jpeg', 'assets/card_vampire.jpg', 'assets/card_vampire.png'], boss: 'assets/boss_vampire.png', color: '#c0204a' },
    dragon: { card: ['assets/card_dragon.jpg', 'assets/card_dragon.jpeg', 'assets/card_dragon.png'], boss: 'assets/boss_dragon.png', color: '#e8b030' }
  };
  const classes = {
    warrior: { color: '#d8b27a', dark: '#57402a', accent: '#e9d8b2' },
    fire: { color: '#df5428', dark: '#712519', accent: '#ffbb55' },
    frost: { color: '#67b9d8', dark: '#285579', accent: '#dcf8ff' },
    priest: { color: '#e8dca8', dark: '#88754b', accent: '#fff3bd' },
    druid: { color: '#55a95d', dark: '#285538', accent: '#b7ec7e' }
  };
  const queenImages = Object.create(null);
  const cardUrls = Object.create(null);

  function loadImage(url, onload, onerror) {
    const image = new Image();
    image.onload = () => onload(image);
    image.onerror = onerror;
    image.src = url;
  }

  function loadCard(id, paths, index) {
    if (index >= paths.length) return;
    loadImage(paths[index], image => { cardUrls[id] = image.src; }, () => loadCard(id, paths, index + 1));
  }

  function isLightBackground(data, i) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    return Math.min(r, g, b) > 218 && Math.max(r, g, b) - Math.min(r, g, b) < 38;
  }

  function removeConnectedLightBackground(image) {
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    const frame = context.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = frame.data, width = canvas.width, height = canvas.height, count = width * height;
    const visited = new Uint8Array(count), queue = new Int32Array(count);
    let head = 0, tail = 0;
    function enqueue(index) {
      if (!visited[index] && isLightBackground(pixels, index * 4)) {
        visited[index] = 1;
        queue[tail++] = index;
      }
    }
    for (let x = 0; x < width; x++) { enqueue(x); enqueue((height - 1) * width + x); }
    for (let y = 0; y < height; y++) { enqueue(y * width); enqueue(y * width + width - 1); }
    while (head < tail) {
      const index = queue[head++], x = index % width, y = Math.floor(index / width);
      if (x > 0) enqueue(index - 1);
      if (x + 1 < width) enqueue(index + 1);
      if (y > 0) enqueue(index - width);
      if (y + 1 < height) enqueue(index + width);
    }
    for (let i = 0; i < tail; i++) {
      const p = queue[i] * 4;
      pixels[p + 3] = 0;
    }
    context.putImageData(frame, 0, 0);
    return canvas;
  }

  function loadQueen(id, files) {
    loadCard(id, files.card, 0);
    loadImage(files.boss, image => {
      try {
        queenImages[id] = removeConnectedLightBackground(image);
      } catch (error) {
        queenImages[id] = image;
        console.warn('Boss 立繪去背失敗，改用原圖：', files.boss, error);
      }
    }, () => console.warn('Boss 立繪載入失敗，使用 Canvas 幾何繪圖：', files.boss));
  }
  Object.keys(queenFiles).forEach(id => loadQueen(id, queenFiles[id]));

  function cardUrl(id) {
    return cardUrls[id] || queenFiles[id] && queenFiles[id].card[0] || '';
  }

  function drawQueen(ctx, id, x, y, width, height, options) {
    const image = queenImages[id];
    if (!image) return false;
    const opts = options || {}, t = opts.time || 0, flip = opts.flip ? -1 : 1;
    const breathe = 1 + Math.sin(t * 2.3) * .018;
    const drawWidth = width * breathe, drawHeight = height * breathe;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip, 1);
    ctx.globalAlpha = opts.alpha === undefined ? 1 : opts.alpha;
    ctx.drawImage(image, -drawWidth / 2, -drawHeight * .82, drawWidth, drawHeight);
    if (opts.flash) {
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = Math.min(.9, opts.flash * 5);
      ctx.filter = 'brightness(0) invert(1)';
      ctx.drawImage(image, -drawWidth / 2, -drawHeight * .82, drawWidth, drawHeight);
      ctx.filter = 'none';
    }
    ctx.restore();
    return true;
  }

  function drawClass(ctx, classId, x, y, radius, time, options) {
    const palette = classes[classId] || classes.warrior, opts = options || {};
    const scale = Math.max(.45, radius / 16), bear = !!opts.bear;
    ctx.save();
    ctx.translate(x, y);
    if (opts.flip) ctx.scale(-1, 1);
    ctx.scale(scale, scale);
    const pulse = .8 + Math.sin(time * 3 + x * .02) * .12;
    ctx.save();
    ctx.globalAlpha = .3 + pulse * .14;
    ctx.strokeStyle = palette.accent;
    ctx.shadowColor = palette.color;
    ctx.shadowBlur = 16;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 13, 27 + pulse * 2, 10 + pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    ctx.beginPath(); ctx.ellipse(0, 23, bear ? 28 : 22, 8, 0, 0, Math.PI * 2); ctx.fill();

    if (bear) {
      ctx.fillStyle = opts.flash ? '#fff' : '#85542d';
      ctx.strokeStyle = '#382313'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 2, 25, 23, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.arc(side * 17, -16, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e8c68a'; ctx.beginPath(); ctx.arc(side * 8, 0, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = opts.flash ? '#fff' : '#85542d';
      }
      ctx.fillStyle = '#312014'; ctx.beginPath(); ctx.ellipse(0, 9, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }

    const cloth = opts.flash ? '#fff' : palette.color;
    const trim = opts.flash ? '#fff' : palette.dark;
    if (classId === 'warrior') {
      ctx.fillStyle = trim; ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(-20, 13); ctx.lineTo(20, 13); ctx.lineTo(14, -8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = cloth; ctx.strokeStyle = '#ead9b5'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-13, -10); ctx.lineTo(13, -10); ctx.lineTo(18, 12); ctx.lineTo(-18, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d7c6a2'; ctx.fillRect(-21, -13, 12, 9); ctx.fillRect(9, -13, 12, 9);
      ctx.strokeStyle = '#eee1c4'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(16, 5); ctx.lineTo(28, -29); ctx.stroke();
      ctx.fillStyle = '#d5c8a9'; ctx.beginPath(); ctx.ellipse(-22, 0, 8, 13, -.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#564432'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-22, -9); ctx.lineTo(-22, 9); ctx.stroke();
    } else if (classId === 'fire' || classId === 'frost') {
      ctx.fillStyle = trim; ctx.beginPath(); ctx.moveTo(-11, -9); ctx.lineTo(11, -9); ctx.lineTo(19, 17); ctx.lineTo(-19, 17); ctx.closePath(); ctx.fill();
      ctx.fillStyle = cloth; ctx.strokeStyle = palette.accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(10, -10); ctx.lineTo(17, 15); ctx.lineTo(0, 10); ctx.lineTo(-17, 15); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = palette.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(20, -23); ctx.lineTo(25, 20); ctx.stroke();
      ctx.fillStyle = palette.accent; ctx.shadowColor = palette.color; ctx.shadowBlur = 9;
      if (classId === 'fire') {
        ctx.beginPath(); ctx.arc(-20, -1, 7 + Math.sin(time * 7) * 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff4bd'; ctx.beginPath(); ctx.arc(25, -25, 3, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.moveTo(25, -31); ctx.lineTo(30, -23); ctx.lineTo(25, -15); ctx.lineTo(20, -23); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#e5fbff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(25, -35); ctx.lineTo(25, -11); ctx.moveTo(13, -23); ctx.lineTo(37, -23); ctx.stroke();
      }
      ctx.shadowBlur = 0;
    } else if (classId === 'priest') {
      ctx.fillStyle = trim; ctx.beginPath(); ctx.moveTo(-9, -10); ctx.lineTo(9, -10); ctx.lineTo(22, 17); ctx.lineTo(-22, 17); ctx.closePath(); ctx.fill();
      ctx.fillStyle = cloth; ctx.strokeStyle = palette.accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-9, -10); ctx.lineTo(9, -10); ctx.lineTo(18, 15); ctx.lineTo(-18, 15); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#fff4bd'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 10); ctx.moveTo(-5, 1); ctx.lineTo(5, 1); ctx.stroke();
      ctx.strokeStyle = palette.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(21, -24); ctx.lineTo(25, 17); ctx.stroke();
      ctx.fillStyle = '#fff3bd'; ctx.shadowColor = '#fff1aa'; ctx.shadowBlur = 12;
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(side * 11, -7); ctx.quadraticCurveTo(side * 29, -26, side * 23, -38); ctx.quadraticCurveTo(side * 22, -20, side * 5, -12); ctx.fill();
      }
      ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = trim; ctx.beginPath(); ctx.moveTo(-12, -9); ctx.lineTo(12, -9); ctx.lineTo(19, 15); ctx.lineTo(-19, 15); ctx.closePath(); ctx.fill();
      ctx.fillStyle = cloth; ctx.strokeStyle = palette.accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-11, -10); ctx.lineTo(11, -10); ctx.lineTo(16, 13); ctx.lineTo(-16, 13); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#a8d779'; ctx.lineWidth = 3;
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(side * 5, -22); ctx.quadraticCurveTo(side * 17, -43, side * 22, -34); ctx.moveTo(side * 6, -23); ctx.quadraticCurveTo(side * 13, -38, side * 9, -42); ctx.stroke();
      }
      ctx.strokeStyle = palette.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-24, -23); ctx.lineTo(-25, 16); ctx.stroke();
      ctx.fillStyle = '#adf18c'; ctx.beginPath(); ctx.arc(-25, -25, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = opts.flash ? '#fff' : '#f1d0ad';
    ctx.beginPath(); ctx.arc(0, -20, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#33251f'; ctx.beginPath(); ctx.arc(0, -24, 10, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(3, -21, 2, 2);
    ctx.restore();
  }

  window.IBArt = { cardUrl, drawQueen, drawClass };
})();
