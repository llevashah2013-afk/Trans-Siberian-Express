/* Ввод: клавиатура + мышь с Pointer Lock. Решает только «что нажато»,
   кто реагирует — решает игра. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.core = SIM.core || {};

  function Input(canvas) {
    this.keys = {};          // код -> true пока нажата
    this._actions = [];      // одноразовые действия за кадр
    this.mouseDX = 0;        // накопленный поворот мыши за кадр
    this.mouseDY = 0;
    this.canvas = canvas;
    this.locked = false;
    this.enabled = false;    // ввод активен только в игре

    var self = this;
    window.addEventListener('keydown', function (e) {
      if (!self.enabled) return;
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].indexOf(e.code) >= 0) e.preventDefault();
      if (e.repeat) { self.keys[e.code] = true; return; }
      self.keys[e.code] = true;
      var act = self._mapKey(e.code);
      if (act) self._actions.push(act);
    });
    window.addEventListener('keyup', function (e) {
      self.keys[e.code] = false;
    });
    document.addEventListener('pointerlockchange', function () {
      self.locked = document.pointerLockElement === self.canvas;
    });
    document.addEventListener('mousemove', function (e) {
      if (self.locked) {
        self.mouseDX += e.movementX;
        self.mouseDY += e.movementY;
      }
    });
  }

  Input.prototype._mapKey = function (code) {
    switch (code) {
      case 'KeyW': return 'controller_up';
      case 'KeyS': return 'controller_down';
      case 'KeyA': return 'reverser_back';
      case 'KeyD': return 'reverser_forward';
      case 'Space': return 'vigilance';
      case 'KeyE': return 'interact';
      case 'Tab': return 'checklist_toggle';
      case 'KeyF': return 'walk_toggle';
      case 'KeyB': return 'battery_toggle';
      case 'KeyP': return 'panto_toggle';
      case 'KeyQ': return 'bv_toggle';
      case 'KeyV': return 'fans_toggle';
      case 'KeyM': return 'compressor_toggle';
      case 'KeyN': return 'signal_check';
      case 'KeyH': return 'handbrake_toggle';
      case 'Escape': return 'pause';
    }
    return null;
  };

  Input.prototype.isDown = function (code) { return !!this.keys[code]; };

  Input.prototype.consumeLook = function () {
    var r = { dx: this.mouseDX, dy: this.mouseDY };
    this.mouseDX = 0; this.mouseDY = 0;
    return r;
  };

  Input.prototype.consumeActions = function () {
    var a = this._actions;
    this._actions = [];
    return a;
  };

  Input.prototype.requestLock = function () {
    if (!this.locked) this.canvas.requestPointerLock();
  };

  Input.prototype.releaseLock = function () {
    if (this.locked) document.exitPointerLock();
  };

  SIM.core.Input = Input;
})(typeof window !== 'undefined' ? window : globalThis);
