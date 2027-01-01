/* Система износа и отказов узлов. Чистая логика, без DOM. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.systems = SIM.systems || {};

  var IDS = ['battery', 'panto', 'bv', 'compressor', 'fans', 'brakeValve', 'motors'];

  function Damage(cfg, bus) {
    this.cfg = cfg;
    this.bus = bus;
    this.cond = {};
    for (var i = 0; i < IDS.length; i++) this.cond[IDS[i]] = 100;
    this.motors = [];
    for (i = 0; i < cfg.motors; i++) this.motors.push(100);
  }

  Damage.prototype.condition = function (id) {
    if (id === 'motors') return Math.min.apply(null, this.motors);
    return this.cond[id];
  };

  Damage.prototype.wear = function (id, amount) {
    var v = Math.max(0, this.condition(id) - amount);
    if (id === 'motors') {
      // износ равномерно по всем ТЭД
      for (var i = 0; i < this.motors.length; i++) this.motors[i] = v;
    } else this.cond[id] = v;
    if (v <= 0) this._fail(id);
  };

  Damage.prototype.burnMotor = function (idx) {
    if (this.motors[idx] > 0) {
      this.motors[idx] = 0;
      this._fail('motors');
      this.bus.emit('damage:motorBurned', { index: idx });
    }
  };

  Damage.prototype.repair = function (id, amount) {
    if (id === 'motors') {
      for (var i = 0; i < this.motors.length; i++) this.motors[i] = Math.min(100, this.motors[i] + amount);
    } else {
      this.cond[id] = Math.min(100, this.cond[id] + amount);
    }
    this.bus.emit('damage:repaired', { id: id, condition: this.condition(id) });
  };

  /* Случайный шанс отказа: интенсивные режимы повышают риск. */
  Damage.prototype.randomFailure = function (id, basePerSec, multiplier, dt) {
    if (this.condition(id) <= 0) return;
    if (Math.random() < basePerSec * (multiplier || 1) * dt) this._fail(id);
  };

  Damage.prototype._fail = function (id) {
    if (this.condition(id) > 0) return;
    this.bus.emit('damage:failed', { id: id });
  };

  Damage.prototype.all = function () {
    var out = {};
    for (var i = 0; i < IDS.length; i++) out[IDS[i]] = this.condition(IDS[i]);
    return out;
  };

  SIM.systems.Damage = Damage;
})(typeof window !== 'undefined' ? window : globalThis);
