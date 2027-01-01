/* Процедурные текстуры: генерируются на canvas при старте, без внешних файлов.
   Такой подход работает даже с file:// и не тянет вес тяжёлых изображений. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.render = SIM.render || {};

  function cv(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function tex(canvas, rx, ry) {
    var t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry || rx);
    t.anisotropy = 4;
    return t;
  }

  /* Случайные пятна-крапинки заданных цветов */
  function speckle(ctx, w, h, n, colors, rMin, rMax) {
    for (var i = 0; i < n; i++) {
      ctx.fillStyle = colors[(Math.random() * colors.length) | 0];
      var r = rMin + Math.random() * (rMax - rMin);
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, r, 0, 6.283);
      ctx.fill();
    }
  }

  /* Трава: база с пятнами и штрихами */
  function ground() {
    var c = cv(256, 256), x = c.getContext('2d');
    x.fillStyle = '#5b6b40'; x.fillRect(0, 0, 256, 256);
    speckle(x, 256, 256, 900, ['#52653c', '#647a45', '#4e5f38', '#6e8049'], 1, 4);
    for (var i = 0; i < 60; i++) {
      x.strokeStyle = 'rgba(40,60,28,0.35)';
      x.beginPath();
      var px = Math.random() * 256, py = Math.random() * 256;
      x.moveTo(px, py); x.lineTo(px + 3, py + 7); x.stroke();
    }
    return tex(c, 220, 2200);
  }

  /* Щебень балласта */
  function ballast() {
    var c = cv(256, 256), x = c.getContext('2d');
    x.fillStyle = '#57504a'; x.fillRect(0, 0, 256, 256);
    speckle(x, 256, 256, 1500, ['#6b625a', '#4a443e', '#7a7168', '#3e3933', '#8a8078'], 1, 3.5);
    return tex(c, 6, 320);
  }

  /* Дерево шпалы */
  function wood() {
    var c = cv(64, 32), x = c.getContext('2d');
    x.fillStyle = '#4d3b28'; x.fillRect(0, 0, 64, 32);
    for (var i = 0; i < 10; i++) {
      x.strokeStyle = i % 2 ? 'rgba(30,22,14,0.7)' : 'rgba(90,70,48,0.5)';
      x.beginPath(); x.moveTo(0, 3 + i * 3); x.lineTo(64, 2 + i * 3.2); x.stroke();
    }
    return tex(c);
  }

  /* Бетон платформы со швами */
  function concrete() {
    var c = cv(128, 128), x = c.getContext('2d');
    x.fillStyle = '#9d9d95'; x.fillRect(0, 0, 128, 128);
    speckle(x, 128, 128, 400, ['#8f8f88', '#a8a8a0', '#949489'], 1, 2.5);
    x.strokeStyle = 'rgba(70,70,66,0.8)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(0, 64); x.lineTo(128, 64); x.stroke();
    x.beginPath(); x.moveTo(64, 0); x.lineTo(64, 64); x.stroke();
    return tex(c, 2, 40);
  }

  /* Кирпич депо */
  function brick() {
    var c = cv(128, 128), x = c.getContext('2d');
    x.fillStyle = '#7d4f3a'; x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#6a4230';
    for (var r = 0; r < 8; r++) {
      for (var b = 0; b < 4; b++) {
        x.fillRect(b * 32 + (r % 2 ? 16 : 0) + 1, r * 16 + 1, 30, 14);
      }
    }
    speckle(x, 128, 128, 200, ['#714733', '#865a44'], 1, 2);
    return tex(c, 6, 3);
  }

  /* Профнастил (крыши) */
  function roof() {
    var c = cv(64, 64), x = c.getContext('2d');
    for (var i = 0; i < 8; i++) {
      var g = x.createLinearGradient(0, i * 8, 0, i * 8 + 8);
      g.addColorStop(0, '#6a6f74'); g.addColorStop(0.5, '#4e545a'); g.addColorStop(1, '#6a6f74');
      x.fillStyle = g; x.fillRect(0, i * 8, 64, 8);
    }
    return tex(c, 4, 24);
  }

  /* Тёмный металл (тележки, колёса) */
  function metal() {
    var c = cv(64, 64), x = c.getContext('2d');
    x.fillStyle = '#2a2c30'; x.fillRect(0, 0, 64, 64);
    speckle(x, 64, 64, 250, ['#33363b', '#222428', '#3a3d43'], 1, 2.5);
    return tex(c);
  }

  /* Стекло с бликом */
  function glass() {
    var c = cv(64, 64), x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, '#3d5a70'); g.addColorStop(0.55, '#22303c'); g.addColorStop(1, '#54718a');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    x.fillStyle = 'rgba(255,255,255,0.16)';
    x.beginPath(); x.moveTo(6, 44); x.lineTo(30, 6); x.lineTo(40, 6); x.lineTo(14, 48); x.fill();
    return tex(c);
  }

  /* Бок локомотива: зелёный с бежевой полосой и надписью */
  function locoSide() {
    var c = cv(512, 128), x = c.getContext('2d');
    x.fillStyle = '#2e6a3e'; x.fillRect(0, 0, 512, 128);
    x.fillStyle = '#cfc9a8'; x.fillRect(0, 46, 512, 26);
    x.fillStyle = '#1f4a2c'; x.fillRect(0, 0, 512, 8); x.fillRect(0, 120, 512, 8);
    x.fillStyle = 'rgba(255,255,255,0.07)';
    for (var i = 0; i < 512; i += 24) x.fillRect(i, 0, 12, 128);
    x.fillStyle = '#cfc9a8'; x.font = 'bold 22px sans-serif';
    x.fillText('ВЛ-80', 224, 66);
    x.fillStyle = '#26301f'; x.fillRect(30, 18, 26, 26); x.fillRect(440, 18, 26, 26);
    speckle(x, 512, 128, 120, ['rgba(20,20,16,0.12)', 'rgba(255,255,255,0.06)'], 1, 3);
    return tex(c);
  }

  /* Лоб секции: решётка вентилятора и фары */
  function locoFace() {
    var c = cv(128, 128), x = c.getContext('2d');
    x.fillStyle = '#2e6a3e'; x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#3a3d40'; x.fillRect(14, 44, 100, 46);
    x.strokeStyle = '#26282b'; x.lineWidth = 2;
    for (var i = 0; i < 6; i++) { x.beginPath(); x.moveTo(16, 48 + i * 7); x.lineTo(112, 48 + i * 7); x.stroke(); }
    x.fillStyle = '#f8f0d0';
    x.beginPath(); x.arc(28, 100, 7, 0, 6.283); x.fill();
    x.beginPath(); x.arc(100, 100, 7, 0, 6.283); x.fill();
    return tex(c);
  }

  /* Бок вагона: рифлёный металл */
  function wagon(color, rust) {
    var c = cv(512, 128), x = c.getContext('2d');
    x.fillStyle = color; x.fillRect(0, 0, 512, 128);
    for (var i = 0; i < 512; i += 26) {
      x.fillStyle = 'rgba(255,255,255,0.10)'; x.fillRect(i, 10, 6, 108);
      x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(i + 6, 10, 4, 108);
    }
    x.fillStyle = '#2b2b2b'; x.fillRect(0, 0, 512, 12); x.fillRect(0, 116, 512, 12);
    if (rust) speckle(x, 512, 128, 260, ['rgba(120,70,40,0.5)', 'rgba(90,50,30,0.4)'], 1, 5);
    else speckle(x, 512, 128, 120, ['rgba(0,0,0,0.12)', 'rgba(255,255,255,0.08)'], 1, 3);
    return tex(c, 2, 1);
  }

  /* Холм */
  function hill() {
    var c = cv(128, 128), x = c.getContext('2d');
    x.fillStyle = '#516d4c'; x.fillRect(0, 0, 128, 128);
    speckle(x, 128, 128, 500, ['#465e42', '#5e7a54', '#3f573c'], 1, 4);
    return tex(c, 4, 2);
  }

  /* Облако-спрайт */
  function cloud() {
    var c = cv(128, 128), x = c.getContext('2d');
    for (var i = 0; i < 7; i++) {
      var px = 24 + Math.random() * 80, py = 40 + Math.random() * 40, r = 18 + Math.random() * 26;
      var g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 6.283); x.fill();
    }
    return tex(c);
  }

  /* Небо-градиент для купола */
  function sky() {
    var c = cv(4, 256), x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#2e5f9e'); g.addColorStop(0.45, '#7fa9d4');
    g.addColorStop(0.72, '#b8d3e8'); g.addColorStop(1, '#d9e2e8');
    x.fillStyle = g; x.fillRect(0, 0, 4, 256);
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }

  /* Рельсовый металл */
  function rail() {
    var c = cv(16, 64), x = c.getContext('2d');
    x.fillStyle = '#5c5148'; x.fillRect(0, 0, 16, 64);
    x.fillStyle = '#8a8f96'; x.fillRect(4, 0, 8, 64);
    speckle(x, 16, 64, 60, ['rgba(120,70,40,0.4)'], 1, 2);
    return tex(c, 1, 400);
  }

  SIM.render.Textures = {
    ground: ground, ballast: ballast, wood: wood, concrete: concrete,
    brick: brick, roof: roof, metal: metal, glass: glass,
    locoSide: locoSide, locoFace: locoFace, wagon: wagon,
    hill: hill, cloud: cloud, sky: sky, rail: rail,
  };
})(typeof window !== 'undefined' ? window : globalThis);
