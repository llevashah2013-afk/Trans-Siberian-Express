/* Сборщик локомотива: держит все системы и контролирует порядок запуска.
   Все команды игрока идут через execute(), который проверяет чек-лист. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.systems = SIM.systems || {};

  var STEPS = [
    { id: 'battery',      label: 'АБ — аккумуляторная батарея',        key: 'B' },
    { id: 'signal_check', label: 'Проверка сигнализации',               key: 'N' },
    { id: 'panto',        label: 'Поднять токоприёмник',                key: 'P' },
    { id: 'compressor',   label: 'Мотор-компрессор (МК)',               key: 'M' },
    { id: 'fans',         label: 'Мотор-вентиляторы',                   key: 'V' },
    { id: 'bv',           label: 'Быстродействующий выключатель (БВ)',  key: 'Q' },
    { id: 'bp_charge',    label: 'Зарядить ТМ до 5,0 кгс/см² (кран Z)', key: 'Z' },
    { id: 'release',      label: 'Отпустить тормоза, снять ручной (H)', key: 'H' },
    { id: 'first_pos',    label: 'Первая позиция контроллера (W)',      key: 'W' },
  ];

  function Locomotive(cfg, bus) {
    this.cfg = cfg;
    this.bus = bus;
    this.damage = new SIM.systems.Damage(cfg, bus);
    this.air = new SIM.systems.Air(cfg, bus, this.damage);
    this.el = new SIM.systems.Electrical(cfg, bus, this.air, this.damage);
    this.aux = new SIM.systems.Auxiliary(cfg, bus, this.el, this.damage);
    this.traction = new SIM.systems.Traction(cfg, bus, this.el, this.aux, this.air, this.damage);
    this.alsn = new SIM.systems.ALSN(cfg, bus);
    this.fire = new SIM.systems.Fire(cfg, bus, this.aux, this.damage);

    this.signalChecked = false;
    this.stepDone = {};
    for (var i = 0; i < STEPS.length; i++) this.stepDone[STEPS[i].id] = false;
    this.started = false;

    var self = this;
    bus.on('alsn:autostop', function () {
      self.air.emergencyBrake();
      self.traction.releaseAll();
    });
    // нажатие КБ при автостопе снимает блокировку тяги; тормоза отпускаются
    // только после восстановления ТМ (как на реальной ВЛ-80)
    bus.on('alsn:pressed', function () {
      if (self.alsn.autostopActive && self.air.emergency) {
        self.air.releaseEmergency();
      }
    });
    bus.on('brake:emergency', function () {
      self.traction.releaseAll();
    });
    bus.on('fire:tripBV', function () {
      self.el.tripBV('пожар в секции');
    });
  }

  Locomotive.STEPS = STEPS;

  /* Команды машиниста. Возвращает true, если команда принята. */
  Locomotive.prototype.execute = function (action) {
    switch (action) {
      case 'battery_toggle':
        return this.el.toggleBattery();
      case 'signal_check':
        if (!this.el.batteryOn) return this._reject('Сначала включи АБ (B)');
        this.signalChecked = true;
        this.bus.emit('signal:checked', {});
        return true;
      case 'panto_toggle':
        if (!this.el.batteryOn) return this._reject('Сначала включи АБ (B)');
        if (!this.signalChecked) return this._reject('Сначала проверь сигнализацию (N)');
        return this.el.togglePanto();
      case 'compressor_toggle':
        return this.aux.toggleCompressor();
      case 'fans_toggle':
        return this.aux.toggleFans();
      case 'bv_toggle':
        if (!this.aux.fansOn) return this._reject('По инструкции: сначала включи вентиляторы (V)');
        return this.el.toggleBV();
      case 'handbrake_toggle':
        this.air.toggleHandbrake();
        return true;
      case 'emergency_brake':
        this.air.emergencyBrake();
        this.traction.releaseAll();
        return true;
      default:
        return false;
    }
  };

  Locomotive.prototype.setBrakeValve = function (v) {
    this.air.setBrakeValve(v);
  };

  Locomotive.prototype.pressVigilance = function () {
    this.alsn.pressVigilance();
  };

  Locomotive.prototype.extinguish = function (section) {
    return this.fire.extinguish(section);
  };

  Locomotive.prototype.update = function (dt, ctx) {
    var air = this.air, tr = this.traction;

    this.el.update(dt, { motorCurrent: tr.motorCurrent });
    this.aux.update(dt, { gr: air.gr });
    air.update(dt, {
      compressorOn: this.aux.compressorOn,
      auxCompressor: this.el.batteryOn && air.gr < this.cfg.grPantoMin,
    });
    tr.update(dt, {
      speedKmh: ctx ? ctx.speedKmh : 0,
      alsnCut: this.alsn.autostopActive,
    });
    this.alsn.update(dt, { brakeReleased: air.bc <= 0.1 });
    this.fire.update(dt, {
      fansOn: this.aux.fansOn && this.damage.condition('fans') > 0,
      motorCurrent: tr.motorCurrent,
    });

    this._updateChecklist();
  };

  Locomotive.prototype._updateChecklist = function () {
    var d = this.stepDone;
    var air = this.air;

    d.battery = this.el.batteryOn;
    d.signal_check = d.signal_check && this.el.batteryOn;
    d.panto = this.el.pantoRaised;
    d.compressor = this.aux.compressorEnabled;
    d.fans = this.aux.fansOn;
    d.bv = this.el.bvOn;
    d.bp_charge = air.bp >= this.cfg.bpService - 0.1 && air.bp <= this.cfg.bpService + 0.1;
    d.release = air.bc <= 0.15 && !air.handbrake;

    if (d.bv && d.bp_charge && d.release) {
      d.first_pos = d.first_pos || (this.traction.position >= 1);
    } else {
      d.first_pos = false;
    }
    this.started = d.first_pos;
  };

  Locomotive.prototype.checklistState = function () {
    var out = [];
    for (var i = 0; i < STEPS.length; i++) {
      out.push({
        label: STEPS[i].label,
        key: STEPS[i].key,
        done: this.stepDone[STEPS[i].id],
      });
    }
    return out;
  };

  Locomotive.prototype.snapshot = function () {
    var s = {};
    this.el.snapshot(s);
    this.aux.snapshot(s);
    this.air.snapshot(s);
    this.traction.snapshot(s);
    this.alsn.snapshot(s);
    this.fire.snapshot(s);
    s.started = this.started;
    s.damageAll = this.damage.all();
    s.motorsDamage = this.damage.motors.slice();
    return s;
  };

  Locomotive.prototype._reject = function (msg) {
    this.bus.emit('command:rejected', { message: msg });
    return false;
  };

  SIM.systems.Locomotive = Locomotive;
})(typeof window !== 'undefined' ? window : globalThis);
