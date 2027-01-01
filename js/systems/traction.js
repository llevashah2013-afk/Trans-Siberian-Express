/* Тяга: контроллер машиниста (0–33), реверс, ток ТЭД, тяговое усилие, перегрев.
   Тяга разрешена только при БВ + пантограф + выбранном направлении.
   Без вентиляторов ТЭД перегреваются — растёт риск пожара. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.systems = SIM.systems || {};

  function Traction(cfg, bus, el, aux, air, damage) {
    this.cfg = cfg;
    this.bus = bus;
    this.el = el;
    this.aux = aux;
    this.air = air;
    this.damage = damage;
    this.position = 0;
    this.reverser = 'none'; // none | fwd | back
    this.motorCurrent = 0;
    this.tractiveForceN = 0;
    this.overheat = 0;      // 0..100+
    this._slipTimer = 0;
  }

  Traction.prototype.step = function (dir) {
    var p = this.position + dir;
    if (p < 0 || p > this.cfg.controllerSteps) return false;
    if (p > 0 && this.reverser === 'none') {
      this.bus.emit('traction:rejected', { message: 'Сначала выбери направление реверсивной рукояткой (A/D)' });
      return false;
    }
    if (p > 0 && !this.el.bvOn) {
      this.bus.emit('traction:rejected', { message: 'Отказ: БВ выключен, тяги нет' });
      return false;
    }
    this.position = p;
    return true;
  };

  Traction.prototype.setReverser = function (dir) {
    if (dir !== 'none' && this.position > 0) {
      this.bus.emit('traction:rejected', { message: 'Реверс переключается только на нулевой позиции' });
      return false;
    }
    this.reverser = dir;
    this.bus.emit('reverser:changed', { dir: dir });
    return true;
  };

  Traction.prototype.releaseAll = function () {
    this.position = 0;
  };

  Traction.prototype.update = function (dt, ctx) {
    var c = this.cfg;
    var speedKmh = ctx && ctx.speedKmh != null ? ctx.speedKmh : 0;
    var blocked = !this.el.bvOn || !this.el.pantoRaised || this.air.emergency ||
      (ctx && ctx.alsnCut) || this.damage.condition('motors') <= 0;

    var active = !blocked && this.position > 0 && this.reverser !== 'none';
    var bvEff = this.damage.condition('bv') / 100;
    var motorEff = this.damage.condition('motors') / 100;

    if (active) {
      var base = 80 + 440 * Math.pow(this.position / c.controllerSteps, 1.3);
      var speedFactor = Math.max(0.25, 1 - speedKmh / (c.contSpeedKmh * 1.6));
      this.motorCurrent = Math.min(c.tripCurrentA, base * speedFactor * bvEff * motorEff);

      var stepFactor = Math.pow(this.position / c.controllerSteps, 1.15);
      var powerCap = 3.6 * c.powerKw * 1000 / Math.max(speedKmh, 1);
      var f = Math.min(c.fStartN, powerCap) * stepFactor * motorEff;
      // ограничение сцепления
      var adhesion = c.adhesion * c.locoMassT * 1000 * 9.81;
      if (f > adhesion) {
        f = adhesion * (0.9 + 0.1 * Math.random());
        this._slipTimer += dt;
        if (this._slipTimer > 1.2) {
          this._slipTimer = 0;
          this.bus.emit('traction:slip', {});
        }
      } else this._slipTimer = 0;

      this.tractiveForceN = f;
    } else {
      this.motorCurrent = 0;
      this.tractiveForceN = 0;
    }

    // перегрев ТЭД
    var fansOn = this.aux.fansOn && this.damage.condition('fans') > 0;
    if (this.motorCurrent > 350 && !fansOn) {
      this.overheat += c.fireHeatGainPerSec * dt * (this.motorCurrent / 500);
    } else if (fansOn || this.motorCurrent < 50) {
      this.overheat = Math.max(0, this.overheat - c.fireHeatCool * dt);
    }
    if (this.overheat > 60) this.damage.wear('motors', 0.8 * dt);
    if (this.overheat >= c.fireThreshold) {
      this.bus.emit('traction:overheat', { overheat: this.overheat });
    }
  };

  Traction.prototype.snapshot = function (s) {
    s.position = this.position;
    s.reverser = this.reverser;
    s.motorCurrent = this.motorCurrent;
    s.tractiveForceN = this.tractiveForceN;
    s.overheat = this.overheat;
  };

  SIM.systems.Traction = Traction;
})(typeof window !== 'undefined' ? window : globalThis);
