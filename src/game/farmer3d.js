import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

export class Farmer3D {
  constructor() {
    this.width = 384;
    this.height = 384;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1.18, 1.18, 1.18, -1.18, 0.1, 30);
    this.camera.position.set(3.2, 3.15, 7.2);
    this.camera.lookAt(0, 1.05, 0);
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = false;

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x756047, 2.35));
    const key = new THREE.DirectionalLight(0xffffff, 2.8);
    key.position.set(-3, 6, 5);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xffdca5, 1.05);
    fill.position.set(3, 2, -4);
    this.scene.add(fill);

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.buildModel();
  }

  material(color, roughness = 0.82) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
  }

  ellipsoid(parent, color, position, scale, segments = 24) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, segments, Math.max(12, Math.floor(segments * 0.7))),
      this.material(color)
    );
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    parent.add(mesh);
    return mesh;
  }

  capsule(parent, color, length, radius, position) {
    const mesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(radius, length, 6, 12),
      this.material(color)
    );
    mesh.position.set(...position);
    parent.add(mesh);
    return mesh;
  }

  buildModel() {
    const skin = 0xe9b58e;
    const shirt = 0x4f9b55;
    const overalls = 0x3979bd;
    const straw = 0xd9ad62;
    const dark = 0x4a3527;
    const boot = 0x68452e;

    this.ellipsoid(this.root, 0x000000, [0, 0.06, 0], [0.43, 0.07, 0.30]);
    const torso = new THREE.Group();
    torso.position.y = 1.02;
    this.root.add(torso);
    this.torso = torso;

    this.ellipsoid(torso, shirt, [0, 0.27, 0], [0.34, 0.43, 0.25]);
    this.ellipsoid(torso, overalls, [0, 0.22, 0.205], [0.29, 0.36, 0.075]);
    // Bolso frontal, costuras e botões dão profundidade ao macacão.
    this.ellipsoid(torso, 0x2f68a5, [0, 0.19, 0.278], [0.125, 0.105, 0.025]);
    this.ellipsoid(torso, 0x285b91, [0, 0.19, 0.302], [0.095, 0.075, 0.012]);
    for (const side of [-1, 1]) {
      this.ellipsoid(torso, 0xd7b66f, [side * 0.16, 0.47, 0.255], [0.035, 0.035, 0.018], 16);
      this.ellipsoid(torso, 0x285b91, [side * 0.245, -0.02, 0.25], [0.018, 0.16, 0.018], 12);
    }
    this.ellipsoid(torso, 0x397d43, [0, 0.57, 0.19], [0.16, 0.09, 0.09]);
    this.ellipsoid(torso, overalls, [-0.16, 0.48, 0.20], [0.065, 0.24, 0.055]);
    this.ellipsoid(torso, overalls, [0.16, 0.48, 0.20], [0.065, 0.24, 0.055]);
    this.ellipsoid(torso, straw, [0, 0.30, 0.282], [0.045, 0.045, 0.018]);

    const head = new THREE.Group();
    head.position.set(0, 0.79, 0.015);
    torso.add(head);
    this.head = head;
    this.ellipsoid(head, skin, [0, 0, 0], [0.255, 0.30, 0.235]);
    this.ellipsoid(head, dark, [0, 0.12, -0.02], [0.245, 0.19, 0.22]);
    this.ellipsoid(head, skin, [0, -0.035, 0.205], [0.075, 0.06, 0.045]);
    this.ellipsoid(head, 0x30251f, [-0.095, 0.035, 0.216], [0.025, 0.034, 0.018], 16);
    this.ellipsoid(head, 0x30251f, [0.095, 0.035, 0.216], [0.025, 0.034, 0.018], 16);

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.065, 48), this.material(straw));
    brim.position.y = 0.285;
    head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.275, 0.25, 40), this.material(0xe3bc73));
    crown.position.y = 0.40;
    head.add(crown);
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.278, 0.278, 0.05, 40), this.material(0x9b6535));
    hatBand.position.y = 0.335;
    head.add(hatBand);

    this.arms = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.32, 0.48, 0);
      torso.add(arm);
      this.capsule(arm, shirt, 0.34, 0.105, [0, -0.23, 0]);
      this.ellipsoid(arm, skin, [0, -0.48, 0.015], [0.105, 0.12, 0.105]);
      this.arms.push({ group: arm, side });
    }

    this.legs = [];
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.16, 0.80, 0);
      this.root.add(leg);
      this.capsule(leg, overalls, 0.36, 0.12, [0, -0.27, 0]);
      this.ellipsoid(leg, boot, [0, -0.53, 0.075], [0.14, 0.10, 0.22]);
      this.legs.push({ group: leg, side });
    }
  }

  render(direction = 0, frame = 0, walking = false) {
    const directions = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
    this.root.rotation.y = directions[Math.max(0, Math.min(3, direction))] || 0;
    const phase = walking ? (frame % 4) * Math.PI / 2 : 0;
    const swing = walking ? Math.sin(phase) * 0.52 : 0;
    for (const leg of this.legs) leg.group.rotation.x = swing * leg.side;
    for (const arm of this.arms) arm.group.rotation.x = -swing * arm.side;
    this.torso.position.y = 1.02 + (walking ? Math.abs(Math.sin(phase * 2)) * 0.025 : 0);
    this.torso.rotation.z = walking ? Math.sin(phase) * 0.025 : 0;
    this.head.rotation.z = walking ? -Math.sin(phase) * 0.018 : 0;
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement;
  }
}
