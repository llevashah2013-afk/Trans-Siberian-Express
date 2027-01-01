/* Электрическая система: АБ, токоприёмник, БВ, контактная сеть. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.systems = SIM.systems || {};

  function Electrical(cfg, bus, air, damage) {
    this.cfg = cfg;
    this.bus = bus;
    this.air = air;
    this.damage = damage;
    this.batteryOn = false;
    this.pantoRaised = false;
    this.pantoAnim = 0;      // 0..1 для рендера
    this.bvOn = false;
    this.bvTripped = false;
    this.catenaryKV = 0;     // 25 кВ при поднятом пантографе
    this.boardKV = 0;        // 110 В от АБ
  }

  Electrical.prototype.toggleBattery = function () {
    if (this.batteryOn) {
      this.batteryOn = false;
      if (this.pantoRaised) this.lowerPanto();
      this.bvOn = false;
    } else {
      if (this.damage.condition('battery') <= 0) return this._fail('battery', 'АБ неисправна');
      this.batteryOn = true;
    }
    this.bus.emit('battery:changed', { on: this.batteryOn });
    return true;
  };

  Electrical.prototype.togglePanto = function () {
    if (this.pantoRaised) { this.lowerPanto(); return true; }
    if (!this.batteryOn) return this._fail('panto', 'Нет АБ: токоприёмник не поднять');
    if (this.air.gr < this.cfg.grPantoMin) return this._fail('panto', 'Нет воздуха в ГР (' + this.air.gr.toFixed(1) + ' кгс/см²): пантограф не поднимется');
    if (this.damage.condition('panto') <= 0) return this._fail('panto', 'Токоприёмник неисправен — требуется ремонт');
    this.pantoRaised = true;
    this.bus.emit('panto:changed', { raised: true });
    return true;
  };

  Electrical.prototype.lowerPanto = function () {
    if (!this.pantoRaised) return false;
    this.pantoRaised = false;
    this.bvOn = false; // снятие напряжения — БВ отключается
    this.bus.emit('panto:changed', { raised: false });
    return true;
  };

  Electrical.prototype.toggleBV = function () {
    if (this.bvOn) {
      this.bvOn = false;
      this.bus.emit('bv:changed', { on: false });
      return true;
    }
    if (!this.batteryOn) return this._fail('bv', 'Нет АБ: БВ не включить');
    if (!this.pantoRaised) return this._fail('bv', 'Токоприёмник опущен: БВ не включить');
    if (this.damage.condition('bv') <= 0) return this._fail('bv', 'БВ неисправен — требуется ремонт');
    this.bvOn = true;
    this.bvTripped = false;
    this.bus.emit('bv:changed', { on: true });
    return true;
  };

  /* Срабатывание защиты (перегрузка, автостоп, пожар). */
  Electrical.prototype.tripBV = function (reason) {
    if (!this.bvOn) return false;
    this.bvOn = false;
    this.bvTripped = true;
    this.bus.emit('bv:tripped', { reason: reason || 'перегрузка' });
    this.bus.emit('bv:changed', { on: false, tripped: true });
    return true;
  };

  Electrical.prototype.update = function (dt, ctx) {
    var target = this.pantoRaised ? 1 : 0;
    var speed = dt * 0.7;
    if (this.pantoAnim < target) this.pantoAnim = Math.min(1, this.pantoAnim + speed);
    else this.pantoAnim = Math.max(0, this.pantoAnim - speed);

    this.boardKV = this.batteryOn ? 110 : 0;
    this.catenaryKV = this.pantoRaised ? 25 : 0;

    // защита по току ТЭД
    if (this.bvOn && ctx && ctx.motorCurrent > this.cfg.tripCurrentA) {
      this.tripBV('перегрузка ТЭД');
    }
  };

  Electrical.prototype.snapshot = function (s) {
    s.battery = this.batteryOn;
    s.pantoRaised = this.pantoRaised;
    s.pantoAnim = this.pantoAnim;
    s.bvOn = this.bvOn;
    s.bvTripped = this.bvTripped;
    s.catenaryKV = this.catenaryKV;
    s.boardKV = this.boardKV;
  };

  Electrical.prototype._fail = function (id, msg) {
    this.bus.emit('electrical:fail', { id: id, message: msg });
    return false;
  };

  SIM.systems.Electrical = Electrical;
})(typeof window !== 'undefined' ? window : globalThis);
