/* Вспомогательные машины питаются от сети через токоприёмник.
   По порядку запуска (до включения БВ) — достаточно АБ и пантографа. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.systems = SIM.systems || {};

  function Auxiliary(cfg, bus, electrical, damage) {
    this.cfg = cfg;
    this.bus = bus;
    this.el = electrical;
    this.damage = damage;
    this.compressorEnabled = false;
    this.compressorOn = false;
    this.fansOn = false;
  }

  Auxiliary.prototype.toggleCompressor = function () {
    if (this.compressorEnabled) {
      this.compressorEnabled = false;
      this.bus.emit('compressor:changed', { enabled: false });
      return true;
    }
    if (!this._powered()) return this._fail('МК: нет питания (нужны АБ и токоприёмник)');
    if (this.damage.condition('compressor') <= 0) return this._fail('МК неисправен — требуется ремонт');
    this.compressorEnabled = true;
    this.bus.emit('compressor:changed', { enabled: true });
    return true;
  };

  Auxiliary.prototype.toggleFans = function () {
    if (this.fansOn) {
      this.fansOn = false;
      this.bus.emit('fans:changed', { on: false });
      return true;
    }
    if (!this._powered()) return this._fail('Вентиляторы: нет питания (нужны АБ и токоприёмник)');
    if (this.damage.condition('fans') <= 0) return this._fail('Вентиляторы неисправны — требуется ремонт');
    this.fansOn = true;
    this.bus.emit('fans:changed', { on: true });
    return true;
  };

  Auxiliary.prototype._powered = function () {
    return this.el.batteryOn && this.el.pantoRaised;
  };

  Auxiliary.prototype.update = function (dt, ctx) {
    var gr = ctx && ctx.gr != null ? ctx.gr : 0;
    this.compressorOn = this.compressorEnabled && this._powered() &&
      this.damage.condition('compressor') > 0 && gr < this.cfg.grMax;

    if (this.compressorOn) {
      this.damage.wear('compressor', 0.002 * dt);
      this.damage.randomFailure('compressor', 0.000015, 1, dt);
    }

    if (this.fansOn && !this._powered()) this.fansOn = false;
    if (this.fansOn) {
      this.damage.randomFailure('fans', 0.000008, 1, dt);
    }
  };

  Auxiliary.prototype.snapshot = function (s) {
    s.compressorEnabled = this.compressorEnabled;
    s.compressorOn = this.compressorOn;
    s.fansOn = this.fansOn;
  };

  Auxiliary.prototype._fail = function (msg) {
    this.bus.emit('aux:fail', { message: msg });
    return false;
  };

  SIM.systems.Auxiliary = Auxiliary;
})(typeof window !== 'undefined' ? window : globalThis);
