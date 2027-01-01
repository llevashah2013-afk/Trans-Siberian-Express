/* HUD: приборы на canvas, лампы, чек-лист, журнал, экраны. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.ui = SIM.ui || {};

  function HUD(bus) {
    this.bus = bus;
    this.$ = function (id) { return document.getElementById(id); };
    this.gaugeCanvas = this.$('gauges');
    this.gaugeCtx = this.gaugeCanvas.getContext('2d');
    this.lampDefs = [
      { id: 'АБ', key: 'battery' },
      { id: 'ТК', key: 'pantoRaised' },
      { id: 'МК', key: 'compressorEnabled' },
      { id: 'ВЕНТ', key: 'fansOn' },
      { id: 'БВ', key: 'bvOn' },
    ];
    this._buildLamps();
    this.msgCount = 0;
  }

  HUD.prototype._buildLamps = function () {
    var box = this.$('lamps');
    this.lampEls = {};
    for (var i = 0; i < this.lampDefs.length; i++) {
      var d = this.lampDefs[i];
      var el = document.createElement('div');
      el.className = 'lamp';
      el.textContent = d.id;
      box.appendChild(el);
      this.lampEls[d.key] = el;
    }
  };

  HUD.prototype.show = function (on) {
    this.$('hud').classList.toggle('hidden', !on);
  };

  HUD.prototype.message = function (text, type) {
    var box = this.$('messages');
    var el = document.createElement('div');
    el.className = 'msg' + (type ? ' ' + type : '');
    el.textContent = text;
    box.insertBefore(el, box.firstChild);
    while (box.children.length > 6) box.removeChild(box.lastChild);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 7000);
  };

  HUD.prototype.hint = function (text) {
    this.$('hint').textContent = text || '';
  };

  HUD.prototype.showMenu = function (brief) {
    this.$('menu-brief').innerHTML = brief;
    this.$('screen-menu').classList.remove('hidden');
  };

  HUD.prototype.hideMenu = function () {
    this.$('screen-menu').classList.add('hidden');
  };

  HUD.prototype.showFail = function (title, reason) {
    this.$('fail-title').textContent = title;
    this.$('fail-reason').textContent = reason;
    this.$('screen-fail').classList.remove('hidden');
  };

  HUD.prototype.togglePause = function (on) {
    this.$('screen-pause').classList.toggle('hidden', !on);
  };

  HUD.prototype.toggleChecklist = function (visible) {
    this.$('checklist').classList.toggle('hidden', !visible);
  };

  HUD.prototype.setChecklist = function (steps) {
    var box = this.$('checklist-steps');
    if (box.children.length !== steps.length) {
      box.innerHTML = '';
      for (var i = 0; i < steps.length; i++) {
        var li = document.createElement('li');
        li.innerHTML = '<span class="step-key">[' + steps[i].key + ']</span> ' + steps[i].label;
        box.appendChild(li);
      }
    }
    var nextFound = false;
    for (i = 0; i < steps.length; i++) {
      var el = box.children[i];
      el.className = steps[i].done ? 'done' : (nextFound ? '' : 'next');
      if (!steps[i].done && !nextFound) nextFound = true;
    }
  };

  HUD.prototype.setFireFlash = function (intensity) {
    this.$('fire-flash').style.opacity = intensity;
  };

  HUD.prototype.update = function (s, state) {
    var $ = this.$;
    $('tb-mission').textContent = state.route.from + ' → ' + state.route.to + ' (' + state.distanceKm.toFixed(1) + ' / ' + state.route.km + ' км)';
    var h = Math.floor(state.clockSec / 3600), m = Math.floor((state.clockSec % 3600) / 60);
    $('tb-clock').textContent = (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
    $('tb-speed').textContent = s.speedKmh.toFixed(0) + ' км/ч';
    $('tb-position').textContent = 'Позиция: ' + s.position;

    for (var k in this.lampEls) {
      var el = this.lampEls[k];
      var on = !!s[k];
      el.className = 'lamp' + (on ? (k === 'battery' ? ' on-green' : ' on-green') : '');
    }

    var alsn = $('alsn-lamp');
    if (s.alsnAutostop) alsn.className = 'autostop', alsn.textContent = 'АВТОСТОП';
    else if (s.alsnState === 'signal') alsn.className = 'signal', alsn.textContent = 'АЛСН';
    else alsn.className = '', alsn.textContent = 'АЛСН';

    $('lp-controller').firstChild.style.width = (s.position / 33 * 100) + '%';
    $('lp-controller-val').textContent = s.position;
    var bvLabel = s.emergency ? 'ЭКСТР.' : (s.brakeValve < 0.45 ? 'ОТПУСК' : s.brakeValve > 0.55 ? 'ТОРМОЖЕНИЕ' : 'ПОЕЗДНОЕ');
    $('lp-brakevalve').firstChild.style.width = (s.brakeValve * 100) + '%';
    $('lp-brakevalve-val').textContent = bvLabel;
    $('lp-reverser').textContent = s.reverser === 'fwd' ? 'ВПЕРЁД' : s.reverser === 'back' ? 'НАЗАД' : 'НЕТ';

    this._drawGauges(s);
  };

  HUD.prototype._drawGauges = function (s) {
    var ctx = this.gaugeCtx;
    var W = this.gaugeCanvas.width, H = this.gaugeCanvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#12151a';
    ctx.fillRect(0, 0, W, H);

    var gauges = [
      { label: 'Скорость', min: 0, max: 120, val: s.speedKmh, unit: 'км/ч', color: '#e8b23a' },
      { label: 'ТМ', min: 0, max: 6, val: s.bp, unit: 'кгс/см²', color: '#7dc4e8' },
      { label: 'ГР', min: 0, max: 10, val: s.gr, unit: 'кгс/см²', color: '#7dc4e8' },
      { label: 'ТЦ', min: 0, max: 6, val: s.bc, unit: 'кгс/см²', color: '#e8a23a' },
      { label: 'Ток ТЭД', min: 0, max: 600, val: s.motorCurrent, unit: 'А', color: '#e07a5f' },
      { label: 'КС', min: 0, max: 30, val: s.catenaryKV, unit: 'кВ', color: '#a7e8c0' },
    ];
    var cx = 0, cy = 0, R = 58;
    for (var i = 0; i < gauges.length; i++) {
      cx = 95 + (i % 3) * 185;
      cy = i < 3 ? 75 : 165;
      this._dial(ctx, cx, cy, R, gauges[i]);
    }
  };

  HUD.prototype._dial = function (ctx, cx, cy, R, g) {
    ctx.save();
    ctx.strokeStyle = '#3a4148'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#e6e9ec'; ctx.font = '10px monospace'; ctx.textAlign = 'center';
    ctx.fillText(g.label, cx, cy - R - 6);
    var frac = Math.max(0, Math.min(1, (g.val - g.min) / (g.max - g.min)));
    var a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
    ctx.strokeStyle = g.color; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx, cy, R - 10, a0, a0 + frac * (a1 - a0)); ctx.stroke();
    ctx.fillStyle = '#aab2bb'; ctx.font = '11px monospace';
    ctx.fillText(g.val.toFixed(1), cx, cy + R - 22);
    ctx.fillStyle = '#7d858e'; ctx.font = '9px monospace';
    ctx.fillText(g.unit, cx, cy + R - 10);
    // стрелка
    var na = a0 + frac * (a1 - a0);
    ctx.strokeStyle = '#f2f2f2'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(na) * (R - 14), cy + Math.sin(na) * (R - 14));
    ctx.stroke();
    ctx.restore();
  };

  SIM.ui.HUD = HUD;
})(typeof window !== 'undefined' ? window : globalThis);
