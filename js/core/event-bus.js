/* Ядро: шина событий. Все модули общаются через неё, чтобы не зависеть друг от друга. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.core = SIM.core || {};

  function EventBus() {
    this._map = new Map();
  }

  EventBus.prototype.on = function (name, cb) {
    if (!this._map.has(name)) this._map.set(name, []);
    this._map.get(name).push(cb);
    return cb;
  };

  EventBus.prototype.off = function (name, cb) {
    var arr = this._map.get(name);
    if (arr) {
      var i = arr.indexOf(cb);
      if (i >= 0) arr.splice(i, 1);
    }
  };

  EventBus.prototype.emit = function (name, payload) {
    var arr = this._map.get(name);
    if (arr) {
      var copy = arr.slice();
      for (var i = 0; i < copy.length; i++) copy[i](payload);
    }
  };

  SIM.core.EventBus = EventBus;
})(typeof window !== 'undefined' ? window : globalThis);
