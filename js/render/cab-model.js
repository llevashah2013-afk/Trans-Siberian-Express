/* Интерьер кабины: пульт, рычаги, стены. Присоединяется к передней секции. */
(function (NS) {
  'use strict';
  var SIM = NS.SIM = NS.SIM || {};
  SIM.render = SIM.render || {};

  function buildCab(scene) {
    var g = new THREE.Group();
    var metal = new THREE.MeshLambertMaterial({ color: 0x3a4046 });
    var dark = new THREE.MeshLambertMaterial({ color: 0x181c20 });
    var panel = new THREE.MeshLambertMaterial({ color: 0x23282e });

    // пульт
    var dash = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 0.7), panel);
    dash.position.set(-0.55, 1.15, -1.15);
    dash.rotation.x = -0.25;
    g.add(dash);

    var back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 0.5), panel);
    back.position.set(-0.55, 0.75, -0.85);
    g.add(back);

    // контроллер и реверсивная рукоятка
    var lever = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.08), dark);
    lever.position.set(-1.35, 1.5, -1.0);
    g.add(lever);
    var rev = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.25, 0.06), dark);
    rev.position.set(-1.15, 1.45, -0.85);
    g.add(rev);

    // боковые стены и пол (упрощённо)
    var floor = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.08, 5.5), dark);
    floor.position.set(0, 0.5, -4);
    g.add(floor);

    var wallL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 5.5), metal);
    wallL.position.set(-1.55, 1.8, -4);
    g.add(wallL);
    var wallR = wallL.clone();
    wallR.position.x = 1.55;
    g.add(wallR);
    var wallBack = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.6, 0.1), metal);
    wallBack.position.set(0, 1.8, -6.7);
    g.add(wallBack);
    var roof = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.1, 5.5), metal);
    roof.position.set(0, 3.1, -4);
    g.add(roof);

    scene.add(g);
    return { group: g, lever: lever, rev: rev };
  }

  SIM.render.buildCab = buildCab;
})(typeof window !== 'undefined' ? window : globalThis);
