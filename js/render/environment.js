/* Окружение: земля, путь с балластом, контактная сеть, платформа,
   депо, ландшафт и облака. Собирается один раз при старте. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.render = SIM.render || {};
  var T = function () { return SIM.render.Textures; };

  function mulberry(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 14), t + 0x6D2B79F5) | 0) >>> 0;
      return t / 4294967296;
    };
  }

  function Environment(scene) {
    this.scene = scene;
    this.sleeperGroup = null;
    this.poleGroup = null;
    this._ground();
    this._track();
    this._catenary();
    this._poles();
    this._platform();
    this._landscape();
    this._clouds();
  }

  Environment.prototype._ground = function () {
    var g = new THREE.Mesh(
      new THREE.PlaneGeometry(9000, 100000),
      new THREE.MeshLambertMaterial({ map: T().ground() })
    );
    g.rotation.x = -Math.PI / 2;
    g.position.z = 20000;
    g.receiveShadow = true;
    this.scene.add(g);
  };

  Environment.prototype._track = function () {
    var tg = T();
    for (var i = -1; i <= 1; i += 2) {
      var rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.18, 100000),
        new THREE.MeshLambertMaterial({ map: tg.rail() })
      );
      rail.position.set(0.72 * i, 0.09, 20000);
      this.scene.add(rail);
    }
    var ballast = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.34, 100000),
      new THREE.MeshLambertMaterial({ map: tg.ballast() })
    );
    ballast.position.set(0, -0.13, 20000);
    ballast.receiveShadow = true;
    this.scene.add(ballast);

    this.sleeperGroup = new THREE.Group();
    var n = 500;
    var smat = new THREE.MeshLambertMaterial({ map: tg.wood() });
    this._sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.16, 0.26), smat, n);
    var m = new THREE.Matrix4();
    for (i = 0; i < n; i++) {
      m.setPosition(0, 0.04, i * 0.6);
      this._sleepers.setMatrixAt(i, m);
    }
    this.sleeperGroup.add(this._sleepers);
    this.scene.add(this.sleeperGroup);
  };

  /* Контактный провод над центром пути */
  Environment.prototype._catenary = function () {
    var wire = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.05, 100000),
      new THREE.MeshLambertMaterial({ color: 0x40464c })
    );
    wire.position.set(0, 6.0, 20000);
    this.scene.add(wire);
  };

  Environment.prototype._poles = function () {
    this.poleGroup = new THREE.Group();
    var metalMat = new THREE.MeshLambertMaterial({ map: T().metal() });
    for (var i = 0; i < 12; i++) {
      var z = i * 50;
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 7.5, 7), metalMat);
      pole.position.set(-4.2, 3.75, z);
      var arm = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 0.14), metalMat);
      arm.position.set(-2.1, 7.2, z);
      var strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.3, 0.1), metalMat);
      strut.position.set(-0.2, 6.6, z);
      this.poleGroup.add(pole, arm, strut);
    }
    this.scene.add(this.poleGroup);
  };

  Environment.prototype._platform = function () {
    var tg = T();
    var plat = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.1, 220),
      new THREE.MeshLambertMaterial({ map: tg.concrete() })
    );
    plat.position.set(-4.3, 0.55, 60);
    plat.receiveShadow = true;
    this.scene.add(plat);
    var line = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.02, 200),
      new THREE.MeshLambertMaterial({ color: 0xd8c23a })
    );
    line.position.set(-3.3, 1.11, 60);
    this.scene.add(line);

    var depot = new THREE.Mesh(
      new THREE.BoxGeometry(14, 8, 26),
      new THREE.MeshLambertMaterial({ map: tg.brick() })
    );
    depot.position.set(-15, 4, 80);
    this.scene.add(depot);
    var roof = new THREE.Mesh(
      new THREE.BoxGeometry(15.4, 0.6, 27.4),
      new THREE.MeshLambertMaterial({ map: tg.roof() })
    );
    roof.position.set(-15, 8.3, 80);
    this.scene.add(roof);
    // ворота депо
    var gate = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 5.5, 8),
      new THREE.MeshLambertMaterial({ color: 0x555a60 })
    );
    gate.position.set(-8.05, 2.75, 80);
    this.scene.add(gate);
  };

  Environment.prototype._landscape = function () {
    var rng = mulberry(7);
    var hillMat = new THREE.MeshLambertMaterial({ map: T().hill() });
    for (var i = 0; i < 34; i++) {
      var r = 60 + rng() * 160;
      var h = 25 + rng() * 75;
      var hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), hillMat);
      hill.position.set((rng() < 0.5 ? -1 : 1) * (420 + rng() * 520), h / 2 - 5, rng() * 42000);
      this.scene.add(hill);
    }
    var trunkMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
    var crownMat = new THREE.MeshLambertMaterial({ color: 0x39572f });
    var crownMat2 = new THREE.MeshLambertMaterial({ color: 0x44623a });
    var trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 3, 5), trunkMat, 220);
    var crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(1.8, 4.2, 7), crownMat, 220);
    var crowns2 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.3, 3.4, 7), crownMat2, 220);
    var m = new THREE.Matrix4();
    for (i = 0; i < 220; i++) {
      var x = (rng() < 0.5 ? -1 : 1) * (12 + rng() * 260);
      var z = rng() * 24000;
      var s = 0.8 + rng() * 0.9;
      m.setPosition(x, 1.5 * s, z); trunks.setMatrixAt(i, m);
      m.setPosition(x, 4.4 * s, z); crowns.setMatrixAt(i, m);
      m.setPosition(x, 6.2 * s, z); crowns2.setMatrixAt(i, m);
    }
    this.scene.add(trunks, crowns, crowns2);
  };

  Environment.prototype._clouds = function () {
    var rng = mulberry(11);
    var map = T().cloud();
    for (var i = 0; i < 16; i++) {
      var mat = new THREE.SpriteMaterial({ map: map, transparent: true, opacity: 0.75, depthWrite: false, fog: false });
      var s = new THREE.Sprite(mat);
      s.position.set((rng() - 0.5) * 2600, 280 + rng() * 260, rng() * 30000 - 4000);
      var sc = 260 + rng() * 420;
      s.scale.set(sc, sc * 0.55, 1);
      this.scene.add(s);
    }
  };

  SIM.render.Environment = Environment;
})(typeof window !== 'undefined' ? window : globalThis);
