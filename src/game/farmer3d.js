import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

export class Farmer3D {
  constructor() {
    this.width = 384;
    this.height = 384;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1.32, 1.32, 1.32, -1.32, 0.1, 30);
    this.camera.position.set(2.15, 3.15, 7.8);
    this.camera.lookAt(0, 1.12, 0);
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
    const skin = 0xf0bd98;
    const shirt = 0x9f3030;
    const shirtDark = 0x642323;
    const overalls = 0x397fc3;
    const overallDark = 0x285f9a;
    const straw = 0xd99b45;
    const strawLight = 0xf3c66f;
    const hair = 0x4a2b1d;
    const boot = 0x754323;

    // Sombra suave no chão, sem a antiga mancha preta sólida.
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.34, 40),
      new THREE.MeshBasicMaterial({ color: 0x34452d, transparent: true, opacity: 0.22, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, 0.012, 0);
    shadow.scale.set(1.25, 0.72, 1);
    this.root.add(shadow);

    const torso = new THREE.Group();
    torso.position.y = 0.91;
    this.root.add(torso);
    this.torso = torso;

    // Camisa xadrez vermelha, com tecido aparecendo nas laterais do macacão.
    this.ellipsoid(torso, shirt, [0, 0.28, 0], [0.34, 0.39, 0.255], 32);
    this.ellipsoid(torso, shirtDark, [0, -0.015, 0.015], [0.27, 0.10, 0.22], 24);
    const plaid = this.material(0x4f2020);
    const plaidRed = this.material(0xc34a3e);
    for (const x of [-0.255, -0.205, 0.205, 0.255]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.57, 0.012), plaid);
      stripe.position.set(x, 0.27, 0.238 - Math.abs(x) * 0.13);
      torso.add(stripe);
    }
    for (const y of [0.08, 0.20, 0.32, 0.44]) {
      for (const side of [-1, 1]) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.012), plaidRed);
        stripe.position.set(side * 0.245, y, 0.224);
        torso.add(stripe);
      }
    }
    this.ellipsoid(torso, overalls, [0, 0.19, 0.211], [0.285, 0.31, 0.085], 32);
    // Cintura do macacão: une visualmente o tronco às duas pernas.
    this.ellipsoid(torso, overalls, [0, -0.105, 0.015], [0.255, 0.155, 0.225], 28);

    // Peitoral, alças e bolso do macacão.
    this.ellipsoid(torso, overalls, [0, 0.405, 0.20], [0.235, 0.135, 0.075], 28);
    for (const side of [-1, 1]) {
      const strap = this.ellipsoid(torso, overalls, [side * 0.155, 0.49, 0.19], [0.058, 0.205, 0.065], 20);
      strap.rotation.z = side * -0.10;
      this.ellipsoid(torso, strawLight, [side * 0.155, 0.365, 0.252], [0.025, 0.025, 0.012], 16);
    }
    this.ellipsoid(torso, overallDark, [0, 0.19, 0.294], [0.112, 0.085, 0.018], 24);
    this.ellipsoid(torso, overalls, [0, 0.205, 0.308], [0.096, 0.067, 0.012], 24);
    this.ellipsoid(torso, 0xe5bd72, [0, 0.12, 0.313], [0.012, 0.012, 0.008], 12);

    const head = new THREE.Group();
    head.position.set(0, 0.78, 0.025);
    torso.add(head);
    this.head = head;

    // Cabeça maior e mais limpa, com cabelo aparecendo apenas nas laterais.
    this.ellipsoid(head, skin, [0, 0, 0], [0.335, 0.355, 0.285], 40);
    this.ellipsoid(head, hair, [-0.282, 0.065, -0.005], [0.072, 0.205, 0.22], 20);
    this.ellipsoid(head, hair, [0.282, 0.065, -0.005], [0.072, 0.205, 0.22], 20);
    this.ellipsoid(head, skin, [-0.322, -0.045, 0.005], [0.060, 0.080, 0.070], 18);
    this.ellipsoid(head, skin, [0.322, -0.045, 0.005], [0.060, 0.080, 0.070], 18);

    // Olhos expressivos, sobrancelhas, nariz pequeno e sorriso discreto.
    for (const side of [-1, 1]) {
      this.ellipsoid(head, 0xffffff, [side * 0.12, 0.015, 0.251], [0.047, 0.061, 0.026], 20);
      this.ellipsoid(head, 0x493329, [side * 0.12, 0.012, 0.276], [0.023, 0.034, 0.014], 18);
      this.ellipsoid(head, 0xffffff, [side * 0.127, 0.027, 0.288], [0.008, 0.011, 0.006], 12);
      const brow = this.ellipsoid(head, hair, [side * 0.12, 0.112, 0.244], [0.052, 0.014, 0.018], 16);
      brow.rotation.z = side * -0.10;
      this.ellipsoid(head, 0xe99f91, [side * 0.205, -0.085, 0.222], [0.045, 0.026, 0.012], 16);
    }
    this.ellipsoid(head, skin, [0, -0.055, 0.272], [0.052, 0.045, 0.035], 18);
    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.045, 0.007, 8, 24, Math.PI),
      this.material(0x99594e)
    );
    smile.position.set(0, -0.155, 0.262);
    smile.rotation.z = Math.PI;
    head.add(smile);

    // Chapéu de palha trançada, com aba larga, copa arredondada e faixa escura.
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.49, 0.49, 0.07, 64),
      this.material(strawLight)
    );
    brim.position.y = 0.285;
    brim.scale.z = 0.86;
    head.add(brim);
    for (let i = 0; i < 5; i++) {
      const weave = new THREE.Mesh(new THREE.TorusGeometry(0.19 + i * 0.045, 0.006, 5, 48), this.material(i % 2 ? 0xc58a3c : 0xf4cf83));
      weave.rotation.x = Math.PI / 2;
      weave.position.y = 0.322 + i * 0.002;
      weave.scale.z = 0.82;
      head.add(weave);
    }
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.245, 0.285, 0.25, 48),
      this.material(straw)
    );
    crown.position.y = 0.405;
    head.add(crown);
    for (let i = 0; i < 4; i++) {
      const crownWeave = new THREE.Mesh(new THREE.TorusGeometry(0.205 + i * 0.012, 0.0045, 5, 40), this.material(0xf0c777));
      crownWeave.position.y = 0.34 + i * 0.045;
      crownWeave.scale.z = 0.95;
      head.add(crownWeave);
    }
    const hatBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.287, 0.287, 0.05, 48),
      this.material(0x9b6535)
    );
    hatBand.position.y = 0.345;
    head.add(hatBand);

    // Braços articulados com mangas curtas e mãos proporcionais.
    this.arms = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.315, 0.48, 0);
      torso.add(arm);
      const sleeve = this.capsule(arm, shirt, 0.19, 0.105, [0, -0.135, 0]);
      sleeve.rotation.z = side * -0.12;
      this.capsule(arm, skin, 0.13, 0.072, [0, -0.34, 0.015]);
      this.ellipsoid(arm, skin, [0, -0.425, 0.025], [0.085, 0.09, 0.085], 20);
      this.arms.push({ group: arm, side });
    }

    // Balde 3D preso à mão direita: só aparece durante a ordenha.
    this.milkBucket = new THREE.Group();
    const bucketMetal = this.material(0xb8c4c8, 0.42);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.078, 0.17, 20, 1, true), bucketMetal);
    bucket.position.y = -0.015;
    this.milkBucket.add(bucket);
    const bucketBase = new THREE.Mesh(new THREE.CircleGeometry(0.078, 20), bucketMetal);
    bucketBase.rotation.x = -Math.PI / 2;
    bucketBase.position.y = -0.1;
    this.milkBucket.add(bucketBase);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.012, 8, 24, Math.PI), this.material(0x879398, 0.5));
    handle.rotation.z = Math.PI;
    handle.position.y = 0.065;
    this.milkBucket.add(handle);
    const milk = new THREE.Mesh(new THREE.CircleGeometry(0.073, 20), this.material(0xf5f3e8));
    milk.rotation.x = -Math.PI / 2;
    milk.position.y = 0.045;
    this.milkBucket.add(milk);
    const rightArm = this.arms.find(arm => arm.side === 1);
    rightArm.group.add(this.milkBucket);
    this.milkBucket.position.set(0, -0.49, 0.09);
    this.milkBucket.visible = false;

    // Pernas mais curtas, botas arredondadas com sola escura.
    this.legs = [];
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.155, 0.52, 0);
      this.root.add(leg);
      this.capsule(leg, overalls, 0.48, 0.105, [0, -0.12, 0]);
      this.ellipsoid(leg, overallDark, [0, -0.325, 0.005], [0.105, 0.045, 0.11], 20);
      this.ellipsoid(leg, boot, [0, -0.405, 0.075], [0.125, 0.105, 0.19], 24);
      this.ellipsoid(leg, 0x4c3527, [0, -0.477, 0.09], [0.126, 0.027, 0.18], 20);
      this.legs.push({ group: leg, side });
    }
  }
  render(direction = 0, frame = 0, walking = false, action = null) {
    const directions = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
    this.root.rotation.y = directions[Math.max(0, Math.min(3, direction))] || 0;
    const phase = walking ? (frame % 4) * Math.PI / 2 : 0;
    const swing = walking ? Math.sin(phase) * 0.52 : 0;
    const planting=action==="planting"||action==="harvesting";
    const milking=action==="milking";
    const plantPhase=planting||milking?Math.sin((frame%4)*Math.PI/2):0;
    this.milkBucket.visible=milking;
    for (const leg of this.legs) leg.group.rotation.x=planting||milking?0:swing*leg.side;
    for (const arm of this.arms) {
      arm.group.rotation.x=planting?-1.05+Math.max(0,plantPhase)*0.18:milking?(arm.side===1?-0.82+plantPhase*0.07:-0.48): -swing*arm.side;
      arm.group.rotation.z=planting?arm.side*-0.16:milking?arm.side*-0.1:0;
    }
    this.torso.position.y=planting?0.94:milking?0.98:1.02+(walking?Math.abs(Math.sin(phase*2))*0.025:0);
    this.torso.rotation.z=planting?0.16+Math.max(0,plantPhase)*0.035:milking?0.09:(walking?Math.sin(phase)*0.025:0);
    this.head.rotation.z=planting?-0.12:milking?-0.08:(walking?-Math.sin(phase)*0.018:0);
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement;
  }
}
