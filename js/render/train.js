/* Модель поезда: секции ВЛ-80 с окраской, тележками, пантографами и вагоны.
   Материалы с процедурными текстурами, детали на корпусах. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.render = SIM.render || {};
  var T = function () { return SIM.render.Textures; };

  function Train() {
    var c = SIM.data.VL80, tg = T();
    this.locoGroup = new THREE.Group();

    var side = new THREE.MeshLambertMaterial({ map: tg.locoSide() });
    var face = new THREE.MeshLambertMaterial({ map: tg.locoFace() });
    var roof = new THREE.MeshLambertMaterial({ color: 0x37573f });
    var dark = new THREE.MeshLambertMaterial({ map: tg.metal() });
    var glassM = new THREE.MeshLambertMaterial({ map: tg.glass() });

    this.sections = [];
    for (var s = 0; s < 2; s++) {
      var sec = new THREE.Group();
      var len = c.locoLen / 2 - 0.4;

      // кузов: текстура на боках, решётка и фары на лбу
      var body = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 3.4, len),
        [side, side, roof, dark, face, face]
      );
      body.position.y = 2.5;
      body.castShadow = true;
      sec.add(body);

      // лобовые стёкла (наклонные панели)
      for (var k = -1; k <= 1; k += 2) {
        var ws = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 0.12), glassM);
        ws.position.set(0, 3.05, (len / 2 + 0.06) * -k);
        ws.rotation.x = 0.12 * -k;
        sec.add(ws);
      }

      // бортовые окна — ряд мелких стёкол
      for (var w = 0; w < 5; w++) {
        var win = new THREE.Mesh(new THREE.BoxGeometry(3.24, 0.5, 0.9), glassM);
        win.position.set(0, 3.1, -5.5 + w * 2.4);
        sec.add(win);
      }

      // оборудование на крыше
      var box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 3.2), dark);
      box.position.set(0, 4.35, 3);
      sec.add(box);

      // буферы и сцепка
      for (k = -1; k <= 1; k += 2) {
        var buf = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 8), dark);
        buf.rotation.x = Math.PI / 2;
        buf.position.set(1.0 * k, 1.1, (len / 2 + 0.2) * -k);
        sec.add(buf);
      }
      var coupler = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 1.4), dark);
      coupler.position.set(0, 1.0, (len / 2 + 0.5) * -k);
      if (s === 0) { coupler.position.z = len / 2 + 0.5; coupler.visible = false; }
      sec.add(coupler);

      // тележки
      for (w = 0; w < 2; w++) {
        var bogie = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 4.6), dark);
        bogie.position.set(0, 0.55, (w ? -1 : 1) * (len / 2 - 3.4));
        sec.add(bogie);
      }

      this.locoGroup.add(sec);
      this.sections.push(sec);
    }
    this.sections[0].position.z = -c.locoLen / 4;
    this.sections[1].position.z = -c.locoLen * 3 / 4;

    // пантографы
    this.pantos = [];
    for (s = 0; s < 2; s++) {
      var pg = new THREE.Group();
      var bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.3), dark);
      pg.add(bar);
      var arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 0.06), dark);
      arm1.position.set(-0.6, 1.1, 0); arm1.rotation.z = 0.5;
      var arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 0.06), dark);
      arm2.position.set(0.6, 1.1, 0); arm2.rotation.z = -0.5;
      pg.add(arm1, arm2);
      pg.position.set(0, 4.2, s === 0 ? -6 : -c.locoLen + 6);
      pg.scale.y = 0.02;
      this.locoGroup.add(pg);
      this.pantos.push(pg);
    }

    // колёсные пары
    this.wheels = [];
    var wheelGeo = new THREE.CylinderGeometry(0.6, 0.6, 1.3, 14);
    wheelGeo.rotateX(Math.PI / 2);
    for (s = 0; s < 2; s++) {
      for (w = 0; w < 4; w++) {
        var wheel = new THREE.Mesh(wheelGeo, dark);
        wheel.position.set(0, 0.6, -2.5 - w * 3.4 - s * (c.locoLen / 2));
        this.locoGroup.add(wheel);
        this.wheels.push(wheel);
      }
    }

    // вагоны
    this.wagonGroup = new THREE.Group();
    this.wagons = [];
  }

  Train.prototype.makeWagon = function (index, len) {
    var tg = T();
    var mat = new THREE.MeshLambertMaterial({
      map: index % 2 ? tg.wagon('#7a5c40', true) : tg.wagon('#6b6f74', false),
    });
    var dark = new THREE.MeshLambertMaterial({ map: tg.metal() });
    var g = new THREE.Group();
    var body = new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.2, len - 0.6), mat);
    body.position.y = 2.4;
    body.castShadow = true;
    g.add(body);
    var roof = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.25, len - 0.8), dark);
    roof.position.y = 4.12;
    g.add(roof);
    var under = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, len - 2.4), dark);
    under.position.y = 0.65;
    g.add(under);
    for (var k = -1; k <= 1; k += 2) {
      var wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.1, 10), dark);
      wheel.geometry.rotateX(Math.PI / 2);
      wheel.position.set(0, 0.5, k * (len / 2 - 2.4));
      g.add(wheel);
    }
    return g;
  };

  SIM.render.Train = Train;
})(typeof window !== 'undefined' ? window : globalThis);
