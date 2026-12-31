(function () {
  'use strict';

  const THREE = window.THREE;
  const canvas = document.getElementById('world3d');
  if (!THREE || !canvas) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch (error) {
    console.warn('Three.js 戰場無法啟用，改用 2D 戰場：', error);
    return;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 1, 6000);
  const ambient = new THREE.HemisphereLight(0x9ca8c5, 0x17100c, 1.8);
  scene.add(ambient);
  scene.add(new THREE.AmbientLight(0xb7bdcc, 0.8));
  const keyLight = new THREE.DirectionalLight(0xffd49a, 3.2);
  keyLight.position.set(-420, 900, 520);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -1200;
  keyLight.shadow.camera.right = 1200;
  keyLight.shadow.camera.top = 1200;
  keyLight.shadow.camera.bottom = -1200;
  keyLight.shadow.bias = -0.0004;
  scene.add(keyLight);

  function makeFloorTexture() {
    const art = document.createElement('canvas');
    art.width = art.height = 1024;
    const c = art.getContext('2d');
    c.fillStyle = '#17151b';
    c.fillRect(0, 0, 1024, 1024);
    const shade = c.createRadialGradient(512, 512, 80, 512, 512, 650);
    shade.addColorStop(0, 'rgba(77,48,42,.35)');
    shade.addColorStop(1, 'rgba(3,5,10,.5)');
    c.fillStyle = shade;
    c.fillRect(0, 0, 1024, 1024);
    c.strokeStyle = 'rgba(195,145,82,.2)';
    c.lineWidth = 2;
    for (let ring = 0; ring < 4; ring++) {
      c.beginPath();
      c.arc(512, 512, 110 + ring * 48, 0, Math.PI * 2);
      c.stroke();
    }
    for (let i = 0; i < 32; i++) {
      const a = i / 32 * Math.PI * 2;
      const x = 512 + Math.cos(a) * 292, y = 512 + Math.sin(a) * 292;
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.beginPath();
      c.moveTo(-9, -17); c.lineTo(0, -27); c.lineTo(9, -17); c.lineTo(4, -4);
      c.lineTo(10, 9); c.lineTo(0, 18); c.lineTo(-10, 9); c.lineTo(-4, -4);
      c.closePath();
      c.stroke();
      c.beginPath(); c.moveTo(-5, 0); c.lineTo(5, 0); c.moveTo(0, -10); c.lineTo(0, 11); c.stroke();
      c.restore();
    }
    const texture = new THREE.CanvasTexture(art);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    return texture;
  }
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(5000, 5000),
    new THREE.MeshStandardMaterial({ color: 0x9b8c83, map: makeFloorTexture(), roughness: 0.91, metalness: 0.16 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -4;
  floor.receiveShadow = true;
  scene.add(floor);

  const arenaGroup = new THREE.Group();
  scene.add(arenaGroup);
  const actorGroup = new THREE.Group();
  scene.add(actorGroup);
  const indicatorGroup = new THREE.Group();
  scene.add(indicatorGroup);
  const actors = new Map();
  const clock = new THREE.Clock();
  let width = 1, height = 1, rangeEnabled = true, builtArenaFor = null, builtArenaWidth = 0, builtArenaHeight = 0, rangeKey = '';
  try { rangeEnabled = localStorage.getItem('ib2_ranges') !== 'off'; } catch (_) {}

  function resize() {
    width = Math.max(1, innerWidth);
    height = Math.max(1, innerHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    camera.aspect = width / height;
    camera.position.set(0, 1150, 1150);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  function groundPoint(x, y) {
    const ndc = new THREE.Vector3(x / width * 2 - 1, 1 - y / height * 2, 0.5);
    ndc.unproject(camera);
    const direction = ndc.sub(camera.position).normalize();
    const distance = -camera.position.y / direction.y;
    return camera.position.clone().add(direction.multiplyScalar(distance));
  }

  function material(color, options) {
    return new THREE.MeshStandardMaterial(Object.assign({
      color, roughness: 0.57, metalness: 0.24
    }, options || {}));
  }

  function mesh(geometry, mat, parent, x, y, z) {
    const item = new THREE.Mesh(geometry, mat);
    item.position.set(x || 0, y || 0, z || 0);
    item.castShadow = true;
    item.receiveShadow = true;
    parent.add(item);
    return item;
  }

  function joint(parent, x, y, z, mat, radius) {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    parent.add(pivot);
    mesh(new THREE.CapsuleGeometry(radius * 0.48, radius * 1.25, 4, 8), mat, pivot, 0, -radius * .72, 0);
    mesh(new THREE.SphereGeometry(radius * .58, 10, 8), mat, pivot, 0, -radius * 1.43, 0);
    return pivot;
  }

  function makeActor(u) {
    const root = new THREE.Group();
    actorGroup.add(root);
    const bossId = u?.B?.id || '';
    const isBoss = !!u?.boss;
    const cls = u?.cls || (isBoss ? (bossId === 'fire' ? 'fire' : bossId === 'dragon' ? 'warrior' : 'frost') : u?.ai === 'tank' ? 'warrior' : 'frost');
    const palette = {
      warrior: [0x9b7650, 0xd7bd8c, 0x4a382c],
      fire: [0xa93217, 0xff8a36, 0x602515],
      frost: [0x316c94, 0x9ce9ff, 0x27445f],
      priest: [0xd2c493, 0xfff0bd, 0x6d5f40],
      druid: [0x367b42, 0xa6df74, 0x284b31]
    }[cls] || [0x806444, 0xe9d8b2, 0x403328];
    if (isBoss) {
      const bossColors = {
        fire: [0x8c210e, 0xff6a20, 0xffd44d],
        ice: [0x39749c, 0xbcefff, 0xefffff],
        vamp: [0x3c0928, 0x9e1644, 0xf13b61],
        dragon: [0x79501a, 0xe0a63b, 0xffd56b],
        training: [0x654629, 0xb48b54, 0xddd0a3]
      }[bossId] || [0x4d3025, 0xc98e53, 0xffdc87];
      palette.splice(0, 3, ...bossColors);
    }

    const cloth = material(palette[0]);
    const trim = material(palette[1], { metalness: .48, roughness: .35 });
    const dark = material(palette[2]);
    const skin = material(isBoss ? 0xf0c9a1 : 0xe2bd9a, { roughness: .72 });
    const body = new THREE.Group();
    root.add(body);
    const torso = mesh(new THREE.CylinderGeometry(isBoss ? 20 : 10, isBoss ? 34 : 18, isBoss ? 56 : 34, 8), cloth, body, 0, 53, 0);
    torso.scale.z = .72;
    const head = mesh(new THREE.SphereGeometry(isBoss ? 15 : 10, 12, 10), skin, body, 0, isBoss ? 96 : 72, 0);
    head.scale.z = .82;
    mesh(new THREE.CylinderGeometry(11, 19, isBoss ? 28 : 20, 8), trim, body, 0, 29, 0).scale.z = .78;

    const armL = joint(body, -15, 67, 0, trim, isBoss ? 13 : 9);
    const armR = joint(body, 15, 67, 0, trim, isBoss ? 13 : 9);
    const legL = joint(body, -8, 30, 0, dark, isBoss ? 11 : 7);
    const legR = joint(body, 8, 30, 0, dark, isBoss ? 11 : 7);
    const weapon = new THREE.Group();
    armR.add(weapon);
    weapon.position.set(0, -15, 3);
    const staff = cls !== 'warrior' && cls !== 'training';
    const weaponMat = material(cls === 'fire' ? 0xb67628 : cls === 'frost' ? 0x90dfff : cls === 'priest' ? 0xffe6a1 : 0x8ad06d, { metalness: .55 });
    mesh(new THREE.CylinderGeometry(2.5, 3.5, staff ? 62 : 54, 7), weaponMat, weapon, 0, -23, 0);
    mesh(staff ? new THREE.OctahedronGeometry(9) : new THREE.BoxGeometry(8, 38, 4), trim, weapon, 0, -54, 0);
    if (cls === 'warrior') {
      mesh(new THREE.BoxGeometry(22, 30, 7), dark, armL, 0, -19, 0);
      mesh(new THREE.BoxGeometry(5, 57, 8), weaponMat, weapon, 0, -52, 0);
    }

    const cape = mesh(new THREE.ConeGeometry(isBoss ? 39 : 22, isBoss ? 68 : 40, 8), dark, body, 0, 31, -10);
    cape.rotation.x = Math.PI;
    if (isBoss) {
      const skirt = mesh(new THREE.ConeGeometry(47, 42, 12), cloth, body, 0, 27, 0);
      skirt.scale.z = .72;
      const crownCount = bossId === 'ice' ? 7 : bossId === 'vamp' ? 2 : 5;
      for (let i = 0; i < crownCount; i++) {
        const x = (i - (crownCount - 1) / 2) * (bossId === 'ice' ? 6 : 8);
        const spike = mesh(new THREE.ConeGeometry(bossId === 'ice' ? 4 : 5, 20 + (i % 2) * 8, 5), trim, body, x, 111, 0);
        spike.rotation.z = (i - (crownCount - 1) / 2) * .14;
      }
    }
    const wings = [];
    if (cls === 'priest' || (isBoss && ['vamp', 'dragon'].includes(bossId))) {
      for (const side of [-1, 1]) {
        const wing = mesh(new THREE.ConeGeometry(isBoss ? 32 : 19, isBoss ? 95 : 58, 6), trim, body, side * (isBoss ? 42 : 25), 75, -9);
        wing.rotation.z = side * -.72;
        wing.rotation.x = .55;
        wings.push({ mesh: wing, side });
      }
    }
    if (cls === 'druid' || isBoss && bossId === 'dragon') {
      for (const side of [-1, 1]) {
        const horn = mesh(new THREE.ConeGeometry(6, 25, 6), trim, body, side * 9, 112, 0);
        horn.rotation.z = side * .65;
      }
    }
    const tail = isBoss && bossId === 'dragon' ? mesh(new THREE.CylinderGeometry(2, 8, 70, 7), dark, body, 0, 8, -23) : null;
    if (tail) tail.rotation.x = Math.PI / 2.4;
    const halo = mesh(new THREE.TorusGeometry(isBoss ? 54 : 31, 1.5, 6, 40), trim, root, 0, 2, 0);
    halo.rotation.x = Math.PI / 2;
    const castRing = mesh(new THREE.TorusGeometry(isBoss ? 82 : 50, 1.8, 8, 48), material(0xffca38, { emissive: 0x9d5410 }), root, 0, 5, 0);
    castRing.rotation.x = Math.PI / 2;
    castRing.visible = false;
    const aura = mesh(new THREE.CircleGeometry(isBoss ? 62 : 38, 40), material(palette[1], {
      transparent: true, opacity: .16, side: THREE.DoubleSide, emissive: palette[1], emissiveIntensity: .28
    }), root, 0, .8, 0);
    aura.rotation.x = -Math.PI / 2;
    const deathParticles = [];
    for (let i = 0; i < 14; i++) {
      const particleMaterial = material(palette[1], { transparent: true, opacity: 0, emissive: palette[1], emissiveIntensity: 1.2 });
      const particle = mesh(new THREE.SphereGeometry(2 + Math.random() * 2, 6, 5), particleMaterial, root, 0, -20, 0);
      particle.visible = false;
      deathParticles.push({ mesh: particle, vx: (Math.random() - .5) * 55, vy: 35 + Math.random() * 55, vz: (Math.random() - .5) * 55 });
    }
    const bear = new THREE.Group();
    root.add(bear);
    const bearMat = material(0x80502c), bearTrim = material(0xc08a50);
    mesh(new THREE.SphereGeometry(30, 12, 10), bearMat, bear, 0, 39, 0).scale.set(1.15, .82, .9);
    mesh(new THREE.SphereGeometry(19, 12, 10), bearMat, bear, 0, 59, 9);
    mesh(new THREE.SphereGeometry(9, 10, 8), bearTrim, bear, 0, 52, 23);
    for (const side of [-1, 1]) {
      mesh(new THREE.SphereGeometry(8, 8, 8), bearMat, bear, side * 16, 72, 4);
      mesh(new THREE.SphereGeometry(12, 10, 8), bearMat, bear, side * 19, 20, 1);
      mesh(new THREE.ConeGeometry(3, 9, 5), material(0xf1dfc2), bear, side * 24, 14, 9);
    }
    bear.visible = false;
    return { root, body, bear, torso, head, armL, armR, legL, legR, weapon, cape, wings, tail, halo, castRing, aura, deathParticles, palette, deadTime: 0, dying: false, lastX: Number(u?.x) || 0, lastY: Number(u?.y) || 0 };
  }

  function screenFacingAngle(u) {
    const face = Number(u?.face) || 0;
    const x = Math.cos(face), y = Math.sin(face);
    return Math.atan2(-y, x);
  }

  function animateActor(rig, u, dt, now) {
    const x = Number(u?.x) || 0, y = Number(u?.y) || 0;
    const dead = !!u?.dead, cast = u?.cast || null;
    const target = groundPoint(x, y);
    rig.root.position.set(target.x, 0, target.z);
    rig.root.rotation.y = screenFacingAngle(u);
    const speed = Math.hypot(x - rig.lastX, y - rig.lastY) / Math.max(dt, .001);
    rig.lastX = x; rig.lastY = y;
    const walking = !dead && speed > 8;
    const swing = Math.max(0, Number(u?.swing) || 0);
    const casting = !!(cast || u?.channel);
    const bearForm = Array.isArray(u?.buffs) && u.buffs.some(buff => buff?.id === 'bear');
    rig.body.visible = !bearForm;
    rig.bear.visible = bearForm;
    rig.bear.rotation.x = walking ? Math.sin(now * 10) * .06 : 0;
    rig.bear.rotation.z = dead ? -.9 : (Number(u?.flash) || 0) > 0 ? -.32 : 0;
    rig.bear.position.y = dead ? -Math.min(50, rig.deadTime * 24) : 0;
    const pulse = Math.sin(now * (walking ? 10 : 2.4));
    rig.body.position.y = dead ? -Math.min(50, rig.deadTime * 24) : Math.sin(now * 2.4) * 2;
    rig.body.rotation.z = dead ? -.9 : (Number(u?.flash) || 0) > 0 ? -.32 : walking ? -.06 : 0;
    rig.legL.rotation.x = walking ? pulse * .55 : 0;
    rig.legR.rotation.x = walking ? -pulse * .55 : 0;
    rig.armL.rotation.x = casting ? -2.35 : walking ? -pulse * .48 : 0;
    rig.armR.rotation.x = casting ? -2.35 : walking ? pulse * .48 : swing > 0 ? -Math.sin((.25 - swing) / .25 * Math.PI) * 2.6 : 0;
    rig.weapon.rotation.x = swing > 0 ? -.45 : 0;
    rig.cape.rotation.x = Math.PI + Math.sin(now * 2.2) * .08 + (walking ? pulse * .1 : 0);
    rig.wings.forEach(({ mesh: wing, side }) => { wing.rotation.z = side * (-.72 + Math.sin(now * 2.1 + side) * .12); });
    if (rig.tail) rig.tail.rotation.z = Math.sin(now * 2.4) * .25;
    rig.halo.rotation.z = now * -.22;
    rig.castRing.visible = casting && !dead;
    rig.castRing.rotation.y = now * 1.6;
    rig.castRing.material.color.set(cast && !cast?.inter ? 0xff3020 : 0xffd34d);
    rig.castRing.material.emissive.set(cast && !cast?.inter ? 0x8b1200 : 0x9d5410);
    const bright = (Number(u?.flash) || 0) > 0;
    rig.body.traverse(item => {
      if (item.isMesh && item.material && item !== rig.aura && item !== rig.castRing) {
        item.material.emissive.set(bright ? 0xff3344 : 0x000000);
        item.material.emissiveIntensity = bright ? 1.8 : 0;
        item.material.transparent = dead;
        item.material.opacity = dead ? Math.max(0, 1 - rig.deadTime * .48) : 1;
      }
    });
    if (dead) {
      if (!rig.dying) {
        rig.dying = true;
        rig.deathParticles.forEach(({ mesh: particle }) => {
          particle.visible = true;
          particle.position.set((Math.random() - .5) * 55, 18 + Math.random() * 70, (Math.random() - .5) * 45);
        });
      }
      rig.deadTime += dt;
      rig.deathParticles.forEach(particle => {
        particle.mesh.position.x += particle.vx * dt;
        particle.mesh.position.y += particle.vy * dt;
        particle.mesh.position.z += particle.vz * dt;
        particle.mesh.material.opacity = Math.max(0, 1 - rig.deadTime / 1.5);
        particle.mesh.visible = rig.deadTime < 1.5;
      });
    }
    rig.root.visible = !dead || rig.deadTime < 2;
    rig.aura.material.opacity = .12 + Math.sin(now * 3) * .04;
  }

  function clearGroup(group) {
    while (group.children.length) {
      const child = group.children[0];
      group.remove(child);
      child.traverse && child.traverse(item => {
        if (item.geometry) item.geometry.dispose();
        if (item.material) {
          if (Array.isArray(item.material)) item.material.forEach(m => m.dispose());
          else item.material.dispose();
        }
      });
    }
  }

  function makeArena(g, now) {
    if (builtArenaFor === g && width === builtArenaWidth && height === builtArenaHeight) return;
    clearGroup(arenaGroup);
    builtArenaFor = g;
    builtArenaWidth = width;
    builtArenaHeight = height;
    const a = { x0: 24, y0: 64, x1: width - 24, y1: height - 150 };
    const corners = [[a.x0, a.y0], [a.x1, a.y0], [a.x1, a.y1], [a.x0, a.y1]].map(p => groundPoint(p[0], p[1]));
    const borderPoints = corners.map(p => new THREE.Vector3(p.x, 1, p.z));
    borderPoints.push(borderPoints[0]);
    const bossColor = g?.B?.color || 0xc69b58;
    const border = new THREE.Line(new THREE.BufferGeometry().setFromPoints(borderPoints), new THREE.LineBasicMaterial({ color: bossColor, transparent: true, opacity: .38 }));
    arenaGroup.add(border);
    const center = groundPoint(width / 2, height * .48);
    const size = groundPoint(width / 2 + 220, height * .48);
    const radius = Math.max(40, Math.hypot(size.x - center.x, size.z - center.z));
    const rune = new THREE.Mesh(new THREE.TorusGeometry(radius, 1.3, 5, 96), new THREE.MeshBasicMaterial({ color: bossColor, transparent: true, opacity: .16 }));
    rune.rotation.x = Math.PI / 2;
    rune.position.set(center.x, 1.4, center.z);
    arenaGroup.add(rune);
    for (let i = 0; i < 8; i++) {
      const angle = i / 8 * Math.PI * 2 + now * .05;
      const p = new THREE.Vector3(center.x + Math.cos(angle) * radius, 1.5, center.z + Math.sin(angle) * radius);
      const runeStone = new THREE.Mesh(new THREE.OctahedronGeometry(9, 0), new THREE.MeshStandardMaterial({
        color: bossColor, emissive: bossColor, emissiveIntensity: .55 + Math.sin(now * 2 + i) * .2
      }));
      runeStone.position.copy(p);
      runeStone.rotation.y = angle;
      arenaGroup.add(runeStone);
    }
    const lightColor = new THREE.Color(bossColor);
    const glow = new THREE.PointLight(lightColor, 42, radius * 2.5);
    glow.position.set(center.x, 150 + Math.sin(now * 1.7) * 25, center.z);
    arenaGroup.add(glow);
  }

  function makeRange(g) {
    const p = g?.p;
    if (!p) return;
    const x = Number(p?.x) || 0, y = Number(p?.y) || 0;
    const origin = groundPoint(x, y);
    const skill = g?.rangeSkill;
    const key = !rangeEnabled || p?.dead ? 'off' : `${width}x${height}|${Number(p?.range) || 80}|${skill?.n || ''}:${Number(skill?.range) || ''}`;
    if (key !== rangeKey) {
      clearGroup(indicatorGroup);
      rangeKey = key;
      if (key === 'off') return;
      buildRange(p, skill, origin);
    }
    indicatorGroup.position.set(origin.x, 0, origin.z);
  }

  function buildRange(p, skill, origin) {
    const x = Number(p?.x) || 0, y = Number(p?.y) || 0;
    function circle(radius, color, opacity) {
      const edge = groundPoint(x + radius, y);
      const worldRadius = Math.max(8, Math.hypot(edge.x - origin.x, edge.z - origin.z));
      const disc = new THREE.Mesh(new THREE.CircleGeometry(worldRadius, 64), new THREE.MeshBasicMaterial({
        color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide
      }));
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(0, 2, 0);
      indicatorGroup.add(disc);
      const border = new THREE.Mesh(new THREE.RingGeometry(worldRadius * .985, worldRadius, 64), new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: opacity * 2.8, side: THREE.DoubleSide
      }));
      border.rotation.x = -Math.PI / 2;
      border.position.set(0, 2.4, 0);
      indicatorGroup.add(border);
    }
    circle(Number(p?.range) || 80, 0x7de4ff, .105);
    if (skill) {
      const radius = Math.max(70, Number(skill?.range) || (skill?.n === '冰霜爆擊' ? 200 : 180));
      circle(radius, 0xffd45c, .11);
      if (skill?.n === '龍息術') {
        const face = Number(p?.face) || 0;
        const to = groundPoint(x + Math.cos(face) * radius, y + Math.sin(face) * radius);
        const length = Math.hypot(to.x - origin.x, to.z - origin.z);
        const shape = new THREE.Shape();
        shape.moveTo(0, 0);
        shape.lineTo(length, -length * .5);
        shape.absarc(0, 0, length, -.46, .46, false);
        shape.lineTo(0, 0);
        const cone = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), new THREE.MeshBasicMaterial({
          color: 0xff642a, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false
        }));
        cone.rotation.x = -Math.PI / 2;
        cone.rotation.z = -face;
        cone.position.set(0, 2.8, 0);
        indicatorGroup.add(cone);
      }
    }
  }

  function update(g, dt) {
    if (!g) return;
    const now = clock.getElapsedTime();
    makeArena(g, now);
    const units = Array.isArray(g?.units) ? g.units.filter(u => u && typeof u === 'object') : [];
    for (const u of units) {
      let rig = actors.get(u);
      if (!rig) { rig = makeActor(u); actors.set(u, rig); }
      animateActor(rig, u, Number.isFinite(dt) && dt > 0 ? dt : clock.getDelta(), now);
    }
    for (const [u, rig] of actors) if (!units.includes(u)) {
      actorGroup.remove(rig.root);
      actors.delete(u);
    }
    makeRange(g);
  }

  function render() {
    renderer.render(scene, camera);
  }

  function updateToggleLabels() {
    for (const id of ['rangeToggleLobby', 'rangeToggleBattle']) {
      const button = document.getElementById(id);
      if (button) button.textContent = `🎯 ${id === 'rangeToggleLobby' ? '攻擊/施法範圍' : '範圍圈'}：${rangeEnabled ? '開' : '關'}`;
    }
  }
  updateToggleLabels();
  window.IBBattle3D = {
    ready: true,
    update,
    render,
    rangesEnabled: () => rangeEnabled,
    setRangesEnabled: value => { rangeEnabled = !!value; rangeKey = ''; updateToggleLabels(); }
  };
})();
