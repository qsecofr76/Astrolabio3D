/**
 * Astrolabio3D — Scena Three.js e Componenti 3D Muovibili
 * Progetto: Astrolabio3D di Enio Vanzin
 *
 * Componenti indipendenti sull'asse Z:
 *   - Mater (corpo, lembo graduato 24h/360°, trono kursi, anello di sospensione, dorso completo)
 *   - Timpano (piastra intercambiabile in vera proiezione stereografica, aggiornabile per latitudine)
 *   - Rete (traforo 3D con anello eccentrico dell'eclittica + 24 puntatori stellari reali + cursore Sole)
 *   - Regolo / Ostensore (ruotabile indipendentemente sul fronte)
 *   - Alidada (ruotabile indipendentemente sul retro, con 2 pinnule forate)
 *   - Perno centrale (Al-Qutb) e Cavallino / Zeppa (Al-Faras)
 *
 * Supporta manipolazione diretta 3D (drag col mouse/touch su Rete, Regolo e Alidada),
 * vista esplosa assiale, flip fronte/retro, preset camera e visibilità per componente.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ASTROLABE_STARS,
  CONSTELLATION_LINES,
  ECLIPTIC_CENTER_X,
  ECLIPTIC_RADIUS,
  R_CAPRICORN,
  R_EQUATOR,
  R_CANCER,
  starRetePosition,
  eclipticPointOnRete,
} from './astronomy.js';
import {
  createBrushedBrassTexture,
  createLimbTexture,
  createTympanTexture,
  drawTympanCanvas,
  createBackTexture,
} from './textures.js';

// Dimensioni fisiche normalizzate dello strumento (raggio esterno = 2.40 unità)
export const R_OUTER = 2.40;
export const R_TYMPAN = 1.97; // raggio interno del lembo = raggio del Tropico del Capricorno
const MATER_THICK = 0.20;
const TYMPAN_THICK = 0.045;
const RETE_THICK = 0.045;
const RULE_THICK = 0.036;
const ALIDADE_THICK = 0.04;

// Posizioni Z assemblate (fronte = +Z, retro = -Z)
const Z_ASSEMBLED = {
  mater: 0,
  tympan: 0.032,
  rete: 0.092,
  rule: 0.148,
  pin: 0.02,
  horse: 0.225,
  alidade: -MATER_THICK * 0.5 - ALIDADE_THICK * 0.5 - 0.015,
};

// Offset assiali aggiuntivi quando explode = 1.0
const Z_EXPLODE_DELTA = {
  alidade: -1.45,
  mater: -0.25,
  tympan: 0.45,
  rete: 1.25,
  rule: 1.95,
  pin: 2.55,
  horse: 3.10,
};

const CAMERA_PRESETS = {
  front: { pos: [0, 0.15, 7.2], target: [0, 0.12, 0] },
  back: { pos: [0, 0.15, 7.2], target: [0, 0.12, 0] },
  oblique: { pos: [4.6, 2.3, 5.4], target: [0, 0.12, 0] },
  detail: { pos: [1.1, 0.65, 3.8], target: [0.1, 0.25, 0.1] },
  exploded: { pos: [5.4, 2.1, 5.8], target: [0, 0.1, 0.6] },
  tower: { pos: [-1.1, 0.95, 10.6], target: [-0.9, 0.75, 0] },
};

export class Astrolabe3DScene {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    // Stato animato (target vs corrente per interpolazione fluida)
    this.state = {
      reteAngle: 0,       // radianti (rotazione attorno a +Z; negativo = orario)
      ruleAngle: 0,       // radianti
      alidadeAngle: 0.65, // radianti (angolo altezza 0..PI/2 sul dorso)
      explode: 0,         // 0..1
      flipTarget: 0,      // 0 = fronte, Math.PI = retro
      latDeg: 45.67,
      cityName: 'Treviso',
      sunEclLonDeg: 0,
      targetStarAltDeg: 42,
      targetStarName: 'Stella di traguardo',
      towerMode: false,
      towerTargetAltDeg: 35,
      towerHeightM: 32,
      towerDistM: 45,
      eyeHeightM: 1.65,
    };

    this.current = {
      reteAngle: 0,
      ruleAngle: 0,
      alidadeAngle: 0.65,
      explode: 0,
      flipY: 0,
    };

    this.visibility = {
      mater: true,
      tympan: true,
      rete: true,
      rule: true,
      alidade: true,
      pinHorse: true,
      constellations: true,
    };

    // Stato drag diretto 3D
    this.drag = {
      active: false,
      part: null, // 'rete' | 'rule' | 'alidade'
      startPointerAngle: 0,
      startPartAngle: 0,
      plane: new THREE.Plane(),
      moved: false,
    };

    this.hoveredPart = null;
    this.cameraLerp = null;
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    this.interactiveMeshes = [];
    this.starMeshes = [];

    this._initRenderer();
    this._initLightingAndEnv();
    this._initMaterials();
    this._buildInstrument();
    this._initEvents();

    this._clock = new THREE.Clock();
    this._animate = this._animate.bind(this);
    this._rafId = requestAnimationFrame(this._animate);
  }

  _initRenderer() {
    this.scene = new THREE.Scene();

    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;

    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 80);
    this.camera.position.set(...CAMERA_PRESETS.oblique.pos);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 3.1;
    this.controls.maxDistance = 15.5;
    this.controls.target.set(...CAMERA_PRESETS.oblique.target);
    this.controls.update();
  }

  _initLightingAndEnv() {
    // Environment map procedurale calda per riflessi metallici autentici senza HDR esterni
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x161922);

    const panelGeo = new THREE.PlaneGeometry(14, 14);
    const warmPanel = new THREE.Mesh(
      panelGeo,
      new THREE.MeshBasicMaterial({ color: 0xffe4b8, side: THREE.DoubleSide })
    );
    warmPanel.position.set(6, 7, 8);
    warmPanel.lookAt(0, 0, 0);
    envScene.add(warmPanel);

    const coolPanel = new THREE.Mesh(
      panelGeo,
      new THREE.MeshBasicMaterial({ color: 0x89a8d8, side: THREE.DoubleSide })
    );
    coolPanel.position.set(-8, 3, -6);
    coolPanel.lookAt(0, 0, 0);
    envScene.add(coolPanel);

    const floorPanel = new THREE.Mesh(
      panelGeo,
      new THREE.MeshBasicMaterial({ color: 0x3b2c1a, side: THREE.DoubleSide })
    );
    floorPanel.position.set(0, -8, 2);
    floorPanel.lookAt(0, 0, 0);
    envScene.add(floorPanel);

    this.scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    pmrem.dispose();

    // Luci principali
    const hemi = new THREE.HemisphereLight(0xfff1d6, 0x1b2030, 0.65);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff0d4, 2.2);
    keyLight.position.set(5.5, 6.5, 7.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x88b4ff, 0.95);
    rimLight.position.set(-6, 3.5, -5.5);
    this.scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xffcf88, 0.65);
    fillLight.position.set(0, -5, 4);
    this.scene.add(fillLight);
  }

  _initMaterials() {
    this.brushedMap = createBrushedBrassTexture(512);

    this.materials = {
      brass: new THREE.MeshStandardMaterial({
        color: 0xd4ad5c,
        metalness: 0.86,
        roughness: 0.30,
        roughnessMap: this.brushedMap,
      }),
      brassBright: new THREE.MeshStandardMaterial({
        color: 0xe7c779,
        metalness: 0.90,
        roughness: 0.22,
        roughnessMap: this.brushedMap,
      }),
      brassDark: new THREE.MeshStandardMaterial({
        color: 0x9b7532,
        metalness: 0.84,
        roughness: 0.38,
        roughnessMap: this.brushedMap,
      }),
      reteBrass: new THREE.MeshStandardMaterial({
        color: 0xe3bd68,
        metalness: 0.88,
        roughness: 0.25,
        roughnessMap: this.brushedMap,
      }),
      ruleBrass: new THREE.MeshStandardMaterial({
        color: 0xefd085,
        metalness: 0.92,
        roughness: 0.20,
      }),
      alidadeBrass: new THREE.MeshStandardMaterial({
        color: 0xdfb966,
        metalness: 0.88,
        roughness: 0.24,
      }),
      pinBronze: new THREE.MeshStandardMaterial({
        color: 0xc98f3f,
        metalness: 0.92,
        roughness: 0.18,
      }),
      starJewel: new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.45,
        metalness: 0.35,
        roughness: 0.14,
      }),
      sunJewel: new THREE.MeshStandardMaterial({
        color: 0xffc83d,
        emissive: 0xff9d00,
        emissiveIntensity: 0.75,
        metalness: 0.2,
        roughness: 0.15,
      }),
    };
  }

  _buildInstrument() {
    // Gruppo radice dello strumento (ruota su Y per il flip fronte/retro)
    this.instrumentRoot = new THREE.Group();
    this.instrumentRoot.position.y = 0.05;
    this.scene.add(this.instrumentRoot);

    // Campo stellare 3D discreto per i temi scuri (Volta Celeste / Noce)
    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 16 + Math.random() * 14;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      starPos[i * 3 + 2] = r * Math.cos(phi);
    }
    const bgStarsGeo = new THREE.BufferGeometry();
    bgStarsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.bgStars = new THREE.Points(
      bgStarsGeo,
      new THREE.PointsMaterial({
        color: 0xf5e6c4,
        size: 0.09,
        transparent: true,
        opacity: 0.0,
      })
    );
    this.scene.add(this.bgStars);

    // Linea guida assiale (visibile solo in vista esplosa)
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, -2.0),
      new THREE.Vector3(0, 0, 3.6),
    ]);
    this.explodeAxisLine = new THREE.Line(
      axisGeo,
      new THREE.LineDashedMaterial({
        color: 0xe7c779,
        dashSize: 0.1,
        gapSize: 0.08,
        transparent: true,
        opacity: 0,
      })
    );
    this.explodeAxisLine.computeLineDistances();
    this.instrumentRoot.add(this.explodeAxisLine);

    this.materGroup = this._buildMater();
    this.tympanGroup = this._buildTympan();
    this.reteGroup = this._buildRete();
    this.ruleGroup = this._buildRule();
    this.alidadeGroup = this._buildAlidade();
    const { pinGroup, horseGroup } = this._buildPinAndHorse();
    this.pinGroup = pinGroup;
    this.horseGroup = horseGroup;
    this.sightingStarGroup = this._buildSightingStar();
    this.towerGroup = this._buildTowerScenario();
    this.towerGroup.visible = false;

    this.instrumentRoot.add(
      this.materGroup,
      this.tympanGroup,
      this.reteGroup,
      this.ruleGroup,
      this.alidadeGroup,
      this.pinGroup,
      this.horseGroup,
      this.sightingStarGroup,
      this.towerGroup
    );

    this._applyExplodeAndAngles(true);
  }

  _tagPart(obj, partId, label, draggable = false, extra = null) {
    obj.traverse((child) => {
      if (child.isMesh) {
        child.userData.partId = partId;
        child.userData.label = label;
        child.userData.draggable = draggable;
        if (extra) Object.assign(child.userData, extra);
        this.interactiveMeshes.push(child);
      }
    });
  }

  /**
   * 1. MATER (Corpo, Lembo frontale graduato, Trono kursi + anello, Dorso completo)
   */
  _buildMater() {
    const group = new THREE.Group();

    // Disco posteriore principale della Mater (spessore base)
    const baseThick = MATER_THICK * 0.52;
    const baseGeo = new THREE.CylinderGeometry(R_OUTER, R_OUTER, baseThick, 96);
    baseGeo.rotateX(Math.PI / 2);
    const baseMesh = new THREE.Mesh(baseGeo, this.materials.brassDark);
    baseMesh.position.z = -MATER_THICK * 0.24;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    // Anello rialzato del Lembo (crea la cavità per il Timpano e la Rete)
    const rimShape = new THREE.Shape();
    rimShape.absarc(0, 0, R_OUTER, 0, Math.PI * 2, false);
    const rimHole = new THREE.Path();
    rimHole.absarc(0, 0, R_TYMPAN + 0.015, 0, Math.PI * 2, true);
    rimShape.holes.push(rimHole);

    const rimExtrude = new THREE.ExtrudeGeometry(rimShape, {
      depth: MATER_THICK * 0.56,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 2,
      curveSegments: 96,
    });
    const rimMesh = new THREE.Mesh(rimExtrude, this.materials.brass);
    rimMesh.position.z = 0;
    rimMesh.castShadow = true;
    rimMesh.receiveShadow = true;
    group.add(rimMesh);

    // Superficie incisa del Lembo frontale (24h Romane + 360°)
    const limbTex = createLimbTexture(1536);
    const limbPlaneGeo = new THREE.RingGeometry(R_TYMPAN + 0.016, R_OUTER - 0.01, 96);
    // Correzione UV planare per mappare perfettamente il cerchio della texture
    const pos = limbPlaneGeo.attributes.position;
    const uv = limbPlaneGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) / (R_OUTER * 2) + 0.5, pos.getY(i) / (R_OUTER * 2) + 0.5);
    }
    const limbFace = new THREE.Mesh(
      limbPlaneGeo,
      new THREE.MeshStandardMaterial({
        map: limbTex,
        metalness: 0.72,
        roughness: 0.32,
        roughnessMap: this.brushedMap,
      })
    );
    limbFace.position.z = MATER_THICK * 0.56 + 0.016;
    limbFace.receiveShadow = true;
    group.add(limbFace);

    // Faccia posteriore incisa (Dorso completo: altezze, zodiaco, calendario, quadrato ombre)
    const backTex = createBackTexture(1536);
    const backFaceGeo = new THREE.CircleGeometry(R_OUTER - 0.015, 96);
    backFaceGeo.rotateY(Math.PI); // guarda verso -Z
    const backFace = new THREE.Mesh(
      backFaceGeo,
      new THREE.MeshStandardMaterial({
        map: backTex,
        metalness: 0.70,
        roughness: 0.34,
        roughnessMap: this.brushedMap,
      })
    );
    backFace.position.z = -MATER_THICK * 0.5 - 0.002;
    backFace.receiveShadow = true;
    group.add(backFace);

    // Bordo ornamentale perimetrale
    const outerTorus = new THREE.Mesh(
      new THREE.TorusGeometry(R_OUTER, 0.032, 16, 96),
      this.materials.brassBright
    );
    outerTorus.position.z = 0.02;
    group.add(outerTorus);

    // Trono (Kursi) scolpito in alto (+Y)
    const throneShape = new THREE.Shape();
    throneShape.moveTo(-0.62, R_OUTER - 0.08);
    throneShape.bezierCurveTo(-0.46, R_OUTER + 0.14, -0.30, R_OUTER + 0.24, -0.18, R_OUTER + 0.44);
    throneShape.quadraticCurveTo(0, R_OUTER + 0.62, 0.18, R_OUTER + 0.44);
    throneShape.bezierCurveTo(0.30, R_OUTER + 0.24, 0.46, R_OUTER + 0.14, 0.62, R_OUTER - 0.08);
    throneShape.closePath();

    const throneGeo = new THREE.ExtrudeGeometry(throneShape, {
      depth: 0.13,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 3,
      curveSegments: 24,
    });
    const throneMesh = new THREE.Mesh(throneGeo, this.materials.brass);
    throneMesh.position.z = -0.065;
    throneMesh.castShadow = true;
    group.add(throneMesh);

    // Anello di sospensione (Armilla) + perno del trono
    const shackle = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.032, 14, 28),
      this.materials.brassBright
    );
    shackle.position.set(0, R_OUTER + 0.56, 0);
    shackle.rotation.y = Math.PI / 2;
    group.add(shackle);

    const bail = new THREE.Mesh(
      new THREE.TorusGeometry(0.33, 0.036, 16, 48),
      this.materials.brassBright
    );
    bail.position.set(0, R_OUTER + 0.90, 0);
    bail.castShadow = true;
    group.add(bail);

    this._tagPart(
      group,
      'mater',
      'Mater — Corpo principale con Lembo 24h/360°, Trono (Kursi) e Dorso completo',
      false
    );
    return group;
  }

  /**
   * 2. TIMPANO (Piastra climatica intercambiabile per latitudine)
   */
  _buildTympan() {
    const group = new THREE.Group();

    const { texture, canvas } = createTympanTexture(this.state.latDeg, this.state.cityName, 1536);
    this.tympanTexture = texture;
    this.tympanCanvas = canvas;

    // Corpo del disco del timpano
    const discGeo = new THREE.CylinderGeometry(R_TYMPAN, R_TYMPAN, TYMPAN_THICK, 96);
    discGeo.rotateX(Math.PI / 2);
    const discMesh = new THREE.Mesh(discGeo, this.materials.brassDark);
    discMesh.receiveShadow = true;
    group.add(discMesh);

    // Faccia anteriore incisa dinamicamente
    const faceGeo = new THREE.CircleGeometry(R_TYMPAN - 0.005, 96);
    const faceMesh = new THREE.Mesh(
      faceGeo,
      new THREE.MeshStandardMaterial({
        map: this.tympanTexture,
        metalness: 0.65,
        roughness: 0.36,
        roughnessMap: this.brushedMap,
      })
    );
    faceMesh.position.z = TYMPAN_THICK * 0.5 + 0.002;
    faceMesh.receiveShadow = true;
    group.add(faceMesh);

    // Linguetta di fermo superiore (si incastra sotto il Trono nella Mater)
    const lug = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, TYMPAN_THICK),
      this.materials.brass
    );
    lug.position.set(0, R_TYMPAN + 0.04, 0);
    group.add(lug);

    this._tagPart(
      group,
      'tympan',
      'Timpano — Piastra stereografica con almucantarat, azimut e orizzonte per la latitudine scelta',
      false
    );
    return group;
  }

  /**
   * 3. RETE (Traforo stellare + Anello eccentrico dell'Eclittica + 24 Puntatori reali)
   */
  _buildRete() {
    const group = new THREE.Group();

    const extrudeOpts = {
      depth: RETE_THICK,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 2,
      curveSegments: 72,
    };

    // Anello esterno del Tropico del Capricorno (arco aperto a Nord come negli astrolabi storici)
    const capOuter = R_TYMPAN * R_CAPRICORN;
    const capInner = capOuter - 0.085;
    const capShape = new THREE.Shape();
    capShape.absarc(0, 0, capOuter, 0, Math.PI * 2, false);
    const capHole = new THREE.Path();
    capHole.absarc(0, 0, capInner, 0, Math.PI * 2, true);
    capShape.holes.push(capHole);

    const capRing = new THREE.Mesh(
      new THREE.ExtrudeGeometry(capShape, extrudeOpts),
      this.materials.reteBrass
    );
    capRing.position.z = -RETE_THICK * 0.5;
    capRing.castShadow = true;
    group.add(capRing);

    // Anello eccentrico dell'ECLITTICA (geometria stereografica esatta!)
    const eclR = ECLIPTIC_RADIUS * R_TYMPAN;
    const eclCx = ECLIPTIC_CENTER_X * R_TYMPAN;
    const eclWidth = 0.125;

    const eclShape = new THREE.Shape();
    eclShape.absarc(eclCx, 0, eclR, 0, Math.PI * 2, false);
    const eclHole = new THREE.Path();
    eclHole.absarc(eclCx, 0, eclR - eclWidth, 0, Math.PI * 2, true);
    eclShape.holes.push(eclHole);

    const eclMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(eclShape, extrudeOpts),
      this.materials.brassBright
    );
    eclMesh.position.z = -RETE_THICK * 0.5;
    eclMesh.castShadow = true;
    group.add(eclMesh);

    // 12 tacche dei segni zodiacali sull'anello dell'eclittica
    for (let s = 0; s < 12; s++) {
      const pt = eclipticPointOnRete(s * 30);
      const px = pt.x * R_TYMPAN;
      const py = pt.y * R_TYMPAN;
      const dx = px - eclCx;
      const dy = py;
      const ang = Math.atan2(dy, dx);
      const tick = new THREE.Mesh(
        new THREE.BoxGeometry(eclWidth * 0.95, 0.014, RETE_THICK + 0.018),
        this.materials.brassDark
      );
      tick.position.set(
        eclCx + Math.cos(ang) * (eclR - eclWidth * 0.5),
        Math.sin(ang) * (eclR - eclWidth * 0.5),
        0.002
      );
      tick.rotation.z = ang;
      group.add(tick);
    }

    // Cursore dorato del Sole sull'eclittica (aggiornato dinamicamente con la data)
    this.sunMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 16, 16),
      this.materials.sunJewel
    );
    this.sunMarker.position.z = RETE_THICK * 0.65;
    group.add(this.sunMarker);

    // Mozzo centrale polare della Rete
    const hubShape = new THREE.Shape();
    hubShape.absarc(0, 0, 0.20, 0, Math.PI * 2, false);
    const hubHole = new THREE.Path();
    hubHole.absarc(0, 0, 0.095, 0, Math.PI * 2, true);
    hubShape.holes.push(hubHole);
    const hubMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(hubShape, extrudeOpts),
      this.materials.reteBrass
    );
    hubMesh.position.z = -RETE_THICK * 0.5;
    group.add(hubMesh);

    // Traverse strutturali (asse equinoziale Y e asse solstiziale X, stile traforo classico)
    const barMat = this.materials.reteBrass;
    const makeBridge = (x1, y1, x2, y2, w = 0.055) => {
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 0.02) return;
      const geo = new THREE.BoxGeometry(len, w, RETE_THICK);
      const m = new THREE.Mesh(geo, barMat);
      m.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, 0);
      m.rotation.z = Math.atan2(y2 - y1, x2 - x1);
      m.castShadow = true;
      group.add(m);
    };

    // Ponte orizzontale dal Capricorno sinistro al mozzo e dal mozzo all'eclittica destra
    makeBridge(-capInner, 0, -(eclR - eclCx), 0, 0.055);
    makeBridge(-(eclR - eclCx) + eclWidth, 0, -0.18, 0, 0.05);
    makeBridge(0.18, 0, eclCx + eclR - eclWidth, 0, 0.05);
    // Ponte verticale lungo il coluro equinoziale
    const yEcl = Math.sqrt(Math.max(0, eclR * eclR - eclCx * eclCx));
    makeBridge(0, 0.18, 0, yEcl - eclWidth * 0.6, 0.05);
    makeBridge(0, -0.18, 0, -(yEcl - eclWidth * 0.6), 0.05);
    makeBridge(0, yEcl, 0, capInner, 0.052);
    makeBridge(0, -yEcl, 0, -capInner, 0.052);

    // Arco decorativo dell'Equatore nella parte inferiore/sinistra
    const eqR = R_EQUATOR * R_TYMPAN;
    const eqArcGeo = new THREE.TorusGeometry(eqR, 0.024, 10, 48, Math.PI * 0.95);
    const eqArc = new THREE.Mesh(eqArcGeo, barMat);
    eqArc.rotation.z = Math.PI * 0.52;
    group.add(eqArc);

    // 24 PUNTATORI STELLARI REALI (coordinate stereografiche esatte!)
    this.starMeshes = [];
    for (const star of ASTROLABE_STARS) {
      const pos = starRetePosition(star.raH, star.dec);
      if (pos.r > 0.96 || pos.r < 0.14) continue;

      const tipX = pos.x * R_TYMPAN;
      const tipY = pos.y * R_TYMPAN;

      // Sceglie il punto di ancoraggio più vicino tra anello eclittica, anello Capricorno e mozzo
      const dToEclCenter = Math.hypot(tipX - eclCx, tipY);
      const distEcl = Math.abs(dToEclCenter - (eclR - eclWidth * 0.5));
      const distCap = Math.abs(Math.hypot(tipX, tipY) - capInner);
      const distHub = Math.abs(Math.hypot(tipX, tipY) - 0.18);

      let baseX, baseY;
      if (distEcl <= distCap && distEcl <= distHub) {
        const a = Math.atan2(tipY, tipX - eclCx);
        const anchorR = dToEclCenter < eclR - eclWidth * 0.5 ? eclR - eclWidth : eclR;
        baseX = eclCx + Math.cos(a) * anchorR;
        baseY = Math.sin(a) * anchorR;
      } else if (distCap <= distHub) {
        const a = Math.atan2(tipY, tipX);
        baseX = Math.cos(a) * capInner;
        baseY = Math.sin(a) * capInner;
      } else {
        const a = Math.atan2(tipY, tipX);
        baseX = Math.cos(a) * 0.18;
        baseY = Math.sin(a) * 0.18;
      }

      const len = Math.hypot(tipX - baseX, tipY - baseY);
      if (len > 0.04) {
        // Lama a fiamma affusolata dalla base fino alla punta esatta della stella
        const flameShape = new THREE.Shape();
        flameShape.moveTo(0, -0.026);
        flameShape.quadraticCurveTo(len * 0.45, -0.022, len, 0);
        flameShape.quadraticCurveTo(len * 0.45, 0.028, 0, 0.026);
        flameShape.closePath();

        const flameGeo = new THREE.ExtrudeGeometry(flameShape, {
          depth: RETE_THICK * 0.72,
          bevelEnabled: true,
          bevelThickness: 0.005,
          bevelSize: 0.004,
          bevelSegments: 1,
        });
        const flame = new THREE.Mesh(flameGeo, this.materials.brassBright);
        flame.position.set(baseX, baseY, -RETE_THICK * 0.36);
        flame.rotation.z = Math.atan2(tipY - baseY, tipX - baseX);
        flame.castShadow = true;
        group.add(flame);
      }

      // Gemma luminosa sulla punta esatta della stella
      const jewelSize = star.mag < 0.5 ? 0.036 : star.mag < 1.5 ? 0.029 : 0.024;
      const jewel = new THREE.Mesh(
        new THREE.OctahedronGeometry(jewelSize, 0),
        this.materials.starJewel
      );
      jewel.position.set(tipX, tipY, RETE_THICK * 0.55);
      jewel.userData.star = star;
      group.add(jewel);
      this.starMeshes.push(jewel);
    }

    // Tagga tutta la Rete come trascinabile in 3D
    this._tagPart(
      group,
      'rete',
      'Rete — Mappa stellare traforata con anello dell’Eclittica e 24 stelle reali (trascina per ruotare)',
      true
    );

    // Override del label sulle singole gemme stellari per ispezione stella
    for (const jewel of this.starMeshes) {
      const s = jewel.userData.star;
      jewel.userData.label = `Stella: ${s.name} (${s.constellation}) · Mag ${s.mag.toFixed(2)} · RA ${s.raH.toFixed(2)}h, Dec ${s.dec.toFixed(1)}°`;
    }

    // Tratteggio 3D delle principali costellazioni (coordinate J2000 proiettate in stereografica sulla Rete)
    const segPositions = [];
    const constZ = RETE_THICK * 0.56;
    for (const c of CONSTELLATION_LINES) {
      for (const poly of c.polylines) {
        for (let i = 0; i < poly.length - 1; i++) {
          const p1 = starRetePosition(poly[i][0], poly[i][1]);
          const p2 = starRetePosition(poly[i + 1][0], poly[i + 1][1]);
          if (p1.r <= 0.99 && p2.r <= 0.99) {
            segPositions.push(
              p1.x * R_TYMPAN, p1.y * R_TYMPAN, constZ,
              p2.x * R_TYMPAN, p2.y * R_TYMPAN, constZ
            );
          }
        }
      }
    }
    const constGeo = new THREE.BufferGeometry();
    constGeo.setAttribute('position', new THREE.Float32BufferAttribute(segPositions, 3));
    this.constellationLines = new THREE.LineSegments(
      constGeo,
      new THREE.LineDashedMaterial({
        color: 0x3b82f6,
        dashSize: 0.055,
        gapSize: 0.04,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.constellationLines.computeLineDistances();
    group.add(this.constellationLines);

    return group;
  }

  /**
   * 4. REGOLO / OSTENSORE (lancetta frontale indipendente con scala di declinazione)
   */
  _buildRule() {
    const group = new THREE.Group();

    const halfLen = R_OUTER - 0.04;
    // Forma counter-changed classica: il bordo fiduciale passa esattamente per y = 0 (centro)
    const shape = new THREE.Shape();
    shape.moveTo(-halfLen, 0);
    shape.lineTo(-halfLen + 0.14, 0.068);
    shape.lineTo(-0.18, 0.075);
    shape.absarc(0, 0, 0.19, Math.PI * 0.85, Math.PI * 0.15, true);
    shape.lineTo(halfLen - 0.14, 0.068);
    shape.lineTo(halfLen, 0);
    shape.lineTo(0.18, 0);
    shape.absarc(0, 0, 0.19, 0, -Math.PI, true);
    shape.lineTo(-halfLen, 0);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: RULE_THICK,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    const mesh = new THREE.Mesh(geo, this.materials.ruleBrass);
    mesh.position.z = -RULE_THICK * 0.5;
    mesh.castShadow = true;
    group.add(mesh);

    // Tacche incise sul regolo (riferimento declinazione)
    for (let i = -8; i <= 8; i++) {
      if (Math.abs(i) < 2) continue;
      const tick = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, 0.04, RULE_THICK + 0.014),
        this.materials.brassDark
      );
      tick.position.set(i * 0.24, 0.025, 0.002);
      group.add(tick);
    }

    this._tagPart(
      group,
      'rule',
      'Regolo (Ostensore) — Indice frontale per leggere ora solare sul Lembo e declinazione (trascina per ruotare)',
      true
    );
    return group;
  }

  /**
   * 5. ALIDADA (barra di mira posteriore con 2 pinnule verticali forate)
   */
  _buildAlidade() {
    const group = new THREE.Group();

    const halfLen = R_OUTER - 0.05;
    const shape = new THREE.Shape();
    shape.moveTo(-halfLen, 0);
    shape.lineTo(-halfLen + 0.18, 0.09);
    shape.lineTo(-0.20, 0.095);
    shape.absarc(0, 0, 0.22, Math.PI * 0.85, Math.PI * 0.15, true);
    shape.lineTo(halfLen - 0.18, 0.09);
    shape.lineTo(halfLen, 0);
    shape.lineTo(halfLen - 0.18, -0.09);
    shape.lineTo(0.20, -0.095);
    shape.absarc(0, 0, 0.22, -Math.PI * 0.15, -Math.PI * 0.85, true);
    shape.lineTo(-halfLen + 0.18, -0.09);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: ALIDADE_THICK,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    const bar = new THREE.Mesh(geo, this.materials.alidadeBrass);
    bar.position.z = -ALIDADE_THICK * 0.5;
    bar.castShadow = true;
    group.add(bar);

    // Due pinnule di mira (alette verticali sporgenti verso -Z con foro di traguardo)
    const vaneOffsets = [-1.42, 1.42];
    for (const vx of vaneOffsets) {
      const vaneGroup = new THREE.Group();
      vaneGroup.position.set(vx, 0, -ALIDADE_THICK * 0.5);

      const vaneShape = new THREE.Shape();
      vaneShape.moveTo(-0.085, 0);
      vaneShape.lineTo(0.085, 0);
      vaneShape.lineTo(0.07, 0.42);
      vaneShape.lineTo(-0.07, 0.42);
      vaneShape.closePath();

      // Foro di mira (pinhole per il Sole)
      const pinhole = new THREE.Path();
      pinhole.absarc(0, 0.24, 0.024, 0, Math.PI * 2, true);
      vaneShape.holes.push(pinhole);

      const cleanVaneGeo = new THREE.ExtrudeGeometry(vaneShape, {
        depth: 0.034,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 1,
      });
      // vaneShape è nel piano XY con altezza lungo +Y -> ruotiamo X di -90° (Y -> -Z), poi Z di 90°
      cleanVaneGeo.rotateX(-Math.PI / 2);
      cleanVaneGeo.rotateZ(Math.PI / 2);

      const vaneMesh = new THREE.Mesh(cleanVaneGeo, this.materials.brassBright);
      vaneMesh.position.x = -0.017;
      vaneMesh.castShadow = true;
      vaneGroup.add(vaneMesh);
      group.add(vaneGroup);
    }

    // Raggio di traguardo ottico che passa attraverso i fori delle due pinnule
    const sightZ = -ALIDADE_THICK * 0.5 - 0.24;
    const beamGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-1.42, 0, sightZ),
      new THREE.Vector3(5.2, 0, sightZ),
    ]);
    this.sightingBeamMat = new THREE.LineDashedMaterial({
      color: 0xe6c16c,
      dashSize: 0.09,
      gapSize: 0.06,
      transparent: true,
      opacity: 0.58,
    });
    this.sightingBeam = new THREE.Line(beamGeo, this.sightingBeamMat);
    this.sightingBeam.computeLineDistances();
    group.add(this.sightingBeam);

    this._tagPart(
      group,
      'alidade',
      'Alidada — Barra di mira posteriore con pinnule forate per misurare l’altezza del Sole o delle stelle (trascina per ruotare)',
      true
    );
    return group;
  }

  /**
   * 7. STELLA DI TRAGUARDO 3D (stella esterna mirata attraverso le pinnule dell'Alidada)
   */
  _buildSightingStar() {
    const group = new THREE.Group();

    // Stella 3D a punte (due ottaedri intrecciati + raggi sottili per sagoma stellare)
    this.sightingStarMat = new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffc83d,
      emissiveIntensity: 1.15,
      metalness: 0.2,
      roughness: 0.12,
    });

    const coreA = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), this.sightingStarMat);
    const coreB = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), this.sightingStarMat);
    coreB.rotation.set(Math.PI / 4, Math.PI / 4, 0);
    group.add(coreA, coreB);

    // 3 assi di raggi stellari appuntiti
    const spikeGeo = new THREE.ConeGeometry(0.032, 0.42, 6);
    const spikeAxes = [
      [0, 0, 0],
      [0, 0, Math.PI],
      [0, 0, Math.PI / 2],
      [0, 0, -Math.PI / 2],
      [Math.PI / 2, 0, 0],
      [-Math.PI / 2, 0, 0],
    ];
    for (const [rx, ry, rz] of spikeAxes) {
      const spike = new THREE.Mesh(spikeGeo, this.sightingStarMat);
      spike.rotation.set(rx, ry, rz);
      spike.translateY(0.16);
      group.add(spike);
    }

    // Alone luminoso morbido attorno alla stella
    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 128;
    haloCanvas.height = 128;
    const hctx = haloCanvas.getContext('2d');
    const hgrad = hctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    hgrad.addColorStop(0, 'rgba(255, 245, 200, 0.95)');
    hgrad.addColorStop(0.35, 'rgba(255, 210, 95, 0.48)');
    hgrad.addColorStop(1, 'rgba(255, 200, 80, 0.0)');
    hctx.fillStyle = hgrad;
    hctx.fillRect(0, 0, 128, 128);
    const haloTex = new THREE.CanvasTexture(haloCanvas);
    haloTex.colorSpace = THREE.SRGBColorSpace;

    this.sightingHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: haloTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.sightingHalo.scale.set(0.95, 0.95, 1);
    group.add(this.sightingHalo);

    this._tagPart(
      group,
      'sightingStar',
      'Stella di traguardo — Astro di riferimento da mirare attraverso i fori delle pinnule dell’Alidada',
      false
    );
    return group;
  }

  /**
   * Aggiorna altezza e nome della stella 3D di traguardo.
   */
  setSightingStar(altDeg, name = 'Stella di traguardo') {
    const clamped = Math.max(-25, Math.min(90, altDeg));
    this.state.targetStarAltDeg = clamped;
    this.state.targetStarName = name;
    if (this.sightingStarGroup) {
      const status = clamped >= 0 ? `Altezza ${clamped.toFixed(1)}°` : `Sotto l’orizzonte (${clamped.toFixed(1)}°)`;
      this.sightingStarGroup.traverse((c) => {
        if (c.isMesh) {
          c.userData.label = `Astro di traguardo: ${name} · ${status}`;
        }
      });
    }
  }

  /**
   * 8. SCENARIO 3D TORRE / EDIFICIO (per misura topografica con Quadrato delle Ombre)
   */
  _buildTowerScenario() {
    const group = new THREE.Group();

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0xb99d7a,
      roughness: 0.82,
      metalness: 0.08,
    });
    const brickMat = new THREE.MeshStandardMaterial({
      color: 0x9c5a3c,
      roughness: 0.78,
      metalness: 0.06,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x7c3626,
      roughness: 0.72,
      metalness: 0.12,
    });
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x3b4939,
      roughness: 0.92,
      metalness: 0.02,
      transparent: true,
      opacity: 0.78,
    });

    // Terreno stilizzato (piastra orizzontale)
    this.towerGround = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.06, 1.3), groundMat);
    group.add(this.towerGround);

    // Linea orizzontale di riferimento dell'occhio (0°)
    const horizGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(4.3, 0, 0),
    ]);
    this.towerEyeLine = new THREE.Line(
      horizGeo,
      new THREE.LineDashedMaterial({
        color: 0x94a3b8,
        dashSize: 0.10,
        gapSize: 0.07,
        transparent: true,
        opacity: 0.65,
      })
    );
    this.towerEyeLine.computeLineDistances();
    group.add(this.towerEyeLine);

    // Corpo della torre (scalato dinamicamente su Y)
    this.towerBodyGroup = new THREE.Group();
    this.towerShaft = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.0, 0.62), brickMat);
    this.towerShaft.position.y = 0.5;
    this.towerShaft.castShadow = true;
    this.towerBodyGroup.add(this.towerShaft);

    // Basamento in pietra
    this.towerBase = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.76), stoneMat);
    this.towerBase.position.y = 0.09;
    this.towerBodyGroup.add(this.towerBase);

    // Cella campanaria / merlatura e cuspide superiore
    this.towerCrownGroup = new THREE.Group();
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.09, 0.74), stoneMat);
    this.towerCrownGroup.add(cornice);

    const belfry = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.54), stoneMat);
    belfry.position.y = 0.21;
    this.towerCrownGroup.add(belfry);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.52, 4), roofMat);
    spire.rotation.y = Math.PI / 4;
    spire.position.y = 0.64;
    this.towerCrownGroup.add(spire);

    // Pinnacolo / bersaglio luminoso esattamente sulla cima da traguardare
    this.towerTipMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.1,
      metalness: 0.3,
      roughness: 0.2,
    });
    this.towerTipBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 16), this.towerTipMat);
    this.towerTipBeacon.position.y = 0.90;
    this.towerCrownGroup.add(this.towerTipBeacon);

    this.towerBodyGroup.add(this.towerCrownGroup);
    group.add(this.towerBodyGroup);

    this._tagPart(
      group,
      'tower',
      'Edificio di misura — Mira la sfera sulla cima attraverso le pinnule dell’Alidada per calcolarne l’altezza con il Quadrato delle Ombre',
      false
    );
    return group;
  }

  setTowerMode(enabled, towerHeightM = 32, towerDistM = 45, eyeHeightM = 1.65) {
    this.state.towerMode = enabled;
    this.state.towerHeightM = towerHeightM;
    this.state.towerDistM = towerDistM;
    this.state.eyeHeightM = eyeHeightM;

    if (this.towerGroup) this.towerGroup.visible = enabled;
    if (this.sightingStarGroup) this.sightingStarGroup.visible = !enabled;

    if (enabled) {
      this._updateTowerGeometry();
    }
  }

  _updateTowerGeometry() {
    const H = Math.max(4, this.state.towerHeightM);
    const D = Math.max(8, this.state.towerDistM);
    const h0 = Math.max(0, this.state.eyeHeightM);

    const alphaRad = Math.atan2(H - h0, D);
    this.state.towerTargetAltDeg = (alphaRad * 180) / Math.PI;

    const xTower = 3.55;
    const scalePerMeter = xTower / D;
    const yBase = -Math.min(0.65, h0 * scalePerMeter);
    const yTop = Math.min(4.8, Math.max(0.45, xTower * Math.tan(alphaRad)));
    const totalSceneH = yTop - yBase;

    // La corona (cornice + cella + cuspide + beacon) è alta 0.90 unità
    const crownH = 0.90;
    const shaftH = Math.max(0.25, totalSceneH - crownH);

    this.towerGround.position.set(1.3, yBase - 0.03, 0);
    this.towerBodyGroup.position.set(xTower, yBase, 0);
    this.towerShaft.scale.y = shaftH;
    this.towerShaft.position.y = shaftH * 0.5;
    this.towerCrownGroup.position.y = shaftH;
  }

  /**
   * 6. PERNO CENTRALE (Al-Qutb) e CAVALLINO / ZEPPA (Al-Faras)
   */
  _buildPinAndHorse() {
    const pinGroup = new THREE.Group();

    // Asta cilindrica del perno centrale
    const shaftGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.56, 24);
    shaftGeo.rotateX(Math.PI / 2);
    const shaft = new THREE.Mesh(shaftGeo, this.materials.pinBronze);
    shaft.castShadow = true;
    pinGroup.add(shaft);

    // Testa posteriore del perno (sul dorso)
    const headGeo = new THREE.CylinderGeometry(0.145, 0.135, 0.055, 24);
    headGeo.rotateX(Math.PI / 2);
    const head = new THREE.Mesh(headGeo, this.materials.brassBright);
    head.position.z = -0.26;
    pinGroup.add(head);

    this._tagPart(
      pinGroup,
      'pin',
      'Perno centrale (Al-Qutb) — Asse del Polo Nord celeste che tiene uniti tutti i dischi',
      false
    );

    // Cavallino / Zeppa (Al-Faras) che blocca il perno sul fronte
    const horseGroup = new THREE.Group();
    const horseShape = new THREE.Shape();
    horseShape.moveTo(-0.22, -0.032);
    horseShape.lineTo(0.16, -0.012);
    horseShape.lineTo(0.24, 0.035);
    horseShape.lineTo(0.16, 0.09);
    horseShape.lineTo(0.06, 0.055);
    horseShape.lineTo(-0.14, 0.052);
    horseShape.lineTo(-0.22, 0.02);
    horseShape.closePath();

    const horseGeo = new THREE.ExtrudeGeometry(horseShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    const horseMesh = new THREE.Mesh(horseGeo, this.materials.brassBright);
    horseMesh.position.z = -0.018;
    horseMesh.castShadow = true;
    horseGroup.add(horseMesh);

    this._tagPart(
      horseGroup,
      'horse',
      'Cavallino (Al-Faras) — Zeppa estraibile a forma di cavallino che serra l’astrolabio',
      false
    );

    return { pinGroup, horseGroup };
  }

  /**
   * Aggiorna il Timpano per una nuova latitudine.
   */
  updateTympan(latDeg, cityName = '') {
    this.state.latDeg = latDeg;
    this.state.cityName = cityName;
    drawTympanCanvas(this.tympanCanvas, latDeg, cityName);
    this.tympanTexture.needsUpdate = true;
  }

  /**
   * Aggiorna la posizione del cursore del Sole sull'anello dell'eclittica della Rete.
   */
  updateSunMarker(eclLonDeg) {
    this.state.sunEclLonDeg = eclLonDeg;
    if (!this.sunMarker) return;
    const pt = eclipticPointOnRete(eclLonDeg);
    this.sunMarker.position.set(pt.x * R_TYMPAN, pt.y * R_TYMPAN, RETE_THICK * 0.65);
  }

  setReteAngle(rad, immediate = false) {
    this.state.reteAngle = rad;
    if (immediate) this.current.reteAngle = rad;
  }

  setRuleAngle(rad, immediate = false) {
    this.state.ruleAngle = rad;
    if (immediate) this.current.ruleAngle = rad;
  }

  setAlidadeAngle(rad, immediate = false) {
    this.state.alidadeAngle = rad;
    if (immediate) this.current.alidadeAngle = rad;
  }

  setExplode(amount) {
    this.state.explode = Math.max(0, Math.min(1, amount));
  }

  setFlip(isBack) {
    this.state.flipTarget = isBack ? Math.PI : 0;
  }

  setTheme(themeName) {
    if (!this.bgStars) return;
    if (themeName === 'celeste') {
      this.bgStars.material.opacity = 0.72;
      this.renderer.toneMappingExposure = 1.15;
    } else if (themeName === 'noce') {
      this.bgStars.material.opacity = 0.35;
      this.renderer.toneMappingExposure = 1.12;
    } else {
      // Pergamena Veneta (tema chiaro)
      this.bgStars.material.opacity = 0.0;
      this.renderer.toneMappingExposure = 1.04;
    }
  }

  setPartVisibility(key, visible) {
    this.visibility[key] = visible;
    if (key === 'mater') this.materGroup.visible = visible;
    if (key === 'tympan') this.tympanGroup.visible = visible;
    if (key === 'rete') this.reteGroup.visible = visible;
    if (key === 'rule') this.ruleGroup.visible = visible;
    if (key === 'alidade') this.alidadeGroup.visible = visible;
    if (key === 'pinHorse') {
      this.pinGroup.visible = visible;
      this.horseGroup.visible = visible;
    }
    if (key === 'constellations' && this.constellationLines) {
      this.constellationLines.visible = visible;
    }
  }

  setCameraPreset(name) {
    const preset = CAMERA_PRESETS[name];
    if (!preset) return;
    if (name === 'front') this.setFlip(false);
    if (name === 'back' || name === 'tower') this.setFlip(true);

    this.cameraLerp = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...preset.pos),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...preset.target),
      t: 0,
    };
  }

  /**
   * Interazione diretta 3D: raycasting per hover, selezione e rotazione tramite drag.
   */
  _initEvents() {
    const dom = this.renderer.domElement;

    this._onPointerDown = (e) => {
      if (e.button !== 0) return;
      this._updatePointerNDC(e);
      const hit = this._pickInteractive();
      if (!hit) return;

      const { partId, draggable, label, star } = hit.object.userData;
      this.drag.moved = false;

      if (draggable && (partId === 'rete' || partId === 'rule' || partId === 'alidade')) {
        // Crea piano di rotazione nel sistema mondo coincidente con il piano XY dello strumento
        const normal = new THREE.Vector3(0, 0, 1)
          .applyQuaternion(this.instrumentRoot.quaternion)
          .normalize();
        const origin = new THREE.Vector3();
        const partGroup = this._getGroupByPartId(partId);
        partGroup.getWorldPosition(origin);

        this.drag.plane.setFromNormalAndCoplanarPoint(normal, origin);
        const startAng = this._pointerAngleOnInstrumentPlane();
        if (startAng !== null) {
          this.drag.active = true;
          this.drag.part = partId;
          this.drag.startPointerAngle = startAng;
          this.drag.startPartAngle =
            partId === 'rete'
              ? this.state.reteAngle
              : partId === 'rule'
                ? this.state.ruleAngle
                : this.state.alidadeAngle;
          this.controls.enabled = false;
          dom.style.cursor = 'grabbing';
          if (dom.setPointerCapture) dom.setPointerCapture(e.pointerId);
        }
      }

      if (this.callbacks.onSelectPart) {
        this.callbacks.onSelectPart({ partId, label, star: star || null });
      }
    };

    this._onPointerMove = (e) => {
      this._updatePointerNDC(e);

      if (this.drag.active) {
        const ang = this._pointerAngleOnInstrumentPlane();
        if (ang !== null) {
          let delta = ang - this.drag.startPointerAngle;
          // Gestisce il wrap-around +/-PI
          if (delta > Math.PI) delta -= Math.PI * 2;
          if (delta < -Math.PI) delta += Math.PI * 2;

          if (Math.abs(delta) > 0.005) this.drag.moved = true;

          const newAngle = this.drag.startPartAngle + delta;
          if (this.drag.part === 'rete') {
            this.setReteAngle(newAngle, true);
          } else if (this.drag.part === 'rule') {
            this.setRuleAngle(newAngle, true);
          } else if (this.drag.part === 'alidade') {
            this.setAlidadeAngle(newAngle, true);
          }

          if (this.callbacks.onComponentDrag) {
            this.callbacks.onComponentDrag(this.drag.part, newAngle);
          }
        }
        return;
      }

      // Hover feedback
      const hit = this._pickInteractive();
      if (hit) {
        const { partId, draggable, label, star } = hit.object.userData;
        dom.style.cursor = draggable ? 'grab' : 'pointer';
        if (this.hoveredPart !== label) {
          this.hoveredPart = label;
          if (this.callbacks.onHoverPart) {
            this.callbacks.onHoverPart({ partId, label, draggable, star: star || null });
          }
        }
      } else {
        dom.style.cursor = 'default';
        if (this.hoveredPart !== null) {
          this.hoveredPart = null;
          if (this.callbacks.onHoverPart) this.callbacks.onHoverPart(null);
        }
      }
    };

    this._onPointerUp = (e) => {
      if (this.drag.active) {
        this.drag.active = false;
        this.drag.part = null;
        this.controls.enabled = true;
        dom.style.cursor = 'grab';
        if (dom.releasePointerCapture && e.pointerId !== undefined) {
          try {
            dom.releasePointerCapture(e.pointerId);
          } catch (_) {
            // ignore
          }
        }
      }
    };

    this._onResize = () => {
      const w = this.container.clientWidth || 800;
      const h = this.container.clientHeight || 600;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    dom.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('resize', this._onResize);
  }

  _getGroupByPartId(partId) {
    if (partId === 'rete') return this.reteGroup;
    if (partId === 'rule') return this.ruleGroup;
    if (partId === 'alidade') return this.alidadeGroup;
    return this.materGroup;
  }

  _updatePointerNDC(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  _pickInteractive() {
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const visibleTargets = this.interactiveMeshes.filter((m) => {
      let cur = m;
      while (cur) {
        if (!cur.visible) return false;
        cur = cur.parent;
      }
      return true;
    });
    const hits = this.raycaster.intersectObjects(visibleTargets, false);
    return hits.length > 0 ? hits[0] : null;
  }

  _pointerAngleOnInstrumentPlane() {
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hitPoint = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.drag.plane, hitPoint)) return null;
    // Converte nel sistema locale di instrumentRoot per avere sempre l'angolo nel piano XY
    const localPt = this.instrumentRoot.worldToLocal(hitPoint.clone());
    return Math.atan2(localPt.y, localPt.x);
  }

  _applyExplodeAndAngles(immediate = false) {
    const k = immediate ? 1 : 0.14;
    this.current.reteAngle += (this.state.reteAngle - this.current.reteAngle) * k;
    this.current.ruleAngle += (this.state.ruleAngle - this.current.ruleAngle) * k;
    this.current.alidadeAngle += (this.state.alidadeAngle - this.current.alidadeAngle) * k;
    this.current.explode += (this.state.explode - this.current.explode) * k;
    this.current.flipY += (this.state.flipTarget - this.current.flipY) * 0.12;

    const e = this.current.explode;

    this.instrumentRoot.rotation.y = this.current.flipY;

    this.materGroup.position.z = Z_ASSEMBLED.mater + Z_EXPLODE_DELTA.mater * e;
    this.tympanGroup.position.z = Z_ASSEMBLED.tympan + Z_EXPLODE_DELTA.tympan * e;
    this.reteGroup.position.z = Z_ASSEMBLED.rete + Z_EXPLODE_DELTA.rete * e;
    this.ruleGroup.position.z = Z_ASSEMBLED.rule + Z_EXPLODE_DELTA.rule * e;
    this.pinGroup.position.z = Z_ASSEMBLED.pin + Z_EXPLODE_DELTA.pin * e;
    this.horseGroup.position.z = Z_ASSEMBLED.horse + Z_EXPLODE_DELTA.horse * e;
    this.horseGroup.position.x = 0.24 * e; // il cavallino si sfila leggermente di lato
    this.alidadeGroup.position.z = Z_ASSEMBLED.alidade + Z_EXPLODE_DELTA.alidade * e;

    this.reteGroup.rotation.z = this.current.reteAngle;
    this.ruleGroup.rotation.z = this.current.ruleAngle;
    this.alidadeGroup.rotation.z = this.current.alidadeAngle;

    this.explodeAxisLine.material.opacity = e > 0.03 ? Math.min(0.65, e * 0.8) : 0;

    // Posiziona la stella di traguardo 3D o la torre sul piano delle pinnule dell'Alidada
    const sightZ = this.alidadeGroup.position.z - ALIDADE_THICK * 0.5 - 0.24;
    let alidadeDeg = Math.abs(((this.current.alidadeAngle * 180) / Math.PI) % 180);
    if (alidadeDeg > 90) alidadeDeg = 180 - alidadeDeg;

    if (this.towerGroup && this.state.towerMode) {
      this.towerGroup.position.z = sightZ;
      const alignedTower = Math.abs(alidadeDeg - this.state.towerTargetAltDeg) < 1.2;
      if (this.sightingBeamMat) {
        this.sightingBeamMat.color.setHex(alignedTower ? 0x22c55e : 0xe6c16c);
        this.sightingBeamMat.opacity = alignedTower ? 0.95 : 0.62;
      }
      if (this.towerTipMat) {
        this.towerTipMat.color.setHex(alignedTower ? 0x86efac : 0xfef08a);
        this.towerTipMat.emissive.setHex(alignedTower ? 0x16a34a : 0xf59e0b);
        this.towerTipMat.emissiveIntensity = alignedTower ? 2.0 : 1.0;
      }
    } else if (this.sightingStarGroup) {
      const targetRad = (this.state.targetStarAltDeg * Math.PI) / 180;
      const starDist = 3.45;
      this.sightingStarGroup.position.set(
        Math.cos(targetRad) * starDist,
        Math.sin(targetRad) * starDist,
        sightZ
      );

      // Verifica allineamento Alidada <-> Astro (entro ±1.5°, solo se sopra l'orizzonte)
      const aboveHorizon = this.state.targetStarAltDeg >= -0.5;
      const aligned = aboveHorizon && Math.abs(alidadeDeg - Math.max(0, this.state.targetStarAltDeg)) < 1.5;

      if (this.sightingBeamMat) {
        this.sightingBeamMat.color.setHex(aligned ? 0x22c55e : 0xe6c16c);
        this.sightingBeamMat.opacity = aligned ? 0.92 : 0.48;
      }
      if (this.sightingStarMat) {
        this.sightingStarMat.color.setHex(aboveHorizon ? 0xfff3c4 : 0x64748b);
        this.sightingStarMat.emissive.setHex(aboveHorizon ? 0xffc83d : 0x334155);
        this.sightingStarMat.emissiveIntensity = !aboveHorizon ? 0.25 : aligned ? 1.7 : 1.05;
      }
      if (this.sightingHalo) {
        this.sightingHalo.material.opacity = aboveHorizon ? 1.0 : 0.22;
      }
    }
  }

  _animate() {
    this._rafId = requestAnimationFrame(this._animate);
    const dt = Math.min(this._clock.getDelta(), 0.05);

    this._applyExplodeAndAngles(false);

    if (this.sightingStarGroup) {
      this.sightingStarGroup.rotation.z += dt * 0.65;
      this.sightingStarGroup.rotation.y += dt * 0.45;
    }

    if (this.cameraLerp) {
      this.cameraLerp.t = Math.min(1, this.cameraLerp.t + dt * 2.4);
      const s = this.cameraLerp.t;
      const ease = s < 0.5 ? 2 * s * s : 1 - Math.pow(-2 * s + 2, 2) / 2;
      this.camera.position.lerpVectors(this.cameraLerp.startPos, this.cameraLerp.endPos, ease);
      this.controls.target.lerpVectors(this.cameraLerp.startTarget, this.cameraLerp.endTarget, ease);
      if (this.cameraLerp.t >= 1) this.cameraLerp = null;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this._rafId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('resize', this._onResize);
    this.controls.dispose();
    this.renderer.dispose();
  }
}
