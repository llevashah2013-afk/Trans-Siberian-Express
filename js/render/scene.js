/* 3D-мир: сборка окружения и поезда, небо, свет с тенями, сигналы,
   визуал пожара. Рендер читает только снимки состояния. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.render = SIM.render || {};
  var T = function () { return SIM.render.Textures; };

  function SimScene(canvas, bus) {
    this.bus = bus;
    this.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xb8d3e8, 400, 3400);
    this._sky();

    this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 8000);
    this._resize();
    window.addEventListener('resize', this._resize.bind(this));

    this._lights();
    this.env = new SIM.render.Environment(this.scene);
    this.sleeperGroup = this.env.sleeperGroup;
    this.poleGroup = this.env.poleGroup;

    var train = new SIM.render.Train();
    this.locoGroup = train.locoGroup;
    this.sections = train.sections;
    this.pantos = train.pantos;
    this.wheels = train.wheels;
    this.wagons = train.wagons;
    this._makeWagon = train.makeWagon.bind(train);
    this.scene.add(this.locoGroup, train.wagonGroup);
    this.wagonGroup = train.wagonGroup;

    this._signals();
    this._fireViz();
  }

  SimScene.prototype._sky = function () {
    var mat = new THREE.MeshBasicMaterial({ map: T().sky(), side: THREE.BackSide, fog: false, depthWrite: false });
    this._skyMesh = new THREE.Mesh(new THREE.SphereGeometry(5000, 20, 12), mat);
    this.scene.add(this._skyMesh);
  };

  SimScene.prototype._resize = function () {
    var w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  SimScene.prototype._lights = function () {
    this.scene.add(new THREE.HemisphereLight(0xcfe4f5, 0x4a5238, 0.85));
    var sun = new THREE.DirectionalLight(0xfff2d8, 1.25);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -70;
    sun.shadow.camera.right = 70;
    sun.shadow.camera.top = 70;
    sun.shadow.camera.bottom = -70;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 900;
    sun.shadow.bias = -0.0006;
    this.scene.add(sun, sun.target);
    this.sun = sun;
  };

  SimScene.prototype.setWagons = function (n) {
    var c = SIM.data.VL80;
    while (this.wagons.length > n) {
      var w = this.wagons.pop();
      this.wagonGroup.remove(w.mesh);
    }
    while (this.wagons.length < n) {
      var i = this.wagons.length;
      var mesh = this._makeWagon(i, c.carLen);
      mesh.position.y = 0;
      this.wagonGroup.add(mesh);
      this.wagons.push({ mesh: mesh });
    }
  };

  SimScene.prototype._signals = function () {
    this.signalMeshes = [];
    var mastMat = new THREE.MeshLambertMaterial({ map: T().metal() });
    for (var i = 0; i < 4; i++) {
      var g = new THREE.Group();
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 5.5, 7), mastMat);
      pole.position.set(-3.4, 2.75, 0);
      g.add(pole);
      var head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.6, 0.42),
        new THREE.MeshLambertMaterial({ color: 0x1c1e22 }));
      head.position.set(-3.4, 5.2, 0);
      g.add(head);
      var visor = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.28),
        new THREE.MeshLambertMaterial({ color: 0x1c1e22 }));
      visor.position.set(-3.4, 5.5, -0.3);
      g.add(visor);
      var lamps = [];
      var colors = [0xff2222, 0xffcc22, 0x33ff44];
      for (var j = 0; j < 3; j++) {
        var lamp = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10),
          new THREE.MeshBasicMaterial({ color: colors[j] }));
        lamp.position.set(-3.18, 4.6 + j * 0.62, 0);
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
      var light = new THREE.PointLight(0xff5522, 2.6, 34);
      light.position.y = 3;
      g.add(light);
      var flameMat = new THREE.MeshBasicMaterial({ color: 0xff6622, transparent: true, opacity: 0.85 });
      for (var i = 0; i < 5; i++) {
        var flame = new THREE.Mesh(new THREE.SphereGeometry(0.55, 7, 7), flameMat);
        flame.position.set(-0.9 + Math.random() * 1.8, 1.4 + i * 0.8, -4 + Math.random() * 8);
        g.add(flame);
      }
      var smokeMat = new THREE.SpriteMaterial({ map: T().cloud(), color: 0x444444, transparent: true, opacity: 0.4, depthWrite: false });
      this._smoke = this._smoke || [];
      for (i = 0; i < 2; i++) {
        var sp = new THREE.Sprite(smokeMat);
        sp.scale.set(4, 4, 1);
        sp.position.set(0, 5.5 + i * 2.2, 0);
        g.add(sp);
        this._smoke.push(sp);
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

    // черепичные повторения: сдвиг группы по модулю
    this.sleeperGroup.position.z = Math.floor((s.posM - 100) / 0.6) * 0.6;
    this.poleGroup.position.z = Math.floor((s.posM - 200) / 50) * 50;

    // солнце и тени следуют за поездом
    this.sun.position.set(s.posM - 150, 260, s.posM + 120);
    this.sun.target.position.set(s.posM, 0, s.posM);
    this.sun.target.updateMatrixWorld();

    // пожарные визуалы
    var fireSection = s.fireBurning ? s.fireBurning.section : -1;
    for (i = 0; i < 2; i++) {
      if (this.fireGroups[i].visible) {
        var f = 1 + 0.25 * Math.sin(performance.now() / 90 + i);
        this.fireGroups[i].scale.set(1, f, 1);
        for (var k = 0; k < this._smoke.length; k++) {
          var sp = this._smoke[k];
          sp.position.y = 5.5 + k * 2.2 + Math.sin(performance.now() / 400 + k) * 0.8;
        }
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

  SIM.render.SimScene = SimScene;
})(typeof window !== 'undefined' ? window : globalThis);
