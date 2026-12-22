import * as THREE from "../vendor/three-fazendeiro.min.js";

const modelUrl = file => new URL(`../../assets/${file}`, import.meta.url).href;

// Metade do quadro da câmera, em unidades do modelo (o fazendeiro mede cerca de 2,1).
const HALF_VIEW = 1.32;
const LOOK_AT_Y = 0.98;
const CAMERA_TILT = 20 * Math.PI / 180;

// Movimentos gravados no arquivo do modelo.
const CLIPS = { idle: "Parado", walk: "Andar", crouch: "Abaixar", wave: "Acenar" };
const WALK_SPEED = 1.35;
const BLEND_MS = 140;
const TURN_MS = 90;

export class Farmer3D {
  /** Onde ficam os pés dentro do quadro (0 = topo, 1 = base). */
  static footLine = 0.5 + (LOOK_AT_Y * Math.cos(CAMERA_TILT)) / (2 * HALF_VIEW);

  /** file: modelo em assets/. Todos têm o mesmo esqueleto e os mesmos movimentos. */
  static async load(file) {
    return new Farmer3D(await new THREE.GLTFLoader().loadAsync(modelUrl(file)));
  }

  constructor(gltf) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-HALF_VIEW, HALF_VIEW, HALF_VIEW, -HALF_VIEW, 0.1, 30);
    this.camera.position.set(0, LOOK_AT_Y + Math.sin(CAMERA_TILT) * 8, Math.cos(CAMERA_TILT) * 8);
    this.camera.lookAt(0, LOOK_AT_Y, 0);

    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.size = 0;
    this.contextLost = false;
    const canvas = this.renderer.domElement;
    canvas.addEventListener("webglcontextlost", event => { event.preventDefault(); this.contextLost = true; });
    canvas.addEventListener("webglcontextrestored", () => { this.contextLost = false; });

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb59a78, 2.5));
    const key = new THREE.DirectionalLight(0xfff1d6, 2.4);
    key.position.set(-3, 4, 5);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xcfe6ff, 1.2);
    rim.position.set(3, 3, -4);
    this.scene.add(rim);

    this.setModel(gltf);
    this.heading = 0;
    this.lastRender = null;
    this.addMilkBucket();
  }

  /** Troca de personagem usando a mesma cena e o mesmo contexto WebGL. */
  async changeModel(file, stillWanted) {
    const gltf = await new THREE.GLTFLoader().loadAsync(modelUrl(file));
    if (stillWanted()) this.setModel(gltf);
  }

  setModel(gltf) {
    if (this.model) this.disposeModel();
    this.model = gltf.scene;
    // Os ossos levam a malha para fora da caixa original: nunca descartar.
    this.model.traverse(node => { if (node.isMesh) node.frustumCulled = false; });
    this.scene.add(this.model);

    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {};
    for (const [key, name] of Object.entries(CLIPS)) {
      const clip = gltf.animations.find(item => item.name === name);
      if (!clip) throw new Error(`Movimento "${name}" não encontrado no modelo.`);
      const action = this.mixer.clipAction(clip);
      action.play();
      action.setEffectiveWeight(key === "idle" ? 1 : 0);
      this.actions[key] = action;
    }
    this.weights = { idle: 1, walk: 0, crouch: 0, wave: 0 };
    this.hand = this.model.getObjectByName("handR");
  }

  disposeModel() {
    this.mixer.stopAllAction();
    this.scene.remove(this.model);
    this.model.traverse(node => {
      if (!node.isMesh) return;
      node.geometry.dispose();
      node.skeleton?.dispose();
      node.material.map?.dispose();
      node.material.normalMap?.dispose();
      node.material.dispose();
    });
  }

  // Balde preso à mão direita: só aparece durante a ordenha.
  addMilkBucket() {
    const metal = new THREE.MeshStandardMaterial({ color: 0xb8c4c8, roughness: 0.45, side: THREE.DoubleSide });
    const bucket = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.095, 0.2, 20, 1, true), metal);
    const base = new THREE.Mesh(new THREE.CircleGeometry(0.095, 20), metal);
    base.rotation.x = -Math.PI / 2;
    base.position.y = -0.1;
    const milk = new THREE.Mesh(new THREE.CircleGeometry(0.12, 20), new THREE.MeshStandardMaterial({ color: 0xf5f3e8 }));
    milk.rotation.x = -Math.PI / 2;
    milk.position.y = 0.06;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 8, 24, Math.PI), metal);
    handle.position.y = 0.1;
    bucket.add(wall, base, milk, handle);
    bucket.visible = false;
    this.scene.add(bucket);
    this.milkBucket = bucket;
    this.handPosition = new THREE.Vector3();
  }

  /**
   * Desenha o personagem e devolve o canvas.
   * heading: ângulo em radianos (0 = de frente, positivo = virado para a direita da tela).
   * move: "idle", "walk", "crouch" ou "wave". progress: de 0 a 1 em "crouch" e "wave".
   */
  render({ heading = 0, move = "idle", progress = 0, milking = false, now = performance.now(), size = 256 } = {}) {
    if (this.contextLost) throw new Error("Contexto WebGL perdido.");
    if (size !== this.size) {
      this.size = size;
      this.renderer.setSize(size, size, false);
    }
    const elapsed = this.lastRender === null ? Infinity : now - this.lastRender;
    this.lastRender = now;

    const turn = Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading));
    this.heading += turn * (1 - Math.exp(-elapsed / TURN_MS));
    this.model.rotation.y = this.heading;

    const step = Math.min(1, elapsed / BLEND_MS);
    let total = 0;
    for (const key in this.weights) {
      const target = key === move ? 1 : 0;
      this.weights[key] += Math.max(-step, Math.min(step, target - this.weights[key]));
      total += this.weights[key];
    }
    const seconds = now / 1000;
    for (const [key, action] of Object.entries(this.actions)) {
      const { duration } = action.getClip();
      if (key === "idle") action.time = seconds % duration;
      else if (key === "walk") action.time = (seconds * WALK_SPEED) % duration;
      else if (key === move) action.time = Math.min(0.999, Math.max(0, progress)) * duration;
      action.setEffectiveWeight(this.weights[key] / total);
    }
    this.mixer.update(0);

    this.milkBucket.visible = milking && !!this.hand;
    if (this.milkBucket.visible) {
      this.model.updateMatrixWorld(true);
      this.hand.getWorldPosition(this.handPosition);
      this.milkBucket.position.copy(this.handPosition);
      this.milkBucket.position.y = Math.max(0.1, this.handPosition.y - 0.3);
      this.milkBucket.rotation.y = this.heading;
    }
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement;
  }
}
