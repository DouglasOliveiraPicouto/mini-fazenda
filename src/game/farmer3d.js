import * as THREE from "../vendor/three-fazendeiro.min.js";
import { CONFIG } from "../config.js";

const modelUrl = file => new URL(`../../assets/${file}`, import.meta.url).href;

// Metade do quadro da câmera, em unidades do modelo (o fazendeiro mede cerca de 2,1).
const HALF_VIEW = 1.32;
const LOOK_AT_Y = 0.98;
const CAMERA_TILT = 20 * Math.PI / 180;

// Movimentos gravados no arquivo do modelo.
const CLIPS = { idle: "Parado", walk: "Andar", crouch: "Abaixar", wave: "Acenar" };
const WALK_SPEED = 1.35;
// Peças do modelo: nome de cada lugar no arquivo e a de reserva, que vem com o personagem.
const PIECES = { hat: ["chapeu", "straw"], outfit: ["roupa", "overalls"], boots: ["bota", "leather"] };
const SKIN_BASE = "#f2bc96"; // cor da pele pintada na textura
/** "#rrggbb" em luz linear, como as cores entram nos materiais. */
const linear = hex => [1, 3, 5].map(at => {
  const value = parseInt(hex.slice(at, at + 2), 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
});
const TEXTURE = 1024;     // lado da textura no celular
const BLEND_MS = 140;
const TURN_MS = 90;

export class Farmer3D {
  /** Onde ficam os pés dentro do quadro (0 = topo, 1 = base). */
  static footLine = 0.5 + (LOOK_AT_Y * Math.cos(CAMERA_TILT)) / (2 * HALF_VIEW);

  /** character: um de CONFIG.characters. Todos têm o mesmo esqueleto e os mesmos movimentos. look: veja dress. */
  static async load(character, look) {
    const farmer = new Farmer3D(Farmer3D.lighten(await new THREE.GLTFLoader().loadAsync(modelUrl(character.model))), character);
    await farmer.dress(look);
    return farmer;
  }

  constructor(gltf, character) {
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
    this.onLost = null; // o navegador perdeu a memória de vídeo
    const canvas = this.renderer.domElement;
    canvas.addEventListener("webglcontextlost", event => { event.preventDefault(); this.contextLost = true; this.onLost?.(); });
    canvas.addEventListener("webglcontextrestored", () => { this.contextLost = false; });

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb59a78, 2.5));
    const key = new THREE.DirectionalLight(0xfff1d6, 2.4);
    key.position.set(-3, 4, 5);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xcfe6ff, 1.2);
    rim.position.set(3, 3, -4);
    this.scene.add(rim);

    this.setModel(gltf, character);
    this.heading = 0;
    this.lastRender = null;
    this.addMilkBucket();
    /** Onde estão as mãos dentro do quadro, de 0 a 1, com a vara de pesca. */
    this.grip = { x: 0.5, y: 0.6 };
  }

  /** O personagem ocupa poucos pontos da tela: no celular, metade da textura basta e ocupa um quarto. */
  static lighten(gltf) {
    if (!matchMedia("(pointer: coarse)").matches) return gltf;
    const done = new Set();
    gltf.scene.traverse(node => {
      for (const texture of [node.material?.map, node.material?.normalMap]) {
        const picture = texture?.image;
        if (!picture || done.has(texture) || picture.width <= TEXTURE) continue;
        done.add(texture);
        const canvas = document.createElement("canvas"), c = canvas.getContext("2d");
        canvas.width = canvas.height = TEXTURE;
        c.imageSmoothingQuality = "high";
        c.drawImage(picture, 0, 0, TEXTURE, TEXTURE);
        texture.image = canvas;
        texture.needsUpdate = true;
        picture.close?.();
      }
    });
    return gltf;
  }

  /** Troca de personagem usando a mesma cena e o mesmo contexto WebGL. */
  async changeModel(character, look, stillWanted) {
    const gltf = Farmer3D.lighten(await new THREE.GLTFLoader().loadAsync(modelUrl(character.model)));
    if (!stillWanted()) return;
    this.setModel(gltf, character);
    await this.dress(look);
  }

  /** look: { skin, hat, outfit, boots }, chaves de CONFIG.skins e CONFIG.clothes. */
  async dress(look) {
    this.look = look;
    this.show(look);
    // Enquanto as peças da loja carregam, aparecem as de sempre.
    if (await this.fetchClothes(look)) this.show(this.look);
  }

  /** Carrega as peças da loja só quando uma delas é usada. Devolve true se chegaram agora. */
  async fetchClothes(look) {
    if (Object.keys(PIECES).every(slot => this.meshes[this.pieceName(slot, look)])) return false;
    const { model } = this;
    this.clothesLoading ??= new THREE.GLTFLoader().loadAsync(modelUrl(this.clothesFile)).then(Farmer3D.lighten);
    const loading = this.clothesLoading;
    try {
      const { scene } = await loading;
      if (model !== this.model) return false;
      if (this.clothesReady) return true;
      this.clothesReady = true;
      const parent = this.meshes.pele.parent, found = [];
      scene.traverse(node => { if (node.isMesh) found.push(node); });
      for (const mesh of found) {
        // Os ossos são os do personagem: a peça acompanha os movimentos dele.
        mesh.skeleton.bones = mesh.skeleton.bones.map(bone => this.model.getObjectByName(bone.name));
        this.addMesh(mesh);
        mesh.visible = false;
        parent.add(mesh);
      }
      return true;
    } catch (error) {
      console.warn("Roupas indisponíveis agora; usando as de sempre.", error);
      if (this.clothesLoading === loading) this.clothesLoading = null;
      return false;
    }
  }

  pieceName(slot, look) {
    const [prefix, start] = PIECES[slot];
    return prefix + (CONFIG.clothes[look?.[slot]]?.piece || start);
  }

  addMesh(mesh) {
    // Os ossos levam a malha para fora da caixa original: nunca descartar.
    mesh.frustumCulled = false;
    this.meshes[mesh.name] = mesh;
  }

  show(look) {
    const visible = new Set(["pele", "corpo"]);
    for (const slot of Object.keys(PIECES)) {
      const name = this.pieceName(slot, look);
      visible.add(this.meshes[name] ? name : PIECES[slot].join(""));
    }
    for (const [name, mesh] of Object.entries(this.meshes)) mesh.visible = visible.has(name);
    const color = linear(CONFIG.skins[look?.skin]?.color || SKIN_BASE), base = linear(SKIN_BASE);
    this.meshes.pele.material.color.setRGB(...color.map((value, i) => value / base[i]));
  }

  /** Uma foto com outra roupa, sem mexer no personagem da fazenda. O canvas vale até o próximo desenho. */
  async portrait(look, heading, size) {
    await this.fetchClothes(look);
    const kept = { heading: this.heading, lastRender: this.lastRender, weights: { ...this.weights }, grip: this.grip };
    this.show(look);
    this.lastRender = null;
    try { return this.render({ heading, size }); }
    finally {
      Object.assign(this, kept);
      this.show(this.look);
    }
  }

  setModel(gltf, { clothes }) {
    if (this.model) this.disposeModel();
    this.model = gltf.scene;
    this.posed = null;
    this.clothesFile = clothes;
    this.clothesLoading = null;
    this.clothesReady = false;
    this.meshes = {};
    this.model.traverse(node => { if (node.isMesh) this.addMesh(node); });
    // Só a pele muda de cor; o resto do personagem divide a mesma textura.
    this.meshes.pele.material = this.meshes.pele.material.clone();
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
    this.arms = ["L", "R"].map(side => ["upper_arm", "forearm", "hand"].map(name => this.model.getObjectByName(name + side)));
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

  /** Gira um osso, pelo caminho mais curto, até ele apontar para `direction` (no mundo). */
  aim(bone, child, direction) {
    this.model.updateMatrixWorld(true);
    const from = bone.getWorldPosition(new THREE.Vector3()), now = child.getWorldPosition(new THREE.Vector3()).sub(from).normalize();
    const parent = bone.parent.getWorldQuaternion(bone.quaternion.clone()), turn = bone.quaternion.clone().setFromUnitVectors(now, direction.normalize());
    // mundo = pai × osso; o giro é no mundo, então passa para o espaço do pai.
    bone.quaternion.premultiply(parent).premultiply(turn).premultiply(parent.invert());
  }

  /** As duas mãos à frente, segurando a vara. pull: de 0, baixa, a 1, puxando com força. */
  holdRod(pull) {
    const ahead = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading)), side = new THREE.Vector3(ahead.z, 0, -ahead.x);
    const direction = (forward, up, inward) => ahead.clone().multiplyScalar(forward).add(side.clone().multiplyScalar(inward)).add(new THREE.Vector3(0, up, 0));
    this.posed = this.arms.flat().filter(Boolean).map(bone => [bone, bone.quaternion.clone()]);
    this.arms.forEach(([upper, fore, hand], index) => {
      if (!upper || !fore || !hand) return;
      const inward = index ? 1 : -1; // o braço direito vai para o lado esquerdo, e vice-versa
      this.aim(upper, fore, direction(0.55 - pull * 0.35 + index * 0.1, -0.8, inward * 0.1));
      this.aim(fore, hand, direction(0.9, 0.12 + pull * 0.4, inward * (index ? 0.45 : 0.25)));
    });
    this.model.updateMatrixWorld(true);
    const at = this.arms[0][2].getWorldPosition(new THREE.Vector3()).project(this.camera);
    this.grip = { x: (at.x + 1) / 2, y: (1 - at.y) / 2 };
  }

  /** Passa a mão na cabeça do cachorro ou do gato (low), à frente. reach: de 0, braço solto, a 1; stroke: de -1 a 1, vai e vem. */
  petHead(reach, stroke, low) {
    const ahead = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    // O braço do lado de quem joga, para a mão aparecer.
    const bones = this.arms[ahead.x > 0 ? 1 : 0];
    if (!bones.every(Boolean)) return;
    const [upper, fore, hand] = bones, direction = (forward, up) => ahead.clone().multiplyScalar(forward).add(new THREE.Vector3(0, up, 0));
    this.posed = bones.map(bone => [bone, bone.quaternion.clone()]);
    this.aim(upper, fore, low ? direction(1, -0.05 + stroke * 0.12) : direction(1, 0.12 + stroke * 0.12));
    this.aim(fore, hand, low ? direction(1, 0.3 - stroke * 0.25) : direction(1, 0.42 - stroke * 0.3));
    for (const [bone, rest] of this.posed) bone.quaternion.copy(rest.clone().slerp(bone.quaternion, reach));
  }

  /**
   * Desenha o personagem e devolve o canvas.
   * heading: ângulo em radianos (0 = de frente, positivo = virado para a direita da tela).
   * move: "idle", "walk", "crouch" ou "wave". progress: de 0 a 1 em "crouch" e "wave".
   * rod: segurando a vara de pesca, com que força puxa, de 0 a 1.
   * pet: fazendo carinho, os valores de petHead.
   */
  render({ heading = 0, move = "idle", progress = 0, milking = false, rod, pet, now = performance.now(), size = 256 } = {}) {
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
    // Desfaz a pose da vara ou do carinho: o movimento gravado só regrava os ossos que mudam.
    this.posed?.forEach(([bone, rest]) => bone.quaternion.copy(rest));
    this.posed = null;
    this.mixer.update(0);
    if (rod !== undefined) this.holdRod(rod);
    if (pet) this.petHead(pet.reach, pet.stroke, pet.low);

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
