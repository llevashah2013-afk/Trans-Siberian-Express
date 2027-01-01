/* Пожар: возгорание при перегреве ТЭД (вентиляторы выключены) или случайно.
   Игрок должен выйти из кабины и в нужной секции нажать кнопку
   экстренного тушения. Промедление — потеря локомотива. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.systems = SIM.systems || {};

  function Fire(cfg, bus, aux, damage) {
    this.cfg = cfg;
    this.bus = bus;
    this.aux = aux;
    this.damage = damage;
    this.heat = 0;           // 0..100+ накапливается от перегрева ТЭД
    this.burning = null;     // { section: 0|1, kind: 'motor'|'mech' }
    this.burnTime = 0;
    this._escalated = 0;     // сколько предупреждений уже выдано
  }

  Fire.prototype.update = function (dt, ctx) {
    var c = this.cfg;
    var fansOn = ctx && ctx.fansOn;
    var current = ctx ? ctx.motorCurrent : 0;

    if (!this.burning) {
      if (!fansOn && current > 350) {
        this.heat += c.fireHeatGainPerSec * dt * (current / 500);
      } else {
        this.heat = Math.max(0, this.heat - c.fireHeatCool * dt);
      }
      // редкий случайный пожар при долгой езде без вентиляторов
      if (!fansOn && current > 250 && Math.random() < 0.00006 * dt) {
        this._start('motor');
        return;
      }
      if (this.heat >= c.fireThreshold) this._start('motor');
      return;
    }

    // --- пожар горит ---
    this.burnTime += dt;
    if (this.burning.kind === 'motor') {
      this.damage.wear('motors', 2.5 * dt);
    }
    var stage = Math.floor(this.burnTime / 30);
    if (stage > this._escalated) {
      this._escalated = stage;
      if (stage === 1) {
        this.bus.emit('fire:escalated', { message: 'Пожар разгорается! БВ отключается защитой', critical: true });
      } else if (stage === 2) {
        this.bus.emit('fire:escalated', { message: 'Пожар охватывает секцию! Тушите немедленно', critical: true });
      }
    }
    if (stage >= 1 && this.burning.kind === 'motor') {
      // БВ уходит в защиту
      if (this.burnTime > 60) this._forceBV();
    }
    if (this.burnTime > c.fireFailSec) {
      this.bus.emit('fire:burnedOut', { section: this.burning.section });
    }
  };

  Fire.prototype._forceBV = (function () {
    var fired = false;
    return function () {
      if (fired) return;
      fired = true;
      var self = this;
      this.bus.on('fire:extinguished', function () { fired = false; });
      this.bus.emit('fire:tripBV', {});
    };
  })();

  Fire.prototype._start = function (kind) {
    if (this.burning) return;
    var section = Math.random() < 0.5 ? 0 : 1;
    this.burning = { section: section, kind: kind };
    this.burnTime = 0;
    this._escalated = 0;
    this.bus.emit('fire:started', { section: section, kind: kind });
  };

  /* Нажатие кнопки экстренного тушения в секции. */
  Fire.prototype.extinguish = function (section) {
    if (this.burning && this.burning.section === section) {
      this.burning = null;
      this.burnTime = 0;
      this.heat = Math.min(this.heat, 30);
      this.bus.emit('fire:extinguished', { section: section });
      return true;
    }
    return false;
  };

  Fire.prototype.snapshot = function (s) {
    s.fireBurning = this.burning;
    s.fireTime = this.burnTime;
    s.fireHeat = this.heat;
  };

  SIM.systems.Fire = Fire;
})(typeof window !== 'undefined' ? window : globalThis);
