/* Состояние смены: маршрут, вес, время, штрафы. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.core = SIM.core || {};

  var STATIONS = ['Красноярск', 'Зелёногорск', 'Канск', 'Нижнеудинск', 'Тайшет', 'Иланская', 'Уяр', 'Зима', 'Иркутск'];

  function GameState() {
    this.phase = 'menu';      // menu | driving | walk | failed
    this.route = { from: '', to: '', km: 0 };
    this.wagons = 0;
    this.trainMassT = 0;      // масса состава (вагоны с грузом)
    this.distanceKm = 0;
    this.clockSec = 6 * 3600; // начало смены 06:00
    this.penalties = 0;
    this.spadPassed = 0;
    this.autostops = 0;
    this.firesExtinguished = 0;
    this.repairs = 0;
  }

  GameState.prototype.generateMission = function (rng) {
    var i = Math.floor((rng || Math.random)() * (STATIONS.length - 2));
    this.route.from = STATIONS[i];
    this.route.to = STATIONS[i + 1 + Math.floor((rng || Math.random)() * 2)];
    this.route.km = 40 + Math.floor((rng || Math.random)() * 25);
    this.wagons = 14 + Math.floor((rng || Math.random)() * 12);
    this.trainMassT = this.wagons * 64;
  };

  GameState.prototype.briefText = function () {
    return '<b>Маршрут:</b> ' + this.route.from + ' → ' + this.route.to +
      ' (' + this.route.km + ' км)<br>' +
      '<b>Состав:</b> ' + this.wagons + ' грузовых вагонов, ' + this.trainMassT + ' т<br>' +
      '<b>Локомотив:</b> ВЛ-80, две секции, 184 т<br>' +
      '<b>Задача:</b> принять локомотив, запустить его по инструкции, довести состав до ' + this.route.to + '.';
  };

  GameState.prototype.summary = function () {
    return 'Пройдено ' + this.distanceKm.toFixed(1) + ' км, штрафов: ' + this.penalties +
      ', автостопов: ' + this.autostops + ', пожаров потушено: ' + this.firesExtinguished +
      ', ремонтов: ' + this.repairs;
  };

  GameState.STATIONS = STATIONS;
  SIM.core.GameState = GameState;
})(typeof window !== 'undefined' ? window : globalThis);
