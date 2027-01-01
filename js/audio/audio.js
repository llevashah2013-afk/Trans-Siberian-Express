/* Звук: всё синтезируется Web Audio API, без аудиофайлов.
   Инициализация — после первого клика пользователя (политика браузеров). */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.audio = SIM.audio || {};

  function AudioSys(bus) {
    this.bus = bus;
    this.ctx = null;
    this.master = null;
    this.nodes = {};
    this._alsnBeepOn = false;
    this._alsnTimer = 0;

    var self = this;
    bus.on('alsn:signal', function () { self.setAlslnSignal(true); });
    bus.on('alsn:confirmed', function () { self.setAlslnSignal(false); });
    bus.on('brake:emergency', function () { self.hiss(1.2); });
    bus.on('brake:applied', function () { self.hiss(0.5); });
    bus.on('brake:released', function () { self.hiss(0.7); });
    bus.on('command:ok', function () { self.click(); });
    bus.on('alsn:autostop', function () { self.alarm(); });
    bus.on('fire:started', function () { self.alarm(); });
    bus.on('bv:tripped', function () { self.alarm(); });
  }

  AudioSys.prototype.ensure = function () {
    if (this.ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    var ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // шумовой буфер (для вентиляторов, гула, свиста)
    var len = ctx.sampleRate * 2;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;

    // компрессор: низкий гул
    this.nodes.comp = ctx.createGain(); this.nodes.comp.gain.value = 0;
    var compOsc = ctx.createOscillator();
    compOsc.type = 'sawtooth'; compOsc.frequency.value = 55;
    var compFilt = ctx.createBiquadFilter(); compFilt.type = 'lowpass'; compFilt.frequency.value = 180;
    compOsc.connect(compFilt); compFilt.connect(this.nodes.comp); this.nodes.comp.connect(this.master);
    compOsc.start();

    // вентиляторы: шум
    this.nodes.fans = ctx.createGain(); this.nodes.fans.gain.value = 0;
    var fanSrc = ctx.createBufferSource(); fanSrc.buffer = buf; fanSrc.loop = true;
    var fanFilt = ctx.createBiquadFilter(); fanFilt.type = 'bandpass'; fanFilt.frequency.value = 300; fanFilt.Q.value = 0.6;
    fanSrc.connect(fanFilt); fanFilt.connect(this.nodes.fans); this.nodes.fans.connect(this.master);
    fanSrc.start();

    // тяга: тон по току ТЭД
    this.nodes.trac = ctx.createGain(); this.nodes.trac.gain.value = 0;
    var tracOsc = ctx.createOscillator(); tracOsc.type = 'triangle'; tracOsc.frequency.value = 60;
    tracOsc.connect(this.nodes.trac); this.nodes.trac.connect(this.master);
    tracOsc.start();
    this._tracOsc = tracOsc;

    // стук колёс: шум
    this.nodes.rumble = ctx.createGain(); this.nodes.rumble.gain.value = 0;
    var rumSrc = ctx.createBufferSource(); rumSrc.buffer = buf; rumSrc.loop = true;
    var rumFilt = ctx.createBiquadFilter(); rumFilt.type = 'lowpass'; rumFilt.frequency.value = 90;
    rumSrc.connect(rumFilt); rumFilt.connect(this.nodes.rumble); this.nodes.rumble.connect(this.master);
    rumSrc.start();

    // АЛСН: писк 730 Гц
    this.nodes.alsn = ctx.createGain(); this.nodes.alsn.gain.value = 0;
    var alsOsc = ctx.createOscillator(); alsOsc.type = 'square'; alsOsc.frequency.value = 730;
    alsOsc.connect(this.nodes.alsn); this.nodes.alsn.connect(this.master);
    alsOsc.start();
  };

  AudioSys.prototype.setAlslnSignal = function (on) {
    this._alsnBeepOn = on;
    this._alsnTimer = 0;
  };

  AudioSys.prototype.alarm = function () {
    if (!this.ctx) return;
    var ctx = this.ctx;
    var osc = ctx.createOscillator(); osc.type = 'square'; osc.frequency.value = 380;
    var g = ctx.createGain(); g.gain.value = 0;
    osc.connect(g); g.connect(this.master);
    var t = ctx.currentTime;
    g.gain.setValueAtTime(0.25, t);
    g.gain.setValueAtTime(0, t + 0.5);
    osc.start(t); osc.stop(t + 0.6);
  };

  AudioSys.prototype.hiss = function (dur) {
    if (!this.ctx) return;
    var ctx = this.ctx;
    var src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    var filt = ctx.createBiquadFilter(); filt.type = 'highpass'; filt.frequency.value = 1800;
    var g = ctx.createGain();
    var t = ctx.currentTime;
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt); filt.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur);
  };

  AudioSys.prototype.click = function () {
    if (!this.ctx) return;
    var ctx = this.ctx;
    var osc = ctx.createOscillator(); osc.type = 'square'; osc.frequency.value = 1400;
    var g = ctx.createGain();
    var t = ctx.currentTime;
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + 0.07);
  };

  AudioSys.prototype.update = function (dt, s) {
    if (!this.ctx) return;
    var t = this.ctx.currentTime;
    var g = this.nodes;
    g.comp.gain.setTargetAtTime(s.compressorOn ? 0.06 : 0, t, 0.3);
    g.fans.gain.setTargetAtTime(s.fansOn ? 0.05 : 0, t, 0.4);
    g.trac.gain.setTargetAtTime(s.motorCurrent > 10 ? 0.04 : 0, t, 0.2);
    this._tracOsc.frequency.setTargetAtTime(50 + s.motorCurrent * 0.35, t, 0.2);
    g.rumble.gain.setTargetAtTime(Math.min(0.12, s.speedKmh / 100 * 0.12), t, 0.4);

    // писк АЛСН: импульсы по 0,8 с с паузой 0,8 с
    if (this._alsnBeepOn) {
      this._alsnTimer += dt;
      var phase = this._alsnTimer % 1.6;
      g.alsn.gain.setTargetAtTime(phase < 0.8 ? 0.15 : 0, t, 0.02);
    } else {
      g.alsn.gain.setTargetAtTime(0, t, 0.05);
    }
  };

  SIM.audio.AudioSys = AudioSys;
})(typeof window !== 'undefined' ? window : globalThis);
