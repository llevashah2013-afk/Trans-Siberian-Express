/* Пневматика: ГР (главный резервуар), ТМ (тормозная магистраль), ТЦ (тормозные цилиндры).
   Кран машиниста: 0 — отпуск/зарядка, 0.5 — поездное, 1.0 — полное служебное.
   Экстренное торможение — отдельная команда.
   Вспомогательный компрессор (от АБ) медленно накачивает ГР для подъёма пантографа. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.systems = SIM.systems || {};

  function Air(cfg, bus, damage) {
    this.cfg = cfg;
    this.bus = bus;
    this.damage = damage;
    this.gr = 0;
    this.bp = 0;
    this.bc = 0;
    this.brakeValve = 0.5;
    this.emergency = false;
    this.handbrake = true;
  }

  Air.prototype.setBrakeValve = function (v) {
    if (this.damage.condition('brakeValve') <= 0) return;
    this.brakeValve = Math.max(0, Math.min(1, v));
  };

  Air.prototype.emergencyBrake = function () {
    if (this.emergency) return;
    this.emergency = true;
    this.bus.emit('brake:emergency', {});
  };

  Air.prototype.releaseEmergency = function () {
    this.emergency = false;
  };

  Air.prototype.toggleHandbrake = function () {
    this.handbrake = !this.handbrake;
    this.bus.emit('brake:handbrake', { on: this.handbrake });
  };

  Air.prototype.update = function (dt, ctx) {
    var c = this.cfg;
    var compressorOn = ctx && ctx.compressorOn;
    var valveEff = this.damage.condition('brakeValve') / 100;

    // --- ГР ---
    if (compressorOn && this.gr < c.grMax) {
      this.gr = Math.min(c.grMax, this.gr + c.grCompressRate * dt);
    } else if (ctx && ctx.auxCompressor && this.gr < c.grPantoMin + 0.3) {
      // вспомогательный компрессор от АБ: только для подъёма пантографа
      this.gr = Math.min(c.grPantoMin + 0.3, this.gr + 0.02 * dt);
    } else {
      this.gr = Math.max(0, this.gr - c.grLeak * dt);
    }

    // --- ТМ ---
    if (this.emergency) {
      this.bp = Math.max(0, this.bp - c.bpEmergencyRate * dt);
    } else if (this.brakeValve < 0.45) {
      // зарядка/отпуск: только если в ГР есть запас
      if (this.gr > this.bp + 0.5 && this.bp < c.bpService + 0.1) {
        this.bp = Math.min(c.bpService + 0.1, this.bp + c.bpChargeRate * valveEff * dt);
      }
    } else if (this.brakeValve > 0.55) {
      this.bp = Math.max(0, this.bp - (this.brakeValve - 0.5) * 2 * c.bpBrakeDropRate * valveEff * dt);
    } else {
      this.bp = Math.max(0, this.bp - c.bpLeak * dt);
    }

    // --- ТЦ ---
    var wasBc = this.bc;
    if (this.emergency) {
      this.bc = Math.min(c.bcMax, this.bc + c.bcApplyRate * dt);
    } else if (this.bp < c.bpService - 0.25) {
      var target = (c.bpService - this.bp) / c.bpService * c.bcFullService;
      if (this.bc < target) this.bc = Math.min(target, this.bc + c.bcApplyRate * dt);
    } else if (this.brakeValve < 0.45) {
      this.bc = Math.max(0, this.bc - c.bcReleaseRate * dt);
    }
    // при поездном положении ТЦ держит давление (упрощение, сверить по книге)

    // события торможения
    if (wasBc < 0.2 && this.bc >= 0.2) this.bus.emit('brake:applied', {});
    if (wasBc >= 0.2 && this.bc < 0.2) this.bus.emit('brake:released', {});
  };

  /* Тормозная сила состава, Н. */
  Air.prototype.brakeForceN = function (trainMassT) {
    return this.bc * 175000 * (trainMassT / 1000);
  };

  Air.prototype.snapshot = function (s) {
    s.gr = this.gr; s.bp = this.bp; s.bc = this.bc;
    s.brakeValve = this.brakeValve;
    s.emergency = this.emergency;
    s.handbrake = this.handbrake;
  };

  SIM.systems.Air = Air;
})(typeof window !== 'undefined' ? window : globalThis);
