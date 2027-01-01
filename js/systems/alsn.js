/* АЛСН: контроль бдительности. Сигнал каждые 30–40 с; если не нажать КБ
   за 6 с — автостоп (экстренное торможение + снятие тяги). */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.systems = SIM.systems || {};

  function ALSN(cfg, bus) {
    this.cfg = cfg;
    this.bus = bus;
    this.timer = 0;
    this.nextIn = this._randInterval();
    this.state = 'idle'; // idle | signal
    this.signalAge = 0;
    this.autostopActive = false;
  }

  ALSN.prototype._randInterval = function () {
    return this.cfg.vigilanceMin + Math.random() * (this.cfg.vigilanceMax - this.cfg.vigilanceMin);
  };

  ALSN.prototype.pressVigilance = function () {
    if (this.state === 'signal') {
      this.state = 'idle';
      this.signalAge = 0;
      this.timer = 0;
      this.nextIn = this._randInterval();
      this.bus.emit('alsn:confirmed', {});
      return;
    }
    // нажатие без сигнала тоже снимает таймер (как на реальной КБ)
    this.timer = 0;
    this.nextIn = this._randInterval();
    this.bus.emit('alsn:pressed', {});
  };

  ALSN.prototype.update = function (dt, ctx) {
    if (this.autostopActive) {
      if (ctx && ctx.brakeReleased) {
        this.autostopActive = false;
        this.bus.emit('alsn:released', {});
      }
      return;
    }
    this.timer += dt;
    if (this.state === 'idle' && this.timer >= this.nextIn) {
      this.state = 'signal';
      this.signalAge = 0;
      this.bus.emit('alsn:signal', { grace: this.cfg.vigilanceGrace });
    }
    if (this.state === 'signal') {
      this.signalAge += dt;
      if (this.signalAge >= this.cfg.vigilanceGrace) {
        this.state = 'idle';
        this.autostopActive = true;
        this.bus.emit('alsn:autostop', {});
      }
    }
  };

  ALSN.prototype.snapshot = function (s) {
    s.alsnState = this.state;
    s.alsnAutostop = this.autostopActive;
  };

  SIM.systems.ALSN = ALSN;
})(typeof window !== 'undefined' ? window : globalThis);
