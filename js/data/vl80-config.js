/* Конфигурация ВЛ-80. Все ключевые числа — в одном месте.
   Значения предварительно сверены по общей практике; при добавлении книги
   «Запуск и эксплуатация электровоза ВЛ-80» сверить и поправить. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.data = SIM.data || {};

  SIM.data.VL80 = {
    // Локомотив
    sections: 2,
    motors: 8,
    locoMassT: 184,
    powerKw: 3200,          // суммарная мощность ТЭД
    maxSpeedKmh: 100,
    hourCurrentA: 480,      // часовой ток ТЭД
    maxCurrentA: 520,       // максимальный кратковременный
    tripCurrentA: 560,      // срабатывание защиты (БВ отлючается)
    controllerSteps: 33,    // ходовые позиции

    // Пневматика (кгс/см²)
    bpService: 5.0,         // ТМ в поездном положении
    grMin: 7.5,             // регулятор компрессора: включение накачки
    grMax: 9.0,             // выключение накачки
    grPantoMin: 3.5,        // минимум ГР для подъёма токоприёмника
    bcFullService: 4.2,     // ТЦ при полном служебном торможении
    bcMax: 5.5,             // ТЦ при экстренном
    grCompressRate: 0.06,   // накачка ГР, кгс/см² в секунду
    grLeak: 0.0008,         // утечка ГР
    bpLeak: 0.0012,         // утечка ТМ
    bpChargeRate: 0.05,     // зарядка ТМ от ГР (позиция 1 крана)
    bpBrakeDropRate: 0.10,  // разрядка ТМ при торможении
    bpReleaseRate: 0.08,
    bpEmergencyRate: 0.9,
    bcApplyRate: 0.8,
    bcReleaseRate: 0.6,

    // Тяга
    fStartN: 450000,        // пусковое тяговое усилие (ограничено сцеплением)
    fContN: 177000,         // тяга при длительной мощности на 65 км/ч
    contSpeedKmh: 65,
    adhesion: 0.24,         // коэффициент сцепления (без песка)

    // Сопротивление движению, Н/т: r = a + b*v + c*v^2
    resist: { a: 2.9, b: 0.10, c: 0.002 },

    // АЛСН
    vigilanceMin: 30,
    vigilanceMax: 40,
    vigilanceGrace: 6,      // секунд на нажатие после сигнала

    // Вагоны
    wagonMassT: 64,

    // Геометрия (метры)
    locoLen: 33,            // две секции
    carLen: 14.3,
    carGap: 1.2,

    // Пожар
    fireHeatGainPerSec: 6,  // нагрев при тяге без вентиляторов (усл. ед.)
    fireHeatCool: 3,        // остывание при включённых вентиляторах
    fireThreshold: 100,     // порог возгорания
    fireFailSec: 150,       // сек горения до провала смены
    fireExtinguishHold: 2.5,// сек удержания E у панели

    // Маршрут
    signalEveryM: 2000,     // светофоры вдоль пути
    stationEveryM: 8000,    // станции вдоль пути
    platformLen: 200,
  };
})(typeof window !== 'undefined' ? window : globalThis);
