/* Физика поезда: прямолинейное движение, сопротивление, тормоза, юз.
   Чистая логика — не знает про рендер. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.physics = SIM.physics || {};

  function TrainPhysics(cfg, bus) {
    this.cfg = cfg;
    this.bus = bus;
    this.speed = 0;      // м/с
    this.pos = 0;        // м вдоль пути
    this.slipTime = 0;
    this.jerkCooldown = 0;
  }

  /* loco — собранный Locomotive, state — GameState (масса состава). */
  TrainPhysics.prototype.update = function (dt, loco, state) {
    var c = this.cfg;
    var tr = loco.traction, air = loco.air;
    var massKg = (c.locoMassT + state.trainMassT) * 1000;
    var massT = c.locoMassT + state.trainMassT;

    var v = this.speed;
    var dir = v > 0.05 ? 1 : (v < -0.05 ? -1 : 0);

    // Тяга с учётом направления
    var F = 0;
    if (tr.reverser === 'fwd') F = tr.tractiveForceN;
    else if (tr.reverser === 'back') F = -tr.tractiveForceN;

    // Сопротивление движению (Н/т * т)
    var av = Math.abs(v) * 3.6;
    var r = c.resist.a + c.resist.b * av + c.resist.c * av * av;
    var R = r * massT * (dir !== 0 ? dir : (F > 0 ? 1 : 0));

    // Тормоза
    var Fb = air.brakeForceN(state.trainMassT) * (dir !== 0 ? dir : 0);
    if (air.handbrake) {
      Fb += 120000 * (dir !== 0 ? dir : (F > 0 ? 1 : -1));
    }

    var net = F - R - Fb;
    var acc = net / massKg;

    var vNew = v + acc * dt;

    // Не едем назад против тяги/тормозов
    if (Math.abs(v) < 0.08 && Math.abs(net) < 8000) vNew = 0;
    if (v > 0 && vNew < 0 && F >= 0) vNew = 0;
    if (v < 0 && vNew > 0 && F <= 0) vNew = 0;

    this.speed = vNew;
    this.pos += vNew * dt;

    // Юз при жёстком торможении на скорости
    if (air.bc > 4.5 && Math.abs(vNew) > 15) {
      if (Math.random() < 0.02 * dt) {
        this.bus.emit('brake:skid', {});
      }
    }

    // Рывок при экстренном торможении
    this.jerkCooldown = Math.max(0, this.jerkCooldown - dt);
    if (air.emergency && Math.abs(vNew) > 8 && this.jerkCooldown <= 0) {
      this.jerkCooldown = 4;
      this.bus.emit('train:jerk', { speedKmh: Math.abs(vNew) * 3.6 });
    }
  };

  TrainPhysics.prototype.snapshot = function (s, state) {
    s.speedKmh = Math.abs(this.speed) * 3.6;
    s.posM = this.pos;
    s.distanceKm = state.distanceKm;
    s.massT = this.cfg.locoMassT + state.trainMassT;
  };

  SIM.physics.TrainPhysics = TrainPhysics;
})(typeof window !== 'undefined' ? window : globalThis);
