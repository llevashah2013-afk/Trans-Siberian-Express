/* 3D-мир: земля, путь, опоры КС, платформа, рельеф, локомотив, состав.
   Рендер читает только снимки состояния — логику не содержит. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.render = SIM.render || {};

  function SimScene(canvas, bus) {
    this.bus = bus;
    this.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xa8c8e8);
    this.scene.fog = new THREE.Fog(0xa8c8e8, 250, 2800);

    this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 6000);
    this._resize();
    window.addEventListener('resize', this._resize.bind(this));

    this._lights();
    this._ground();
    this._track();
    this._poles();
    this._platform();
    this._landscape();
    this._train();
    this._signals();
    this._fireViz();
  }

  SimScene.prototype._resize = function () {
    var w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  SimScene.prototype._lights = function () {
    this.scene.add(new THREE.HemisphereLight(0xcfe4f5, 0x4a4a3a, 0.9));
    var sun = new THREE.DirectionalLight(0xfff2d8, 1.1);
    sun.position.set(-200, 300, 150);
    this.scene.add(sun);
  };

  SimScene.prototype._ground = function () {
    var g = new THREE.Mesh(
      new THREE.PlaneGeometry(6000, 80000),
      new THREE.MeshLambertMaterial({ color: 0x52653c })
    );
    g.rotation.x = -Math.PI / 2;
    g.position.z = 20000;
    this.scene.add(g);
  };

  SimScene.prototype._track = function () {
    var mat = new THREE.MeshLambertMaterial({ color: 0x6a6a6a });
    var railGeo = new THREE.BoxGeometry(0.14, 0.18, 80000);
    for (var i = -1; i <= 1; i += 2) {
      var rail = new THREE.Mesh(railGeo, mat);
      rail.position.set(0.72 * i, 0.09, 20000);
      this.scene.add(rail);
    }
    var ballast = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.3, 80000),
      new THREE.MeshLambertMaterial({ color: 0x6b5f52 })
    );
    ballast.position.set(0, -0.15, 20000);
    this.scene.add(ballast);

    // шпалы: 500 шт с повтором каждые 0,6 м, группа сдвигается по модулю
    var n = 500;
    this.sleeperGroup = new THREE.Group();
    var sgeo = new THREE.BoxGeometry(2.6, 0.16, 0.24);
    var smat = new THREE.MeshLambertMaterial({ color: 0x4d3b28 });
    this._sleepers = new THREE.InstancedMesh(sgeo, smat, n);
    var m = new THREE.Matrix4();
    for (i = 0; i < n; i++) {
      m.setPosition(0, 0.02, i * 0.6);
      this._sleepers.setMatrixAt(i, m);
    }
    this.sleeperGroup.add(this._sleepers);
    this.scene.add(this.sleeperGroup);
  };

  SimScene.prototype._poles = function () {
    this.poleGroup = new THREE.Group();
    var n = 12;
    for (var i = 0; i < n; i++) {
      var pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.16, 7.5, 6),
        new THREE.MeshLambertMaterial({ color: 0x777777 })
      );
      pole.position.set(-4.2, 3.75, i * 50);
      var arm = new THREE.Mesh(new THREE.BoxGeometry(5, 0.12, 0.12), pole.material);
      arm.position.set(-2, 7.2, i * 50);
      this.poleGroup.add(pole, arm);
    }
    this.scene.add(this.poleGroup);
  };

  SimScene.prototype._platform = function () {
    var plat = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.1, 220),
      new THREE.MeshLambertMaterial({ color: 0x9a9a92 })
    );
    plat.position.set(-4.3, 0.55, 60);
    this.scene.add(plat);
    var depot = new THREE.Mesh(
      new THREE.BoxGeometry(14, 8, 26),
      new THREE.MeshLambertMaterial({ color: 0x8a5a44 })
    );
    depot.position.set(-14, 4, 80);
    this.scene.add(depot);
    var roof = new THREE.Mesh(
      new THREE.BoxGeometry(15, 0.6, 27),
      new THREE.MeshLambertMaterial({ color: 0x555555 })
    );
    roof.position.set(-14, 8.3, 80);
    this.scene.add(roof);
  };

  SimScene.prototype._landscape = function () {
    var rng = mulberry(7);
    // холмы
    var hillMat = new THREE.MeshLambertMaterial({ color: 0x4e6b4a });
    for (var i = 0; i < 30; i++) {
      var r = 60 + rng() * 160;
      var h = 25 + rng() * 70;
      var hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), hillMat);
      hill.position.set((rng() < 0.5 ? -1 : 1) * (420 + rng() * 500), h / 2 - 4, rng() * 40000);
      this.scene.add(hill);
    }
    // деревья
    var trunkMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
    var crownMat = new THREE.MeshLambertMaterial({ color: 0x39572f });
    var trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.25, 3, 5), trunkMat, 160);
    var crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 5, 6), crownMat, 160);
    var m = new THREE.Matrix4();
    for (i = 0; i < 160; i++) {
      var x = (rng() < 0.5 ? -1 : 1) * (12 + rng() * 250);
      var z = rng() * 20000;
      m.setPosition(x, 1.5, z);
      trunks.setMatrixAt(i, m);
      m.setPosition(x, 5, z);
      crowns.setMatrixAt(i, m);
    }
    this.scene.add(trunks, crowns);
  };

  SimScene.prototype._train = function () {
    var c = SIM.data.VL80;
    this.locoGroup = new THREE.Group();
    var bodyMat = new THREE.MeshLambertMaterial({ color: 0x2f6b3f });
    var darkMat = new THREE.MeshLambertMaterial({ color: 0x1c1c20 });

    // две секции
    for (var s = 0; s < 2; s++) {
      var sec = new THREE.Group();
      var body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.4, c.locoLen / 2 - 0.4), bodyMat);
      body.position.y = 2.5;
      sec.add(body);
      // окна кабины
      var win = new THREE.Mesh(new THREE.BoxGeometry(3.25, 1.1, 1.6), darkMat);
      win.position.set(0, 3.2, s === 0 ? -7.4 : 7.4);
      sec.add(win);
      this.locoGroup.add(sec);
    }
    this.sections = this.locoGroup.children;
    this.sections[0].position.z = -c.locoLen / 4;
    this.sections[1].position.z = -c.locoLen * 3 / 4;

    // пантографы
    this.pantos = [];
    for (s = 0; s < 2; s++) {
      var pg = new THREE.Group();
      var bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.3), darkMat);
      pg.add(bar);
      var arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 0.06), darkMat);
      arm1.position.set(-0.6, 1.1, 0); arm1.rotation.z = 0.5;
      var arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 0.06), darkMat);
      arm2.position.set(0.6, 1.1, 0); arm2.rotation.z = -0.5;
      pg.add(arm1, arm2);
      pg.position.set(0, 4.2, s === 0 ? -6 : -c.locoLen + 6);
      pg.scale.y = 0.02;
      this.locoGroup.add(pg);
      this.pantos.push(pg);
    }

    // колёса
    this.wheels = [];
    var wheelGeo = new THREE.CylinderGeometry(0.6, 0.6, 1.3, 12);
    wheelGeo.rotateX(Math.PI / 2);
    for (s = 0; s < 2; s++) {
      for (var w = 0; w < 4; w++) {
        var wheel = new THREE.Mesh(wheelGeo, darkMat);
        wheel.position.set(0, 0.6, -2.5 - w * 3.4 - s * (c.locoLen / 2));
        this.locoGroup.add(wheel);
        this.wheels.push(wheel);
      }
    }
    this.scene.add(this.locoGroup);

    // вагоны
    this.wagonGroup = new THREE.Group();
    var wagonMat = new THREE.MeshLambertMaterial({ color: 0x6b6f74 });
    var wagonMat2 = new THREE.MeshLambertMaterial({ color: 0x7a5c40 });
    this.wagons = [];
    this.scene.add(this.wagonGroup);
  }

  SimScene.prototype.setWagons = function (n) {
    var c = SIM.data.VL80;
    while (this.wagons.length > n) {
      var w = this.wagons.pop();
      this.wagonGroup.remove(w.mesh);
    }
    var rng = mulberry(3);
    while (this.wagons.length < n) {
      var i = this.wagons.length;
      var mesh = new THREE.Mesh(
        new THREE.BoxGeometry(3.1, 3.2, c.carLen - 0.6),
        i % 2 ? wagonMat : wagonMat2
      );
      mesh.position.y = 2.4;
      this.wagonGroup.add(mesh);
      this.wagons.push({ mesh: mesh });
    }
  };

  SimScene.prototype._signals = function () {
    this.signalMeshes = [];
    for (var i = 0; i < 4; i++) {
      var g = new THREE.Group();
      var pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.12, 5.5, 6),
        new THREE.MeshLambertMaterial({ color: 0x606060 })
      );
      pole.position.set(-3.4, 2.75, 0);
      g.add(pole);
      var head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 0.4),
        new THREE.MeshLambertMaterial({ color: 0x222222 }));
      head.position.set(-3.4, 5.2, 0);
      g.add(head);
      var lamps = [];
      var colors = [0xff2222, 0xffcc22, 0x33ff44];
      for (var j = 0; j < 3; j++) {
        var lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8),
          new THREE.MeshBasicMaterial({ color: colors[j] }));
        lamp.position.set(-3.15, 4.6 + j * 0.6, 0);
        lamp.visible = false;
        g.add(lamp);
        lamps.push(lamp);
      }
      this.scene.add(g);
      this.signalMeshes.push({ group: g, lamps: lamps });
    }
  };

  SimScene.prototype._fireViz = function () {
    this.fireGroups = [];
    for (var s = 0; s < 2; s++) {
      var g = new THREE.Group();
      var light = new THREE.PointLight(0xff5522, 2.5, 30);
      light.position.y = 3;
      g.add(light);
      var flameMat = new THREE.MeshBasicMaterial({ color: 0xff6622, transparent: true, opacity: 0.85 });
      for (var i = 0; i < 4; i++) {
        var flame = new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 6), flameMat);
        flame.position.set(-0.8 + Math.random() * 1.6, 1.5 + i * 0.7, -3 + Math.random() * 6);
        g.add(flame);
      }
      g.visible = false;
      this.scene.add(g);
      this.fireGroups.push(g);
    }
  };

  SimScene.prototype.showFire = function (section, on) {
    if (this.fireGroups[section]) this.fireGroups[section].visible = !!on;
  };

  /* Обновление мира по снимку состояния. */
  SimScene.prototype.update = function (dt, s, state) {
    var c = SIM.data.VL80;
    this.locoGroup.position.z = s.posM;

    for (var i = 0; i < this.wagons.length; i++) {
      this.wagons[i].mesh.position.z =
        s.posM - c.locoLen - c.carGap - i * (c.carLen + c.carGap);
    }

    for (i = 0; i < this.pantos.length; i++) {
      this.pantos[i].scale.y = 0.02 + s.pantoAnim * 0.98;
    }

    var roll = (s.speedKmh / 3.6) * dt / 0.6;
    for (i = 0; i < this.wheels.length; i++) this.wheels[i].rotation.x -= roll;
    for (i = 0; i < this.wagons.length; i++) {
      this.wagons[i].mesh.position.y = 2.4;
    }

    // черепичные повторения: сдвиг группы по модулю
    this.sleeperGroup.position.z = Math.floor((s.posM - 100) / 0.6) * 0.6;
    this.poleGroup.position.z = Math.floor((s.posM - 200) / 50) * 50;

    // пожарные визуалы
    var fireSection = s.fireBurning ? s.fireBurning.section : -1;
    for (i = 0; i < 2; i++) {
      if (this.fireGroups[i].visible) {
        var f = 1 + 0.25 * Math.sin(performance.now() / 90 + i);
        this.fireGroups[i].scale.set(1, f, 1);
      }
      if (i === fireSection) this.fireGroups[i].visible = true;
      else if (s.fireBurning === null) this.fireGroups[i].visible = false;
    }

    // видимость сигналов по состоянию из игры
    if (this.signalFn) {
      for (i = 0; i < this.signalMeshes.length; i++) {
        var zTarget = Math.ceil((s.posM + 150 + i * c.signalEveryM) / c.signalEveryM) * c.signalEveryM;
        var sig = this.signalMeshes[i];
        sig.group.position.z = zTarget;
        var col = this.signalFn(zTarget);
        for (var j = 0; j < 3; j++) sig.lamps[j].visible = (j === col);
      }
    }
  };

  SimScene.prototype.render = function () {
    this.renderer.render(this.scene, this.camera);
  };

  function mulberry(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  SIM.render.SimScene = SimScene;
})(typeof window !== 'undefined' ? window : globalThis);
