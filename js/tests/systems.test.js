/* Юнит-тесты систем (node js/tests/systems.test.js) — без браузера и рендера. */
'use strict';

var path = require('path');
var files = [
  'js/core/event-bus.js',
  'js/data/vl80-config.js',
  'js/systems/damage.js',
  'js/systems/air.js',
  'js/systems/electrical.js',
  'js/systems/auxiliary.js',
  'js/systems/traction.js',
  'js/systems/alsn.js',
  'js/systems/fire.js',
  'js/systems/locomotive.js',
  'js/physics/train.js',
  'js/core/state.js',
];
files.forEach(function (f) { require(path.join(__dirname, '..', '..', f)); });

var SIM = globalThis.SIM;
var passed = 0, failed = 0;

function check(name, cond) {
  if (cond) { passed++; console.log('  OK  ' + name); }
  else { failed++; console.error('FAIL  ' + name); }
}

function newLoco() {
  var bus = new SIM.core.EventBus();
  var cfg = SIM.data.VL80;
  return { loco: new SIM.systems.Locomotive(cfg, bus), bus: bus, cfg: cfg };
}

/* Быстрый корректный запуск: с заряженной ТМ (как после чек-листа). */
function quickStart(L) {
  L.execute('battery_toggle');
  L.update(0.05, {});
  L.execute('signal_check');
  L.update(0.05, {});
  L.air.gr = 8;
  L.execute('panto_toggle');
  L.update(0.05, {});
  L.execute('compressor_toggle');
  L.update(0.05, {});
  L.execute('fans_toggle');
  L.update(0.05, {});
  L.execute('bv_toggle');
  L.update(0.05, {});
  L.execute('handbrake_toggle');
  L.update(0.05, {});
  // как будто ТМ уже зарядили краном до поездного
  L.setBrakeValve(0);
  L.air.bp = 5.0;
  L.air.bc = 0;
  L.update(0.05, {});
  L.traction.setReverser('fwd');
}

/* Обновление с регулярным нажатием КБ, чтобы АЛСН не сорвал автостоп. */
function drive(L, steps, dt) {
  for (var i = 0; i < steps; i++) {
    if (L.alsn.state === 'signal') L.alsn.pressVigilance();
    L.update(dt, {});
  }
}

/* Т1: порядок запуска */
(function () {
  var t = newLoco();
  var L = t.loco;
  check('T1 пантограф без АБ отклоняется', !L.execute('panto_toggle'));
  check('T1 АБ включается', L.execute('battery_toggle'));
  check('T1 проверка сигнализации', L.execute('signal_check'));
  L.update(0.05, {});
  check('T1 шаг «АБ» выполнен', L.stepDone.battery);
  L.air.gr = 8;
  check('T1 пантограф при воздухе поднимается', L.execute('panto_toggle'));
  L.update(0.05, {});
  check('T1 пантограф поднят', L.stepDone.panto);
  check('T1 МК включается', L.execute('compressor_toggle'));
  L.update(0.05, {});
  check('T1 вентиляторы включаются', L.execute('fans_toggle'));
  L.update(0.05, {});
  check('T1 БВ включается', L.execute('bv_toggle'));
  L.update(0.05, {});
  check('T1 шаг «БВ» выполнен', L.stepDone.bv);
  check('T1 БВ не включится без вентиляторов', (function () {
    var t2 = newLoco().loco;
    t2.execute('battery_toggle');
    t2.execute('signal_check');
    t2.air.gr = 8; t2.execute('panto_toggle');
    t2.update(0.05, {});
    return !t2.execute('bv_toggle');
  })());
  L.setBrakeValve(0);
  drive(L, 1300, 0.1);
  check('T1 ТМ заряжена до ~5,0', L.air.bp > 4.8 && L.air.bp < 5.2);
  check('T1 шаг «зарядка ТМ» выполнен', L.stepDone.bp_charge);
  check('T1 ручной тормоз снимается', L.execute('handbrake_toggle'));
  L.update(0.1, {});
  check('T1 шаг «отпуск» выполнен', L.stepDone.release);
  L.traction.setReverser('fwd');
  check('T1 реверс выбран', L.traction.reverser === 'fwd');
  L.traction.step(1);
  L.update(0.05, {});
  check('T1 запуск завершён', L.started);
  check('T1 тяговое усилие есть', L.traction.tractiveForceN > 1000);
})();

/* Т2: АЛСН автостоп */
(function () {
  var t = newLoco();
  var L = t.loco;
  quickStart(L);
  // ждём сигнал АЛСН без нажатий КБ
  for (var i = 0; i < 900 && L.alsn.state !== 'signal'; i++) L.update(0.05, {});
  check('T2 сигнал АЛСН приходит', L.alsn.state === 'signal');
  for (i = 0; i < 200 && !L.alsn.autostopActive; i++) L.update(0.05, {});
  check('T2 автостоп при пропуске', L.alsn.autostopActive);
  check('T2 экстренное торможение включено', L.air.emergency);
  check('T2 тяга снята', L.traction.position === 0);
  // КБ снимает блокировку, зарядка ТМ отпускает тормоза
  L.alsn.pressVigilance();
  L.setBrakeValve(0);
  drive(L, 3200, 0.05);
  check('T2 автостоп снимается после отпускания тормозов', !L.alsn.autostopActive);
})();

/* Т3: экстренное торможение */
(function () {
  var t = newLoco();
  var air = t.loco.air;
  air.emergencyBrake();
  for (var i = 0; i < 30; i++) air.update(0.5, { compressorOn: true });
  check('T3 ТМ в ноль при экстренном', air.bp === 0);
  check('T3 ТЦ при максимуме', air.bc >= t.cfg.bcMax - 0.01);
})();

/* Т4: износ и отказ */
(function () {
  var t = newLoco();
  var got = null;
  t.bus.on('damage:failed', function (e) { got = e.id; });
  t.loco.damage.wear('compressor', 100.5);
  check('T4 отказ узла при полном износе', got === 'compressor');
  t.loco.damage.repair('compressor', 60);
  check('T4 ремонт восстанавливает', t.loco.damage.condition('compressor') > 0);
})();

/* Т5: физика двигает поезд и останавливает его */
(function () {
  var t = newLoco();
  var L = t.loco;
  quickStart(L);
  L.traction.position = 10;
  var state = new SIM.core.GameState();
  state.trainMassT = 900;
  var phys = new SIM.physics.TrainPhysics(t.cfg, t.bus);
  for (var i = 0; i < 400; i++) {
    if (L.alsn.state === 'signal') L.alsn.pressVigilance();
    L.update(0.05, {});
    phys.update(0.05, L, state);
  }
  check('T5 поезд трогается и едет', phys.speed > 0.5);
  check('T5 позиция растёт с координатой', phys.pos > 10);
  L.traction.releaseAll();
  L.air.emergencyBrake();
  for (i = 0; i < 600; i++) {
    L.update(0.05, {});
    phys.update(0.05, L, state);
  }
  check('T5 экстренное торможение останавливает', Math.abs(phys.speed) < 0.05);
})();

/* Т6: пожар стартует при тяге без вентиляторов и гасится кнопкой */
(function () {
  var t = newLoco();
  var L = t.loco;
  quickStart(L);
  L.aux.fansOn = false; // без вентиляторов
  L.traction.position = 33; // полный ток
  var started = null;
  t.bus.on('fire:started', function (e) { started = e; });
  drive(L, 2400, 0.1);
  check('T6 пожар начинается при перегреве без вентиляторов', !!started);
  check('T6 пожар в двигательном отсеке', !!started && started.kind === 'motor');
  check('T6 тушение в верной секции работает', !!started && L.extinguish(started.section));
  check('T6 пожар погашен', L.fire.burning === null);
})();

console.log('\nИтог: ' + passed + ' OK, ' + failed + ' FAIL');
process.exit(failed ? 1 : 0);
