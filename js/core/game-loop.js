/* Игровой цикл: фиксированный шаг физики (50 мс) + свободный кадр рендера. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.core = SIM.core || {};

  function GameLoop(simulate, render) {
    this.simulate = simulate;   // simulate(dtFixed)
    this.render = render;       // render(dtFrame)
    this.running = false;
    this._last = 0;
    this._acc = 0;
    this._raf = 0;
    this.stepMs = 50;
  }

  GameLoop.prototype.start = function () {
    if (this.running) return;
    this.running = true;
    this._last = performance.now();
    var self = this;
    var frame = function (now) {
      if (!self.running) return;
      self._raf = requestAnimationFrame(frame);
      var dt = Math.min(now - self._last, 250); // защита от большого пропуска
      self._last = now;
      self._acc += dt;
      var steps = 0;
      while (self._acc >= self.stepMs && steps < 10) {
        self.simulate(self.stepMs / 1000);
        self._acc -= self.stepMs;
        steps++;
      }
      self.render(dt / 1000);
    };
    this._raf = requestAnimationFrame(frame);
  };

  GameLoop.prototype.stop = function () {
    this.running = false;
    cancelAnimationFrame(this._raf);
  };

  SIM.core.GameLoop = GameLoop;
})(typeof window !== 'undefined' ? window : globalThis);
