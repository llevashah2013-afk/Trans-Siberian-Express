/* Сборка игры: миссия, состояния, сигналы, взаимодействия, главный цикл. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};

  var DAMAGE_NAMES = {
    battery: 'аккумуляторная батарея',
    panto: 'токоприёмник',
    bv: 'быстродействующий выключатель',
    compressor: 'мотор-компрессор',
    fans: 'мотор-вентиляторы',
    brakeValve: 'кран машиниста',
    motors: 'тяговые двигатели',
  };

  function Game() {
    this.cfg = SIM.data.VL80;
    this.bus = new SIM.core.EventBus();
    this.state = new SIM.core.GameState();
    this.hud = new SIM.ui.HUD(this.bus);
    this.audio = new SIM.audio.AudioSys(this.bus);
    this.loco = new SIM.systems.Locomotive(this.cfg, this.bus);
    this.physics = new SIM.physics.TrainPhysics(this.cfg, this.bus);
    this.canvas = document.getElementById('scene');
    this.scene = new SIM.render.SimScene(this.canvas, this.bus);
    this.cab = SIM.render.buildCab(this.scene.scene);
    this.input = new SIM.core.Input(this.canvas);
    this.camRig = new SIM.render.CameraRig(this.scene.camera, this.input);

    this.checklistVisible = true;
    this.paused = false;
    this.signals = [];
    this.interactHold = 0;
    this._ctrlCooldown = 0;
    this._wireEvents();
    this._menu();

    var self = this;
    document.getElementById('btn-start').onclick = function () { self.startRun(); };
    document.getElementById('btn-restart').onclick = function () { location.reload(); };
    this.canvas.addEventListener('click', function () {
      if (self.state.phase !== 'menu' && self.state.phase !== 'done' && !self.paused) self.input.requestLock();
    });
    window.addEventListener('keydown', function (e) {
      if (e.code === 'F5') { e.preventDefault(); location.reload(); }
    });

    // интерьер кабины внутри локомотива: двусторонний рендер стен,
    // чтобы изнутри кабины стены были видны
    this.scene.locoGroup.traverse(function (o) {
      if (o.material) o.material.side = THREE.DoubleSide;
    });

    this.loop = new SIM.core.GameLoop(this._sim.bind(this), this._render.bind(this));
    this.loop.start();
  }

  Game.prototype._menu = function () {
    this.state.generateMission();
    this.hud.showMenu(this.state.briefText());
    this.camRig.setMode('ext');
  };

  Game.prototype.startRun = function () {
    this.audio.ensure();
    this.hud.hideMenu();
    this.hud.show(true);
    this.state.phase = 'walk';
    this.scene.setWagons(this.state.wagons);
    this.camRig.setMode('walk');
    this.camRig.walk.x = -4.3;
    this.camRig.walk.y = 1.7;
    this.camRig.walk.z = this.physics.pos - 6;
    this.input.enabled = true;
    this.input.requestLock();
    this.hud.message('Смена принята. Осмотри локомотив, подойди к кабине и нажми E, чтобы сесть', 'good');
  };

  Game.prototype._wireEvents = function () {
    var self = this;
    var bus = this.bus, hud = this.hud, state = this.state;
    bus.on('command:rejected', function (e) { hud.message(e.message, 'warn'); });
    bus.on('electrical:fail', function (e) { hud.message(e.message, 'warn'); });
    bus.on('aux:fail', function (e) { hud.message(e.message, 'warn'); });
    bus.on('bv:tripped', function (e) { hud.message('БВ отключился: ' + e.reason, 'bad'); });
    bus.on('damage:failed', function (e) {
      hud.message('Отказ узла: ' + (DAMAGE_NAMES[e.id] || e.id) + ' — требуется ремонт (найди узел в секции, удерживай E)', 'bad');
    });
    bus.on('alsn:autostop', function () {
      state.autostops++; state.penalties++;
      hud.message('АЛСН: автостоп! Экстренное торможение, тяга снята', 'bad');
    });
    bus.on('alsn:signal', function () { hud.message('АЛСН: нажми кнопку бдительности (Space)!', 'warn'); });
    bus.on('traction:slip', function () { hud.message('Боксование: тяга ограничена сцеплением', 'warn'); });
    bus.on('traction:overheat', function () { hud.message('Перегрев ТЭД! Включи вентиляторы (V)', 'bad'); });
    bus.on('traction:rejected', function (e) { hud.message(e.message, 'warn'); });
    bus.on('fire:started', function (e) {
      hud.message('ПОЖАР в ' + (e.section === 0 ? 'передней' : 'задней') + ' секции! Выйди из кабины (F) и нажми кнопку тушения', 'bad');
    });
    bus.on('fire:escalated', function (e) { hud.message(e.message, 'bad'); });
    bus.on('fire:extinguished', function () {
      state.firesExtinguished++;
      hud.message('Пожар потушен', 'good');
    });
    bus.on('fire:burnedOut', function () {
      self.fail('Локомотив сгорел', 'Пожар не потушен вовремя. ' + state.summary());
    });
    bus.on('brake:skid', function () { hud.message('Юз колёсных пар при торможении', 'warn'); });
    bus.on('train:jerk', function () {
      var f = document.getElementById('impact-flash');
      f.style.opacity = 0.7;
      setTimeout(function () { f.style.opacity = 0; }, 300);
    });
  };

  Game.prototype.fail = function (title, reason) {
    this.state.phase = 'done';
    this.input.enabled = false;
    this.input.releaseLock();
    this.hud.showFail(title, reason);
  };

  Game.prototype._finish = function () {
    this.state.phase = 'done';
    this.input.enabled = false;
    this.input.releaseLock();
    this.hud.showFail('Смена выполнена', this.state.summary());
  };

  /* ---------- Сигналы ---------- */
  Game.prototype._generateSignals = function () {
    var c = this.cfg;
    var last = this.signals.length ? this.signals[this.signals.length - 1].z : 0;
    while (last < this.physics.pos + c.stationEveryM + 4000) {
      var r = Math.random();
      this.signals.push({ z: last + c.signalEveryM, color: r < 0.55 ? 2 : (r < 0.8 ? 1 : 0), passed: false });
      last += c.signalEveryM;
    }
  };

  Game.prototype.signalIndexFor = function (z) {
    for (var i = 0; i < this.signals.length; i++) {
      if (this.signals[i].z === z) return this.signals[i].color;
    }
    return 2;
  };

  Game.prototype._checkSignals = function () {
    for (var i = 0; i < this.signals.length; i++) {
      var s = this.signals[i];
      if (!s.passed && this.physics.pos > s.z) {
        s.passed = true;
        if (s.color === 0) {
          this.state.spadPassed++;
          this.state.penalties += 5;
          this.loco.air.emergencyBrake();
          this.loco.traction.releaseAll();
          this.hud.message('ПРОЕЗД ЗАПРЕЩАЮЩЕГО СИГНАЛА! Экстренное торможение', 'bad');
        }
      }
    }
  };

  /* ---------- Действия игрока ---------- */
  Game.prototype._handleActions = function () {
    var actions = this.input.consumeActions();
    var phase = this.state.phase;
    for (var i = 0; i < actions.length; i++) {
      var a = actions[i];
      if (a === 'pause') { this._togglePause(); continue; }
      if (a === 'checklist_toggle') {
        this.checklistVisible = !this.checklistVisible;
        this.hud.toggleChecklist(this.checklistVisible);
        continue;
      }
      if (phase === 'walk') {
        if (a === 'interact') this._interact();
        else if (a === 'walk_toggle') this._tryEnterCab();
        continue; // контроллер и тормоза в ходьбе недоступны
      }
      if (phase === 'cab') {
        switch (a) {
          case 'vigilance': this.loco.pressVigilance(); break;
          case 'battery_toggle': case 'signal_check': case 'panto_toggle':
          case 'compressor_toggle': case 'fans_toggle': case 'bv_toggle':
          case 'handbrake_toggle': case 'emergency_brake':
            if (this.loco.execute(a)) this.audio.click();
            break;
          case 'reverser_forward': this._setReverser('fwd'); break;
          case 'reverser_back': this._setReverser('back'); break;
          case 'walk_toggle': this._tryExitCab(); break;
        }
      }
    }
  };

  Game.prototype._setReverser = function (target) {
    var tr = this.loco.traction;
    if (tr.reverser === target) {
      tr.setReverser('none');
    } else if (tr.reverser !== 'none') {
      tr.setReverser('none');
    } else {
      tr.setReverser(target);
    }
  };

  Game.prototype._handleBrakeValve = function (dt) {
    if (this.input.isDown('KeyZ')) this.loco.setBrakeValve(Math.max(0, this.loco.air.brakeValve - 0.4 * dt));
    if (this.input.isDown('KeyC')) this.loco.setBrakeValve(Math.min(1, this.loco.air.brakeValve + 0.4 * dt));
    if (this.input.isDown('KeyX')) this.loco.setBrakeValve(0.5);
    if ((this.input.isDown('ShiftLeft') || this.input.isDown('ShiftRight')) && this.input.isDown('KeyC')) {
      this.loco.execute('emergency_brake');
    }
  };

  /* ---------- Взаимодействия в ходьбе ---------- */
  Game.prototype._interactables = function () {
    var pos = this.physics.pos;
    var list = [
      { id: 'fire_front', kind: 'fire', section: 0, label: 'Кнопка экстренного тушения (передняя секция)', x: 1.4, z: pos - 12 },
      { id: 'fire_rear', kind: 'fire', section: 1, label: 'Кнопка экстренного тушения (задняя секция)', x: 1.4, z: pos - 29 },
      { id: 'repair_compressor', kind: 'repair', target: 'compressor', label: 'Мотор-компрессор (ремонт)', x: -1.4, z: pos - 20 },
      { id: 'repair_fans', kind: 'repair', target: 'fans', label: 'Мотор-вентиляторы (ремонт)', x: -1.4, z: pos - 14 },
      { id: 'repair_bv', kind: 'repair', target: 'bv', label: 'БВ (ремонт)', x: 1.4, z: pos - 3 },
      { id: 'repair_brakevalve', kind: 'repair', target: 'brakeValve', label: 'Кран машиниста (ремонт)', x: -1.4, z: pos - 24 },
      { id: 'repair_motors', kind: 'repair', target: 'motors', label: 'Тяговые двигатели (ремонт)', x: 1.4, z: pos - 10 },
      { id: 'repair_battery', kind: 'repair', target: 'battery', label: 'АБ (ремонт)', x: -1.4, z: pos - 31 },
      { id: 'repair_panto', kind: 'repair', target: 'panto', label: 'Токоприёмник (ремонт)', x: -1.4, z: pos - 16 },
    ];
    return list.filter(function (m) {
      if (m.kind === 'fire') return true;
      return this.loco.damage.condition(m.target) < 100;
    }, this);
  };

  Game.prototype._nearestInteractable = function () {
    var p = this.camRig.walk;
    var list = this._interactables();
    var best = null, bestD = 1.8;
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (m.kind === 'fire' && (!this.loco.fire.burning || this.loco.fire.burning.section !== m.section)) continue;
      var d = Math.hypot(p.x - m.x, p.z - m.z);
      if (d < bestD) { bestD = d; best = m; }
    }
    return best;
  };

  Game.prototype._interact = function () {
    var p = this.camRig.walk;
    // сесть в кабину
    if (Math.abs(p.x) < 3.2 && p.z > this.physics.pos - 8 && p.z < this.physics.pos - 1) {
      this.state.phase = 'cab';
      this.camRig.setMode('cab');
      this.input.requestLock();
      this.hud.message('Ты в кабине. Открой чек-лист запуска (Tab)', 'good');
      return;
    }
    var m = this._nearestInteractable();
    if (!m) { this.hud.message('Рядом ничего нет', 'warn'); return; }
    if (m.kind === 'fire') {
      if (this.loco.extinguish(m.section)) {
        this.audio.alarm();
      } else {
        this.hud.message('Здесь пожара нет', 'warn');
      }
    }
  };

  Game.prototype._repairHold = function (dt) {
    if (this.state.phase !== 'walk') return;
    var m = this._nearestInteractable();
    if (m && m.kind === 'repair' && Math.abs(this.physics.speed) < 0.3 && this.input.isDown('KeyE')) {
      this.interactHold += dt;
      if (this.interactHold >= this.cfg.fireExtinguishHold) {
        this.interactHold = 0;
        this.loco.damage.repair(m.target, 60);
        this.state.repairs++;
        this.hud.message('Узел отремонтирован: ' + (DAMAGE_NAMES[m.target] || m.target), 'good');
      }
    } else {
      this.interactHold = 0;
    }
  };

  Game.prototype._tryEnterCab = function () {
    var p = this.camRig.walk;
    if (Math.abs(p.x) < 3.2 && p.z > this.physics.pos - 8 && p.z < this.physics.pos - 1) {
      this.state.phase = 'cab';
      this.camRig.setMode('cab');
      this.input.requestLock();
    } else {
      this.hud.message('Подойди к кабине, чтобы сесть', 'warn');
    }
  };

  Game.prototype._tryExitCab = function () {
    if (Math.abs(this.physics.speed) > 0.5) {
      this.hud.message('Нельзя ходить на ходу поезда', 'warn');
      return;
    }
    this.state.phase = 'walk';
    this.camRig.setMode('walk');
    this.camRig.walk.x = -4.3;
    this.camRig.walk.y = 1.7;
    this.camRig.walk.z = this.physics.pos - 6;
    this.input.requestLock();
  };

  Game.prototype._togglePause = function () {
    this.paused = !this.paused;
    this.hud.togglePause(this.paused);
    if (this.paused) this.input.releaseLock();
  };

  /* ---------- Границы ходьбы ---------- */
  Game.prototype._walkMove = function (dx, dz) {
    var w = this.camRig.walk;
    var nx = Math.max(-8, Math.min(2.8, w.x + dx));
    var nz = Math.max(this.physics.pos - 45, Math.min(this.physics.pos + 60, w.z + dz));
    w.x = nx; w.z = nz;
  };

  /* ---------- Цикл ---------- */
  Game.prototype._sim = function (dt) {
    if (this.paused || this.state.phase === 'menu' || this.state.phase === 'done') return;
    this.state.clockSec += dt;
    this._generateSignals();
    this._handleActions();
    this._repairHold(dt);

    if (this.state.phase === 'cab') {
      this._handleBrakeValve(dt);
      this._ctrlCooldown -= dt;
      if (this._ctrlCooldown <= 0 && this.input.isDown('KeyW')) {
        this.loco.traction.step(1); this._ctrlCooldown = 0.16;
      }
      if (this._ctrlCooldown <= 0 && this.input.isDown('KeyS')) {
        this.loco.traction.step(-1); this._ctrlCooldown = 0.16;
      }
    }

    this.loco.update(dt, { speedKmh: Math.abs(this.physics.speed) * 3.6 });
    this.physics.update(dt, this.loco, this.state);
    this.state.distanceKm = Math.max(0, this.physics.pos) / 1000;
    this._checkSignals();
    if (this.state.distanceKm >= this.state.route.km) this._finish();
  };

  Game.prototype._render = function (dtFrame) {
    var s = this.loco.snapshot();
    this.physics.snapshot(s, this.state);

    // визуал пожара: позиция и видимость
    for (var i = 0; i < this.scene.fireGroups.length; i++) {
      var fg = this.scene.fireGroups[i];
      if (s.fireBurning && s.fireBurning.section === i) {
        fg.visible = true;
        fg.position.set(0, 0, s.posM - (i === 0 ? 8 : 25));
      } else {
        fg.visible = false;
      }
    }

    this.cab.group.position.z = s.posM;
    this.cab.lever.rotation.x = -0.3 - s.position / 33 * 0.8;
    this.scene.signalFn = this.signalIndexFor.bind(this);
    this.scene.update(dtFrame, s, this.state);
    this.camRig.update(dtFrame, {
      posM: s.posM, speedKmh: s.speedKmh, walkMove: this._walkMove.bind(this),
    });
    this.scene.render();

    this.hud.update(s, this.state);
    this.hud.setChecklist(this.loco.checklistState());
    this.audio.update(dtFrame, s);
    this.hud.setFireFlash(s.fireBurning ? Math.min(0.55, s.fireTime / 150) : 0);
    this._hint();
  };

  Game.prototype._hint = function () {
    if (this.state.phase === 'walk') {
      var m = this._nearestInteractable();
      if (m) this.hud.hint('E — ' + m.label);
      else this.hud.hint('F — сесть в кабину · WASD — ходьба');
    } else if (this.state.phase === 'cab') {
      if (!this.loco.started) this.hud.hint('Запуск по чек-листу — Tab');
      else this.hud.hint('W/S — позиции · Z/X/C — кран машиниста · Space — бдительность');
    }
  };

  window.addEventListener('DOMContentLoaded', function () {
    if (!NS.THREE) {
      document.body.innerHTML = '<p style="color:#fff;padding:20px">Не загрузился Three.js — проверь соединение с интернетом.</p>';
      return;
    }
    new Game();
  });

  SIM.Game = Game;
})(typeof window !== 'undefined' ? window : globalThis);
