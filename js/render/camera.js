/* Камера: режимы «кабина», «ходьба» и внешний обзор. Pointer Lock для мыши. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.render = SIM.render || {};

  function CameraRig(camera, input) {
    this.camera = camera;
    this.input = input;
    this.mode = 'ext'; // ext | cab | walk
    this.yaw = Math.PI;   // смотрим вдоль +Z (вперёд по ходу)
    this.pitch = 0;
    this.walk = { x: -4.3, y: 1.65, z: 20 };
    this.swing = 0;
  }

  CameraRig.prototype.setMode = function (mode) {
    this.mode = mode;
  };

  /* ctx: { posM, speedKmh, walkMove } — движение в ходьбе делегируется игре. */
  CameraRig.prototype.update = function (dt, ctx) {
    var look = this.input.consumeLook();
    var sens = 0.0022;
    this.yaw -= look.dx * sens;
    this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch - look.dy * sens));

    var eye = new THREE.Vector3();

    if (this.mode === 'cab' && ctx) {
      eye.set(-0.55, 1.9, ctx.posM - 3.4);
      // покачивание на скорости
      var v = ctx.speedKmh / 100;
      this.swing += ((ctx.speedKmh > 1 ? Math.sin(ctx.posM * 0.35) * 0.012 * v : 0) - this.swing) * Math.min(1, dt * 3);
      eye.x += this.swing;
    } else if (this.mode === 'walk' && ctx) {
      this._walkMove(dt, ctx);
      eye.set(this.walk.x, this.walk.y, this.walk.z);
    } else {
      // внешний обзорный вид
      eye.set(12, 9, (ctx ? ctx.posM : 0) - 18);
      this.yaw = Math.PI * 0.92;
      this.pitch = -0.18;
    }

    this.camera.position.copy(eye);
    this.camera.rotation.set(0, 0, 0);
    this.camera.rotateY(this.yaw);
    this.camera.rotateX(this.pitch);
  };

  CameraRig.prototype._walkMove = function (dt, ctx) {
    var k = this.input.keys;
    var speed = (k.ShiftLeft || k.ShiftRight) ? 5.5 : 2.6;
    var fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    var dx = 0, dz = 0;
    if (k.KeyW) { dz += fz * speed * dt; dx += fx * speed * dt; }
    if (k.KeyS) { dz -= fz * speed * dt; dx -= fx * speed * dt; }
    if (k.KeyA) { dx += fz * speed * dt; dz -= fx * speed * dt; }
    if (k.KeyD) { dx -= fz * speed * dt; dz += fx * speed * dt; }
    if (ctx && ctx.walkMove) ctx.walkMove(dx, dz);
  };

  SIM.render.CameraRig = CameraRig;
})(typeof window !== 'undefined' ? window : globalThis);
