import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { animateHeroRig, createHeroRig, HeroRig, StudioAnimMode } from './characterModel';
import {
  createAsphaltTexture,
  createContactShadowTexture,
  createPbrMaterialTextures,
  createRealisticSkyTexture,
  createRenderer,
  detectSoftwareWebGL,
} from './threeUtils';
import {
  cancelScheduledFrame,
  createFrameScheduleHandle,
  getGlobalTargetFps,
  recordRenderedFrame,
  scheduleHighFpsFrame,
  type TargetFpsOption,
} from './frameScheduler';
import { CharacterCustomization, FacialExpression } from './types';

export type StudioCameraFocus = 'full' | 'front' | 'side' | 'back' | 'turntable' | 'face' | 'upper' | 'boots';
export type StudioLightingPreset = 'rift' | 'studio' | 'white' | 'sunset' | 'neon' | 'palace' | 'cybercity' | 'warzone' | 'banzero' | 'hiphop';

export interface LobbySceneState {
  skinId: string;
  pantsId?: string;
  pickaxeId: string;
  backblingId: string;
  gliderId: string;
  wrapId: string;
  emote: string | null;
  partySkins: string[];
  maxPartySlots?: number;
  focusShowcase: boolean;
  showcaseSide?: 'left' | 'right';
  custom?: CharacterCustomization;
  cameraFocus?: StudioCameraFocus;
  lightingPreset?: StudioLightingPreset;
  studioAnim?: StudioAnimMode;
  expression?: FacialExpression;
}

export class LobbyStageController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private frameHandle = createFrameScheduleHandle();
  private disposed = false;
  private paused = false;
  private startTime = performance.now();
  private lastFrameMs = performance.now();
  private avgFrameMs = 6;
  private adaptiveResMult = 1;
  private adaptiveCheckAccum = 0;
  private targetFps: TargetFpsOption = getGlobalTargetFps();
  private resolutionScale = 1;
  private lobby8kMode = true;
  private lastAppliedDpr = 0;

  private heroRig: HeroRig | null = null;
  private heroPivot = new THREE.Group();
  private partyRigs: HeroRig[] = [];
  private partyPivots: THREE.Group[] = [];
  private partyPads: THREE.Group[] = [];
  private radarDish: THREE.Group | null = null;
  private riftGroup: THREE.Group | null = null;
  private riftLight: THREE.PointLight | null = null;
  private timePalaceGroup: THREE.Group | null = null;
  private palaceRings: THREE.Mesh[] = [];
  private palaceObelisks: THREE.Mesh[] = [];
  private cyberCityGroup: THREE.Group | null = null;
  private cyberCityRings: THREE.Mesh[] = [];
  private cyberCityCubes: THREE.Mesh[] = [];
  private warzoneGroup: THREE.Group | null = null;
  private warzoneRings: THREE.Mesh[] = [];
  private warzoneEmbers: THREE.Mesh[] = [];
  private banzeroGroup: THREE.Group | null = null;
  private banzeroRings: THREE.Mesh[] = [];
  private banzeroCubes: THREE.Mesh[] = [];
  private hiphopGroup: THREE.Group | null = null;
  private hiphopRings: THREE.Mesh[] = [];
  private hiphopWoofers: THREE.Mesh[] = [];
  private hiphopEqBars: THREE.Mesh[] = [];
  private heroRebuildAt = performance.now();
  private hemiLight!: THREE.HemisphereLight;
  private sunKeyLight!: THREE.DirectionalLight;
  private coolFillLight!: THREE.DirectionalLight;
  private rimLightA!: THREE.DirectionalLight;
  private skyDomeMesh!: THREE.Mesh;
  private dustPoints: THREE.Points;

  private targetYaw = 0.22;
  private currentYaw = 0.22;
  private dragging = false;
  private lastX = 0;
  private currentState: LobbySceneState;
  private camZCurrent = 5.25;
  private camYCurrent = 1.78;
  private camXCurrent = 0;
  private lookYCurrent = 1.12;
  private zoomOffset = 0;
  private frameCounter = 0;
  private shadowUpdateAccum = 0;

  private onResizeBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: () => void;
  private onWheelBound: (e: WheelEvent) => void;

  constructor(container: HTMLElement, initialState: LobbySceneState) {
    this.container = container;
    this.currentState = initialState;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = createRenderer(container, this.isSoftwareGl, 1, 2.5);
    this.renderer.toneMappingExposure = 1.15;
    const maxAniso = Math.min(16, this.renderer.capabilities.getMaxAnisotropy?.() || 8);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c1124');
    this.scene.fog = new THREE.FogExp2('#151d38', 0.017);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
    (this.scene as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = 1.22;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      140,
    );
    this.camera.position.set(0, 1.78, 5.25);
    this.camera.lookAt(0, 1.12, 0);

    // Season 2: Reality Reborn Cinematic 3-Point + Soft Studio Lighting
    this.hemiLight = new THREE.HemisphereLight('#a5dcff', '#1b142d', 1.1);
    this.scene.add(this.hemiLight);

    this.sunKeyLight = new THREE.DirectionalLight('#f0f8ff', 2.45);
    this.sunKeyLight.position.set(6.2, 6.6, 6.4);
    this.sunKeyLight.castShadow = !this.isSoftwareGl;
    const smLobbyRes = this.isSoftwareGl ? 512 : 2048;
    this.sunKeyLight.shadow.mapSize.set(smLobbyRes, smLobbyRes);
    this.sunKeyLight.shadow.camera.near = 1;
    this.sunKeyLight.shadow.camera.far = 24;
    this.sunKeyLight.shadow.camera.left = -5.5;
    this.sunKeyLight.shadow.camera.right = 5.5;
    this.sunKeyLight.shadow.camera.top = 5.5;
    this.sunKeyLight.shadow.camera.bottom = -5.5;
    this.sunKeyLight.shadow.bias = -0.0003;
    this.sunKeyLight.shadow.normalBias = 0.014;
    this.sunKeyLight.shadow.radius = 2.4;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.scene.add(this.sunKeyLight);

    this.coolFillLight = new THREE.DirectionalLight('#38bdf8', 1.25);
    this.coolFillLight.position.set(-6, 5, 3);
    this.scene.add(this.coolFillLight);

    this.rimLightA = new THREE.DirectionalLight('#a855f7', 1.65);
    this.rimLightA.position.set(-4.5, 3.8, -5.5);
    this.scene.add(this.rimLightA);

    const amberRim = new THREE.DirectionalLight('#f59e0b', 1.05);
    amberRim.position.set(5.5, 2.9, -4.5);
    this.scene.add(amberRim);

    this.riftLight = new THREE.PointLight('#22d3ee', 4.4, 24, 1.4);
    this.riftLight.position.set(0, 3.6, -8.8);
    this.scene.add(this.riftLight);

    // 8K High-Segment Sky Dome
    const skyTex = createRealisticSkyTexture('reality_collapse');
    skyTex.anisotropy = maxAniso;
    this.skyDomeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(90, 48, 32),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
    );
    this.scene.add(this.skyDomeMesh);

    // 8K Brushed Carbon Tarmac Floor with Max Anisotropy & Specular Depth
    const asphalt = createAsphaltTexture(false);
    asphalt.map.repeat.set(14, 14);
    asphalt.bumpMap.repeat.set(14, 14);
    asphalt.map.anisotropy = maxAniso;
    asphalt.bumpMap.anisotropy = maxAniso;
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(46, 72),
      new THREE.MeshStandardMaterial({
        map: asphalt.map,
        bumpMap: asphalt.bumpMap,
        bumpScale: 0.032,
        roughness: 0.2,
        metalness: 0.44,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Season 2 Precision Helipad Halo Rings (Zero Z-fighting via polygonOffset)
    const helipadRing = new THREE.Mesh(
      new THREE.RingGeometry(1.78, 1.9, 72),
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: new THREE.Color('#22d3ee'),
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.82,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    helipadRing.rotation.x = -Math.PI / 2;
    helipadRing.position.y = 0.004;
    this.scene.add(helipadRing);

    const outerTarmacGuide = new THREE.Mesh(
      new THREE.RingGeometry(4.45, 4.5, 72),
      new THREE.MeshBasicMaterial({
        color: '#94a3b8',
        transparent: true,
        opacity: 0.22,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    outerTarmacGuide.rotation.x = -Math.PI / 2;
    outerTarmacGuide.position.y = 0.003;
    this.scene.add(outerTarmacGuide);

    // Central Precision Steel Tactical Stand
    this.addTacticalPad(0, 0, 1.04, '#22d3ee');
    this.heroPivot.position.set(0, 0.12, 0);
    this.scene.add(this.heroPivot);

    // 3 Standard Squad Stands + 4th Exclusive Stand (shown only for 5-player Owner Squad)
    const squadCoords: Array<[number, number, string]> = [
      [-2.15, -1.2, '#475569'],
      [2.15, -1.15, '#475569'],
      [3.6, -1.95, '#475569'],
      [-3.6, -1.95, '#fbbf24'],
    ];
    const showFourth = (initialState.maxPartySlots ?? 3) >= 4 || initialState.partySkins.length >= 4;
    for (let idx = 0; idx < squadCoords.length; idx++) {
      const [sx, sz, ledCol] = squadCoords[idx];
      const padGroup = this.addTacticalPad(sx, sz, 0.9, ledCol);
      if (idx >= 3) padGroup.visible = showFourth;
      this.partyPads.push(padGroup);
      const pv = new THREE.Group();
      pv.position.set(sx, 0.12, sz);
      if (idx >= 3) pv.visible = showFourth;
      this.partyPivots.push(pv);
      this.scene.add(pv);
    }

    // Forward Operating Base & Showcase Backdrops
    this.buildFobBackdrop();
    this.buildTimePalaceBackdrop();
    this.buildCyberCityBackdrop();
    this.buildWarzoneBackdrop();
    this.buildBanZeroBackdrop();
    this.buildHipHopBackdrop();

    // Silky Radial Bokeh Dust Motes (Soft glowing sprite, zero square pixels)
    const bokehCanvas = document.createElement('canvas');
    bokehCanvas.width = 64;
    bokehCanvas.height = 64;
    const bctx = bokehCanvas.getContext('2d');
    if (bctx) {
      const grad = bctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.35, 'rgba(210,245,255,0.65)');
      grad.addColorStop(1, 'rgba(210,245,255,0)');
      bctx.fillStyle = grad;
      bctx.fillRect(0, 0, 64, 64);
    }
    const bokehTex = new THREE.CanvasTexture(bokehCanvas);
    bokehTex.colorSpace = THREE.SRGBColorSpace;
    const dustCount = 130;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 20;
      dustPos[i * 3 + 1] = Math.random() * 6 + 0.3;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 14 - 2;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    this.dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        map: bokehTex,
        color: '#93e5ff',
        size: 0.085,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.scene.add(this.dustPoints);

    this.rebuildHero(initialState);
    this.rebuildParty(initialState.partySkins);

    // Drag to rotate hero smoothly (never locks cursor)
    this.onResizeBound = () => this.handleResize();
    this.onPointerDownBound = (e: PointerEvent) => {
      this.dragging = true;
      this.lastX = e.clientX;
    };
    this.onPointerMoveBound = (e: PointerEvent) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      this.targetYaw += dx * 0.011;
    };
    this.onPointerUpBound = () => {
      this.dragging = false;
    };
    this.onWheelBound = (e: WheelEvent) => {
      this.zoomOffset = THREE.MathUtils.clamp(this.zoomOffset + e.deltaY * 0.0025, -1.8, 2.2);
    };

    window.addEventListener('resize', this.onResizeBound);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDownBound);
    this.renderer.domElement.addEventListener('wheel', this.onWheelBound, { passive: true });
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);

    this.freezeStaticBackdrop();
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.tick();
  }

  private freezeStaticBackdrop() {
    const dynamicRoots = new Set<THREE.Object3D>([
      this.heroPivot,
      ...this.partyPivots,
      this.dustPoints,
      this.camera,
    ]);
    if (this.radarDish) dynamicRoots.add(this.radarDish);
    if (this.riftGroup) {
      dynamicRoots.add(this.riftGroup);
      for (const c of this.riftGroup.children) dynamicRoots.add(c);
    }
    const animatedLists: THREE.Object3D[][] = [
      this.palaceRings,
      this.palaceObelisks,
      this.cyberCityRings,
      this.cyberCityCubes,
      this.warzoneRings,
      this.warzoneEmbers,
      this.banzeroRings,
      this.banzeroCubes,
      this.hiphopRings,
      this.hiphopWoofers,
      this.hiphopEqBars,
    ];
    for (const list of animatedLists) {
      for (const obj of list) {
        let cur: THREE.Object3D | null = obj;
        while (cur && cur !== this.scene) {
          dynamicRoots.add(cur);
          cur = cur.parent;
        }
      }
    }
    this.scene.updateMatrixWorld(true);
    this.scene.traverse((obj) => {
      if (obj === this.scene || dynamicRoots.has(obj)) return;
      if ((obj as THREE.Light).isLight) return;
      if ((obj as THREE.Mesh).isMesh || obj.children.length === 0) {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      }
    });
  }

  private addTacticalPad(x: number, z: number, radius: number, ledColor: string): THREE.Group {
    const padGroup = new THREE.Group();
    const steelPbr = createPbrMaterialTextures('metal');

    // Outer chamfered titanium base collar
    const baseCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.06, radius * 1.15, 0.06, 48),
      new THREE.MeshStandardMaterial({
        color: '#1e2430',
        roughness: 0.32,
        metalness: 0.88,
      }),
    );
    baseCollar.position.set(x, 0.03, z);
    baseCollar.receiveShadow = true;
    padGroup.add(baseCollar);

    // Main brushed steel deck
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 1.05, 0.12, 48),
      new THREE.MeshStandardMaterial({
        map: steelPbr.map,
        bumpMap: steelPbr.bumpMap,
        bumpScale: 0.025,
        color: '#525d6d',
        roughness: 0.36,
        metalness: 0.78,
      }),
    );
    pad.position.set(x, 0.06, z);
    pad.receiveShadow = true;
    padGroup.add(pad);

    // Crisp recessed inner dark metallic plate
    const innerDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.78, radius * 0.8, 0.012, 48),
      new THREE.MeshStandardMaterial({
        color: '#111622',
        roughness: 0.18,
        metalness: 0.9,
      }),
    );
    innerDeck.position.set(x, 0.121, z);
    innerDeck.receiveShadow = true;
    padGroup.add(innerDeck);

    // Luminous precision optical bevel trim ring
    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(radius + 0.012, 0.022, 12, 56),
      new THREE.MeshStandardMaterial({
        color: ledColor,
        emissive: new THREE.Color(ledColor),
        emissiveIntensity: 0.55,
        roughness: 0.22,
        metalness: 0.85,
      }),
    );
    trim.rotation.x = Math.PI / 2;
    trim.position.set(x, 0.124, z);
    padGroup.add(trim);

    // 8 radial steel clamp cleats around pedestal perimeter
    const cleatMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.24, metalness: 0.92 });
    const cleatGeo = new THREE.BoxGeometry(0.11, 0.04, 0.16);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const cleat = new THREE.Mesh(cleatGeo, cleatMat);
      cleat.position.set(x + Math.sin(ang) * (radius * 1.03), 0.095, z + Math.cos(ang) * (radius * 1.03));
      cleat.rotation.y = ang;
      padGroup.add(cleat);
    }

    // Soft cached contact shadow directly under character boots so they ground naturally
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 1.25, radius * 1.25),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.set(x, 0.129, z);
    padGroup.add(contactPlane);

    this.scene.add(padGroup);
    return padGroup;
  }

  private buildFobBackdrop() {
    const concretePbr = createPbrMaterialTextures('stone');
    const steelMat = new THREE.MeshStandardMaterial({ color: '#272c35', roughness: 0.42, metalness: 0.78 });
    const concreteMat = new THREE.MeshStandardMaterial({
      map: concretePbr.map,
      bumpMap: concretePbr.bumpMap,
      bumpScale: 0.04,
      color: '#6b7280',
      roughness: 0.85,
    });
    const crateMat = new THREE.MeshStandardMaterial({ color: '#3e4a35', roughness: 0.75, metalness: 0.18 });

    // Hangar steel columns & overhead truss beams
    for (const hx of [-6.8, 6.8]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.5, 0.45), steelMat);
      col.position.set(hx, 3.75, -5.8);
      col.castShadow = true;
      this.scene.add(col);
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.42, 0.48), steelMat);
    crossBeam.position.set(0, 7.3, -5.8);
    this.scene.add(crossBeam);

    // Concrete blast barriers along perimeter
    for (const bx of [-5.2, -2.1, 1.4, 5.4]) {
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.05, 0.65), concreteMat);
      barrier.position.set(bx, 0.52, -7.2);
      barrier.castShadow = true;
      barrier.receiveShadow = true;
      this.scene.add(barrier);
    }

    // Military supply crates on left flank
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 0.85), crateMat);
    crate1.position.set(-4.3, 0.375, -4.4);
    crate1.rotation.y = 0.28;
    crate1.castShadow = true;
    const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.65), crateMat);
    crate2.position.set(-4.1, 1.02, -4.35);
    crate2.rotation.y = -0.15;
    this.scene.add(crate1, crate2);

    // Parked Tactical Armored 4x4 SUV silhouette in background right
    const suv = new THREE.Group();
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.95, 4.4), new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.45, metalness: 0.58 }));
    chassis.position.y = 0.85;
    chassis.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.72, 2.35), new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.25, metalness: 0.75 }));
    cab.position.set(0, 1.62, -0.2);
    suv.add(chassis, cab);
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16);
    const wheelMat = new THREE.MeshStandardMaterial({ color: '#111317', roughness: 0.88 });
    for (const wx of [-1.06, 1.06]) {
      for (const wz of [-1.45, 1.45]) {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.42, wz);
        suv.add(wheel);
      }
    }
    suv.position.set(-5.6, 0, -10.5);
    suv.rotation.y = 0.68;
    this.scene.add(suv);

    // Rotating Tactical Radar Dish on background tower
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 6.2, 8), steelMat);
    tower.position.set(7.8, 3.1, -13.5);
    this.scene.add(tower);

    this.radarDish = new THREE.Group();
    const dish = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.18, 0.45, 16, 1, false),
      new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.35, metalness: 0.75 }),
    );
    dish.rotation.x = Math.PI / 3;
    this.radarDish.add(dish);
    this.radarDish.position.set(7.8, 6.3, -13.5);
    this.scene.add(this.radarDish);

    // Season 2: Reality Reborn Portal Rift Backdrop
    const rift = new THREE.Group();
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.08, 12, 48),
      new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.85 }),
    );
    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.06, 12, 48),
      new THREE.MeshBasicMaterial({ color: '#a855f7', transparent: true, opacity: 0.9 }),
    );
    const riftCore = new THREE.Mesh(
      new THREE.CircleGeometry(2.15, 36),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.14, side: THREE.DoubleSide }),
    );
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.45, 22, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: '#a855f7', transparent: true, opacity: 0.18, side: THREE.DoubleSide }),
    );
    beam.position.y = 6.5;
    rift.add(outerRing, innerRing, riftCore, beam);
    rift.position.set(0, 3.55, -10.6);
    this.riftGroup = rift;
    this.scene.add(rift);
  }

  private buildTimePalaceBackdrop() {
    const palace = new THREE.Group();
    const marbleMat = new THREE.MeshStandardMaterial({
      color: '#0b1020',
      roughness: 0.24,
      metalness: 0.72,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      roughness: 0.16,
      metalness: 0.94,
      emissive: new THREE.Color('#d97706'),
      emissiveIntensity: 0.22,
    });
    const cyanGlowMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.85,
    });
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: '#7dd3fc',
      roughness: 0.08,
      metalness: 0.18,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.72,
      emissive: new THREE.Color('#0284c7'),
      emissiveIntensity: 0.45,
    });

    // 4 Fluted Royal Time Palace Columns with white-gold capitals
    for (const [px, pz] of [
      [-5.6, -5.2],
      [5.6, -5.2],
      [-7.8, -8.8],
      [7.8, -8.8],
    ] as const) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.75, 0.45, 8), goldMat);
      base.position.set(px, 0.225, pz);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 7.6, 12), marbleMat);
      shaft.position.set(px, 4.0, pz);
      shaft.castShadow = true;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.45, 0.48, 8), goldMat);
      cap.position.set(px, 7.9, pz);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.035, 8, 24), cyanGlowMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(px, 4.2, pz);
      palace.add(base, shaft, cap, ring);
    }

    // Colossal Celestial Astrolabe Rings behind hero stage
    const archGroup = new THREE.Group();
    archGroup.position.set(0, 3.6, -8.4);
    for (const [rad, tube, mat] of [
      [4.5, 0.075, goldMat],
      [3.65, 0.045, cyanGlowMat],
      [2.8, 0.055, goldMat],
    ] as const) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 10, 64), mat);
      archGroup.add(ring);
      this.palaceRings.push(ring);
    }
    // 12 Roman Clock Numerals on backdrop dial
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2;
      const notch = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, h % 3 === 0 ? 0.42 : 0.24, 0.06),
        h % 3 === 0 ? cyanGlowMat : goldMat,
      );
      notch.position.set(Math.sin(a) * 4.15, Math.cos(a) * 4.15, 0.05);
      notch.rotation.z = -a;
      archGroup.add(notch);
    }
    palace.add(archGroup);

    // 4 Floating Crystal Obelisks flanking the stage
    const obeliskPos: Array<[number, number, number]> = [
      [-3.5, 2.4, -4.6],
      [3.5, 2.4, -4.6],
      [-4.9, 3.4, -7.2],
      [4.9, 3.4, -7.2],
    ];
    for (const [ox, oy, oz] of obeliskPos) {
      const ob = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), crystalMat);
      ob.scale.set(0.65, 1.85, 0.65);
      ob.position.set(ox, oy, oz);
      palace.add(ob);
      this.palaceObelisks.push(ob);
    }

    palace.visible = false;
    this.timePalaceGroup = palace;
    this.scene.add(palace);
  }

  private buildCyberCityBackdrop() {
    const city = new THREE.Group();

    const towerMat = new THREE.MeshStandardMaterial({
      color: '#080614',
      roughness: 0.25,
      metalness: 0.85,
    });
    const violetStripMat = new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.9,
    });
    const cyanStripMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.85,
    });
    const glossyFloorMat = new THREE.MeshStandardMaterial({
      color: '#05040c',
      roughness: 0.1,
      metalness: 0.94,
    });

    // Glossy black mirror deck beneath central hero stage
    const stageDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.45, 0.08, 48), glossyFloorMat);
    stageDeck.position.set(0, 0.04, 0);
    stageDeck.receiveShadow = true;
    city.add(stageDeck);

    const stageRingOuter = new THREE.Mesh(new THREE.TorusGeometry(3.22, 0.028, 8, 64), violetStripMat);
    stageRingOuter.rotation.x = Math.PI / 2;
    stageRingOuter.position.y = 0.09;
    city.add(stageRingOuter);

    const stageRingInner = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.022, 8, 48), cyanStripMat);
    stageRingInner.rotation.x = Math.PI / 2;
    stageRingInner.position.y = 0.132;
    city.add(stageRingInner);

    // Distant Cyberpunk skyline towers flanking left & right (center clear for hero)
    const towers: Array<[number, number, number, number, number]> = [
      [-11.5, -13.5, 2.4, 15.0, 2.4],
      [-8.4, -11.2, 2.0, 11.4, 2.0],
      [-5.8, -14.8, 2.6, 17.5, 2.4],
      [-14.2, -10.5, 2.2, 9.8, 2.2],
      [11.5, -13.5, 2.4, 14.5, 2.4],
      [8.4, -11.2, 2.1, 12.2, 2.0],
      [5.8, -14.8, 2.6, 18.2, 2.4],
      [14.2, -10.5, 2.2, 10.6, 2.2],
      [-2.8, -18.5, 2.8, 20.0, 2.6],
      [2.8, -18.5, 2.8, 18.6, 2.6],
    ];
    for (let i = 0; i < towers.length; i++) {
      const [tx, tz, tw, th, td] = towers[i];
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), towerMat);
      bldg.position.set(tx, th * 0.5 - 0.1, tz);
      city.add(bldg);

      const stripMat = i % 2 === 0 ? violetStripMat : cyanStripMat;
      const sideStripL = new THREE.Mesh(new THREE.BoxGeometry(0.08, th * 0.92, 0.08), stripMat);
      sideStripL.position.set(tx - tw * 0.49, th * 0.5, tz + td * 0.5 + 0.02);
      const sideStripR = new THREE.Mesh(new THREE.BoxGeometry(0.08, th * 0.92, 0.08), stripMat);
      sideStripR.position.set(tx + tw * 0.49, th * 0.5, tz + td * 0.5 + 0.02);
      city.add(sideStripL, sideStripR);

      // Horizontal floor light bands
      for (let y = 2.0; y < th - 1.2; y += 2.2) {
        const band = new THREE.Mesh(
          new THREE.BoxGeometry(tw * 0.72, 0.1, 0.05),
          (Math.floor(y) + i) % 2 === 0 ? cyanStripMat : violetStripMat,
        );
        band.position.set(tx, y, tz + td * 0.5 + 0.02);
        city.add(band);
      }
    }

    // Two Giant Angled Holographic Billboard Screens flanking hero
    const maxAniso = Math.min(16, this.renderer.capabilities.getMaxAnisotropy?.() || 8);
    const makeHoloBillboardTex = (label: string, accent: string, sub: string) => {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 640;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(2, 2);
        ctx.fillStyle = 'rgba(8, 5, 22, 0.90)';
        ctx.fillRect(0, 0, 512, 320);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 8;
        ctx.strokeRect(10, 10, 492, 300);
        ctx.strokeStyle = 'rgba(56,189,248,0.22)';
        ctx.lineWidth = 1;
        for (let y = 24; y < 300; y += 14) {
          ctx.beginPath();
          ctx.moveTo(16, y);
          ctx.lineTo(496, y);
          ctx.stroke();
        }
        ctx.fillStyle = accent;
        ctx.font = 'bold 54px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(label, 256, 130);
        ctx.fillStyle = '#e0f2fe';
        ctx.font = 'bold 26px monospace';
        ctx.fillText(sub, 256, 185);
        ctx.fillStyle = 'rgba(168,85,247,0.75)';
        ctx.font = '18px monospace';
        ctx.fillText('01001110 01010101 01001100 01001100', 256, 240);
        ctx.fillText('OVERRIDE :: 99.99% // ROOT ACCESS', 256, 272);
        ctx.restore();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;
      return tex;
    };

    const leftScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 2.55),
      new THREE.MeshBasicMaterial({
        map: makeHoloBillboardTex('NULL X', '#a855f7', 'SYSTEM BREACHED'),
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    leftScreen.position.set(-5.8, 3.8, -7.2);
    leftScreen.rotation.y = 0.42;
    city.add(leftScreen);

    const rightScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 2.55),
      new THREE.MeshBasicMaterial({
        map: makeHoloBillboardTex('APOCALYPSE', '#38bdf8', 'GOD PROTOCOL ON'),
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    rightScreen.position.set(5.8, 3.8, -7.2);
    rightScreen.rotation.y = -0.42;
    city.add(rightScreen);

    // Overhead Rotating Cyber Hex Portal Rings behind hero
    const portalGroup = new THREE.Group();
    portalGroup.position.set(0, 3.4, -7.8);
    for (const [rad, tube, segs, mat] of [
      [4.2, 0.06, 6, violetStripMat],
      [3.35, 0.04, 6, cyanStripMat],
      [2.55, 0.045, 8, violetStripMat],
    ] as const) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 8, segs), mat);
      portalGroup.add(ring);
      this.cyberCityRings.push(ring);
    }
    city.add(portalGroup);

    // Floating Digital Cubes around the cyber stage
    const cubePositions: Array<[number, number, number]> = [
      [-3.1, 1.8, -3.5],
      [3.1, 2.2, -3.6],
      [-4.2, 3.2, -5.0],
      [4.2, 1.5, -4.8],
      [-2.2, 4.1, -6.2],
      [2.2, 4.4, -6.2],
    ];
    for (let i = 0; i < cubePositions.length; i++) {
      const [cx, cy, cz] = cubePositions[i];
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.28, 0.28),
        new THREE.MeshStandardMaterial({
          color: '#0b0820',
          emissive: new THREE.Color(i % 2 === 0 ? '#a855f7' : '#38bdf8'),
          emissiveIntensity: 1.4,
          roughness: 0.15,
          metalness: 0.9,
        }),
      );
      cube.position.set(cx, cy, cz);
      city.add(cube);
      this.cyberCityCubes.push(cube);
    }

    // Vertical Neon Light Pillars flanking stage
    for (const [px, pz, mat] of [
      [-4.1, -3.2, violetStripMat],
      [4.1, -3.2, cyanStripMat],
      [-6.8, -5.5, cyanStripMat],
      [6.8, -5.5, violetStripMat],
    ] as const) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 11.0, 8), mat);
      pillar.position.set(px, 5.5, pz);
      city.add(pillar);
    }

    city.visible = false;
    this.cyberCityGroup = city;
    this.scene.add(city);
  }

  private buildWarzoneBackdrop() {
    const wz = new THREE.Group();

    const scorchedMat = new THREE.MeshStandardMaterial({
      color: '#0e0709',
      roughness: 0.72,
      metalness: 0.55,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#1a1214',
      roughness: 0.35,
      metalness: 0.85,
    });
    const redGlowMat = new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.92,
    });
    const amberGlowMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.85,
    });

    // Dark scorched metallic combat platform under hero
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.6, 0.08, 12), scorchedMat);
    deck.position.set(0, 0.04, 0);
    deck.receiveShadow = true;
    wz.add(deck);

    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(3.38, 0.032, 6, 12), redGlowMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.095;
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.026, 6, 8), amberGlowMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.132;
    wz.add(outerRing, innerRing);

    // Ruined concrete blast walls & tilted steel girders flanking hero
    for (const s of [-1, 1] as const) {
      const blastWall = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 0.48), scorchedMat);
      blastWall.position.set(s * 4.9, 1.0, -4.8);
      blastWall.rotation.y = s * -0.45;
      blastWall.rotation.z = s * 0.06;
      const wallEdge = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.08, 0.52), redGlowMat);
      wallEdge.position.set(s * 4.9, 2.1, -4.8);
      wallEdge.rotation.y = s * -0.45;
      wallEdge.rotation.z = s * 0.06;
      const girder = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7.6, 0.28), steelMat);
      girder.position.set(s * 6.4, 3.2, -6.2);
      girder.rotation.z = s * 0.22;
      wz.add(blastWall, wallEdge, girder);
    }

    // Distant ruined futuristic skyline towers with red emergency warning beacons
    const ruins: Array<[number, number, number, number]> = [
      [-10.8, -13.2, 2.8, 12.2],
      [-7.6, -12.0, 2.2, 9.6],
      [-4.8, -15.4, 2.9, 14.8],
      [10.8, -13.2, 2.8, 11.4],
      [7.6, -12.0, 2.3, 10.5],
      [4.8, -15.4, 2.9, 15.4],
      [0, -18.5, 4.2, 16.5],
    ];
    for (let i = 0; i < ruins.length; i++) {
      const [rx, rz, rw, rh] = ruins[i];
      const tower = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, rw * 0.9), scorchedMat);
      tower.position.set(rx, rh * 0.5 - 0.1, rz);
      tower.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.03;
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), i % 2 === 0 ? redGlowMat : amberGlowMat);
      beacon.position.set(rx, rh + 0.15, rz);
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.12, rh * 0.72, 0.1), redGlowMat);
      slit.position.set(rx, rh * 0.5, rz + rw * 0.46);
      wz.add(tower, beacon, slit);
    }

    // Two Giant Angled Crimson Tactical Hologram Displays
    const maxAniso = Math.min(16, this.renderer.capabilities.getMaxAnisotropy?.() || 8);
    const makeWarBillboardTex = (title: string, sub: string) => {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 600;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(2, 2);
        ctx.fillStyle = 'rgba(20, 4, 8, 0.9)';
        ctx.fillRect(0, 0, 512, 300);
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 8;
        ctx.strokeRect(10, 10, 492, 280);
        ctx.strokeStyle = 'rgba(245,158,11,0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(24, 24, 464, 252);
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 48px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(title, 256, 130);
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 26px monospace';
        ctx.fillText(sub, 256, 185);
        ctx.fillStyle = 'rgba(239,68,68,0.8)';
        ctx.font = '18px monospace';
        ctx.fillText('WAR PROTOCOL // ALERT LEVEL OMEGA', 256, 238);
        ctx.restore();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      return tex;
    };

    const leftBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(4.3, 2.5),
      new THREE.MeshBasicMaterial({
        map: makeWarBillboardTex('BLOODBYTE X', 'SUPREME WAR HACKER'),
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      }),
    );
    leftBoard.position.set(-5.9, 3.85, -7.2);
    leftBoard.rotation.y = 0.44;
    const rightBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(4.3, 2.5),
      new THREE.MeshBasicMaterial({
        map: makeWarBillboardTex('WARZONE 01', 'TOTAL DOMINATION'),
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      }),
    );
    rightBoard.position.set(5.9, 3.85, -7.2);
    rightBoard.rotation.y = -0.44;
    wz.add(leftBoard, rightBoard);

    // Overhead Rotating Crimson/Amber Tactical War Rings
    const haloGroup = new THREE.Group();
    haloGroup.position.set(0, 3.45, -7.9);
    for (const [rad, tube, segs, mat] of [
      [4.3, 0.065, 8, redGlowMat],
      [3.3, 0.045, 4, amberGlowMat],
    ] as const) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 8, segs), mat);
      haloGroup.add(r);
      this.warzoneRings.push(r);
    }
    wz.add(haloGroup);

    // Floating Red Ember Shards
    for (let i = 0; i < 8; i++) {
      const em = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 0),
        i % 2 === 0 ? redGlowMat : amberGlowMat,
      );
      const ang = (i / 8) * Math.PI * 2;
      em.position.set(Math.cos(ang) * 4.4, 1.8 + (i % 3) * 0.9, -4.6 + Math.sin(ang) * 1.4);
      wz.add(em);
      this.warzoneEmbers.push(em);
    }

    wz.visible = false;
    this.warzoneGroup = wz;
    this.scene.add(wz);
  }

  private buildBanZeroBackdrop() {
    const bz = new THREE.Group();

    const obsidianMat = new THREE.MeshStandardMaterial({
      color: '#050408',
      roughness: 0.14,
      metalness: 0.92,
    });
    const darkPillarMat = new THREE.MeshStandardMaterial({
      color: '#0d0914',
      roughness: 0.28,
      metalness: 0.86,
    });
    const redGlowMat = new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.92,
    });
    const violetGlowMat = new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.9,
    });

    // Sleek Obsidian Black Platform beneath BAN ZERO
    const mainPlatform = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.85, 0.1, 48), obsidianMat);
    mainPlatform.position.set(0, 0.05, 0);
    mainPlatform.receiveShadow = true;
    bz.add(mainPlatform);

    const outerRedRing = new THREE.Mesh(new THREE.TorusGeometry(3.58, 0.032, 8, 64), redGlowMat);
    outerRedRing.rotation.x = Math.PI / 2;
    outerRedRing.position.y = 0.105;
    const midVioletRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.022, 8, 48), violetGlowMat);
    midVioletRing.rotation.x = Math.PI / 2;
    midVioletRing.position.y = 0.115;
    const innerRedRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.025, 8, 48), redGlowMat);
    innerRedRing.rotation.x = Math.PI / 2;
    innerRedRing.position.y = 0.135;
    bz.add(outerRedRing, midVioletRing, innerRedRing);

    // Sleek Cyber Obelisk Pillars framing stage
    for (const [px, pz, mat] of [
      [-4.6, -3.6, redGlowMat],
      [4.6, -3.6, violetGlowMat],
      [-7.1, -6.2, violetGlowMat],
      [7.1, -6.2, redGlowMat],
    ] as const) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 9.6, 0.42), darkPillarMat);
      col.position.set(px, 4.7, pz);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 9.2, 0.08), mat);
      strip.position.set(px, 4.7, pz + 0.22);
      bz.add(col, strip);
    }

    // Dual Holographic Red & Purple Digital Displays ("BAN ZERO" / "UNBANNED")
    const maxAniso = Math.min(16, this.renderer.capabilities.getMaxAnisotropy?.() || 8);
    const makeBanZeroScreenTex = (headline: string, subtitle: string, accent: string, secondary: string) => {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 640;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(2, 2);
        ctx.fillStyle = 'rgba(7, 4, 14, 0.92)';
        ctx.fillRect(0, 0, 512, 320);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 7;
        ctx.strokeRect(10, 10, 492, 300);
        ctx.strokeStyle = secondary;
        ctx.lineWidth = 2;
        ctx.strokeRect(22, 22, 468, 276);
        ctx.strokeStyle = 'rgba(168,85,247,0.18)';
        ctx.lineWidth = 1;
        for (let y = 30; y < 292; y += 14) {
          ctx.beginPath();
          ctx.moveTo(24, y);
          ctx.lineTo(488, y);
          ctx.stroke();
        }
        ctx.fillStyle = accent;
        ctx.font = 'bold 52px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(headline, 256, 128);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 24px monospace';
        ctx.fillText(subtitle, 256, 180);
        ctx.fillStyle = secondary;
        ctx.font = '18px monospace';
        ctx.fillText('BAN // UNBANNED // ZERO TRACE', 256, 232);
        ctx.fillText('SUPREME MYTHIC PROTOCOL :: ACTIVE', 256, 266);
        ctx.restore();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      return tex;
    };

    const leftScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(4.3, 2.6),
      new THREE.MeshBasicMaterial({
        map: makeBanZeroScreenTex('BAN ZERO', 'THE UNBANNED LEGEND', '#ef4444', '#a855f7'),
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      }),
    );
    leftScreen.position.set(-5.8, 3.85, -7.1);
    leftScreen.rotation.y = 0.44;

    const rightScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(4.3, 2.6),
      new THREE.MeshBasicMaterial({
        map: makeBanZeroScreenTex('UNBANNED', 'APPEAL PROTOCOL // 000', '#a855f7', '#ef4444'),
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      }),
    );
    rightScreen.position.set(5.8, 3.85, -7.1);
    rightScreen.rotation.y = -0.44;
    bz.add(leftScreen, rightScreen);

    // Overhead Rotating Red & Purple Cyber Halo Rings
    const portalGroup = new THREE.Group();
    portalGroup.position.set(0, 3.5, -7.8);
    for (const [rad, tube, segs, mat] of [
      [4.35, 0.065, 6, redGlowMat],
      [3.45, 0.045, 8, violetGlowMat],
      [2.55, 0.05, 6, redGlowMat],
    ] as const) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 8, segs), mat);
      portalGroup.add(ring);
      this.banzeroRings.push(ring);
    }
    bz.add(portalGroup);

    // Floating Black Digital Voxel Cubes with Red/Violet Emissive Cores
    const voxelCoords: Array<[number, number, number]> = [
      [-3.2, 1.75, -3.2],
      [3.2, 2.15, -3.4],
      [-4.1, 3.25, -5.0],
      [4.1, 1.65, -4.8],
      [-2.3, 4.1, -6.1],
      [2.3, 4.35, -6.1],
    ];
    for (let i = 0; i < voxelCoords.length; i++) {
      const [vx, vy, vz] = voxelCoords[i];
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(0.27, 0.27, 0.27),
        new THREE.MeshStandardMaterial({
          color: '#050408',
          emissive: new THREE.Color(i % 2 === 0 ? '#ef4444' : '#a855f7'),
          emissiveIntensity: 1.55,
          roughness: 0.14,
          metalness: 0.92,
        }),
      );
      cube.position.set(vx, vy, vz);
      bz.add(cube);
      this.banzeroCubes.push(cube);
    }

    bz.visible = false;
    this.banzeroGroup = bz;
    this.scene.add(bz);
  }

  private buildHipHopBackdrop() {
    const hh = new THREE.Group();

    const onyxMat = new THREE.MeshStandardMaterial({
      color: '#09070f',
      roughness: 0.18,
      metalness: 0.88,
    });
    const skylineMat = new THREE.MeshStandardMaterial({
      color: '#120d1f',
      roughness: 0.42,
      metalness: 0.65,
    });
    const goldMetalMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: new THREE.Color('#b45309'),
      emissiveIntensity: 0.42,
      roughness: 0.18,
      metalness: 0.94,
    });
    const goldGlowMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.94,
    });
    const violetGlowMat = new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.92,
    });

    // Animated Musical Turntable Platform
    const stageBase = new THREE.Mesh(new THREE.CylinderGeometry(3.65, 3.95, 0.11, 48), onyxMat);
    stageBase.position.set(0, 0.055, 0);
    stageBase.receiveShadow = true;
    hh.add(stageBase);

    const outerGoldRing = new THREE.Mesh(new THREE.TorusGeometry(3.68, 0.04, 8, 64), goldGlowMat);
    outerGoldRing.rotation.x = Math.PI / 2;
    outerGoldRing.position.y = 0.115;
    const midVioletRing = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.028, 8, 48), violetGlowMat);
    midVioletRing.rotation.x = Math.PI / 2;
    midVioletRing.position.y = 0.12;
    const innerGoldRing = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.032, 8, 48), goldGlowMat);
    innerGoldRing.rotation.x = Math.PI / 2;
    innerGoldRing.position.y = 0.135;
    hh.add(outerGoldRing, midVioletRing, innerGoldRing);
    this.hiphopRings.push(outerGoldRing, midVioletRing, innerGoldRing);

    // 16 Glowing Equalizer Bars along Back Stage Semicircle
    for (let i = 0; i < 16; i++) {
      const ang = -Math.PI * 0.85 + (i / 15) * (Math.PI * 0.7);
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 1.0, 0.14),
        i % 2 === 0 ? goldGlowMat : violetGlowMat,
      );
      bar.position.set(Math.sin(ang) * 3.4, 0.55, Math.cos(ang) * 3.4 - 0.35);
      hh.add(bar);
      this.hiphopEqBars.push(bar);
    }

    // Dual Giant Hip Hop Speaker Stacks framing the showcase
    for (const side of [-1, 1] as const) {
      const stack = new THREE.Group();
      stack.position.set(side * 4.55, 0, -3.7);
      stack.rotation.y = side * -0.34;

      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.65, 3.85, 1.25), onyxMat);
      cab.position.y = 1.92;
      cab.castShadow = true;
      stack.add(cab);

      const trimTop = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.1, 1.32), goldMetalMat);
      trimTop.position.y = 3.85;
      const trimMid = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 1.32), goldMetalMat);
      trimMid.position.y = 1.95;
      stack.add(trimTop, trimMid);

      for (const wy of [0.95, 2.55]) {
        const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.055, 10, 32), goldMetalMat);
        bezel.position.set(0, wy, 0.63);
        const cone = new THREE.Mesh(
          new THREE.CylinderGeometry(0.48, 0.24, 0.12, 24),
          new THREE.MeshStandardMaterial({
            color: '#171226',
            emissive: new THREE.Color('#9333ea'),
            emissiveIntensity: 0.55,
            roughness: 0.25,
            metalness: 0.75,
          }),
        );
        cone.rotation.x = Math.PI / 2;
        cone.position.set(0, wy, 0.61);
        const dustCap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), goldMetalMat);
        dustCap.scale.z = 0.55;
        dustCap.position.set(0, wy, 0.66);
        stack.add(bezel, cone, dustCap);
        this.hiphopWoofers.push(cone);
      }

      // Vertical Violet Accent Strips on Cabinet Sides
      for (const sx of [-0.83, 0.83]) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.6, 0.06), violetGlowMat);
        strip.position.set(sx, 1.92, 0.6);
        stack.add(strip);
      }
      hh.add(stack);
    }

    // Futuristic Hip Hop City Skyline Towers in the Distance
    const towers: Array<[number, number, number, number]> = [
      [-11.5, -13.5, 2.6, 11.5],
      [-8.2, -14.2, 2.2, 15.2],
      [-4.9, -15.0, 2.4, 12.8],
      [-1.8, -16.0, 2.8, 17.4],
      [1.9, -15.8, 2.7, 16.5],
      [5.2, -14.8, 2.3, 13.4],
      [8.5, -14.0, 2.5, 14.8],
      [11.8, -13.2, 2.4, 10.6],
    ];
    towers.forEach(([tx, tz, tw, th], idx) => {
      const bld = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), skylineMat);
      bld.position.set(tx, th * 0.5 - 0.1, tz);
      hh.add(bld);
      const neonBand = new THREE.Mesh(
        new THREE.BoxGeometry(tw + 0.08, 0.18, tw + 0.08),
        idx % 2 === 0 ? goldGlowMat : violetGlowMat,
      );
      neonBand.position.set(tx, th - 0.8, tz);
      hh.add(neonBand);
    });

    // Dual Gold & Violet Futuristic Billboards
    const maxAniso = Math.min(16, this.renderer.capabilities.getMaxAnisotropy?.() || 8);
    const makeHipHopBoardTex = (headline: string, subtitle: string, primary: string, secondary: string) => {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 576;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(2, 2);
        ctx.fillStyle = 'rgba(10, 7, 18, 0.94)';
        ctx.fillRect(0, 0, 512, 288);
        ctx.strokeStyle = primary;
        ctx.lineWidth = 8;
        ctx.strokeRect(10, 10, 492, 268);
        ctx.strokeStyle = secondary;
        ctx.lineWidth = 3;
        ctx.strokeRect(22, 22, 468, 244);
        ctx.fillStyle = primary;
        ctx.font = '900 44px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(headline, 256, 118);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 24px monospace';
        ctx.fillText(subtitle, 256, 174);
        ctx.fillStyle = secondary;
        ctx.font = 'bold 18px monospace';
        ctx.fillText('ULTRA MYTHIC // SECRET LIMITED EDITION', 256, 224);
        ctx.restore();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      return tex;
    };

    const leftBillboard = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 2.45),
      new THREE.MeshBasicMaterial({
        map: makeHipHopBoardTex('YOS HIP HOP', 'THE LEGEND NEVER DIES', '#fbbf24', '#a855f7'),
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      }),
    );
    leftBillboard.position.set(-5.9, 4.1, -7.2);
    leftBillboard.rotation.y = 0.42;

    const rightBillboard = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 2.45),
      new THREE.MeshBasicMaterial({
        map: makeHipHopBoardTex('YOS // GOLD', 'GOD MODE SOUNDSTAGE', '#a855f7', '#fbbf24'),
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      }),
    );
    rightBillboard.position.set(5.9, 4.1, -7.2);
    rightBillboard.rotation.y = -0.42;
    hh.add(leftBillboard, rightBillboard);

    // Overhead Rotating Crown Halo Rings
    const halo = new THREE.Group();
    halo.position.set(0, 3.65, -7.6);
    for (const [rad, tube, segs, mat] of [
      [4.2, 0.06, 6, goldGlowMat],
      [3.35, 0.045, 48, violetGlowMat],
    ] as const) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 8, segs), mat);
      halo.add(r);
      this.hiphopRings.push(r);
    }
    hh.add(halo);

    hh.visible = false;
    this.hiphopGroup = hh;
    this.scene.add(hh);
  }

  private applyLightingPreset(preset: StudioLightingPreset) {
    const skyMat = this.skyDomeMesh.material as THREE.MeshBasicMaterial;
    this.skyDomeMesh.visible = preset !== 'white';
    this.dustPoints.visible = preset !== 'white';
    if (preset === 'white') {
      this.scene.background = new THREE.Color('#ffffff');
      this.scene.fog = null;
      this.sunKeyLight.color.set('#ffffff');
      this.sunKeyLight.intensity = 2.75;
      this.coolFillLight.color.set('#f1f5f9');
      this.coolFillLight.intensity = 1.85;
      this.rimLightA.color.set('#cbd5e1');
      this.rimLightA.intensity = 1.35;
      this.hemiLight.color.set('#ffffff');
      this.hemiLight.intensity = 1.65;
      if (this.riftGroup) this.riftGroup.visible = false;
    } else if (preset === 'studio') {
      this.scene.background = new THREE.Color('#1f2633');
      this.scene.fog = new THREE.FogExp2('#262e3d', 0.012);
      skyMat.map = createRealisticSkyTexture('snow');
      this.sunKeyLight.color.set('#ffffff');
      this.sunKeyLight.intensity = 2.85;
      this.coolFillLight.color.set('#e2e8f0');
      this.coolFillLight.intensity = 1.65;
      this.rimLightA.color.set('#bae6fd');
      this.rimLightA.intensity = 1.25;
      this.hemiLight.color.set('#f8fafc');
      this.hemiLight.intensity = 1.45;
      if (this.riftGroup) this.riftGroup.visible = false;
    } else if (preset === 'sunset') {
      this.scene.background = new THREE.Color('#3b2c35');
      this.scene.fog = new THREE.FogExp2('#4b3842', 0.016);
      skyMat.map = createRealisticSkyTexture('golden');
      this.sunKeyLight.color.set('#ffd7a3');
      this.sunKeyLight.intensity = 2.7;
      this.coolFillLight.color.set('#7ea6cc');
      this.coolFillLight.intensity = 0.95;
      this.rimLightA.color.set('#f97316');
      this.rimLightA.intensity = 1.75;
      this.hemiLight.color.set('#fed7aa');
      this.hemiLight.intensity = 1.0;
      if (this.riftGroup) this.riftGroup.visible = false;
    } else if (preset === 'neon') {
      this.scene.background = new THREE.Color('#09031a');
      this.scene.fog = new THREE.FogExp2('#160830', 0.022);
      skyMat.map = createRealisticSkyTexture('night');
      this.sunKeyLight.color.set('#22d3ee');
      this.sunKeyLight.intensity = 2.25;
      this.coolFillLight.color.set('#f43f5e');
      this.coolFillLight.intensity = 1.95;
      this.rimLightA.color.set('#a855f7');
      this.rimLightA.intensity = 2.3;
      this.hemiLight.color.set('#c084fc');
      this.hemiLight.intensity = 0.85;
      if (this.riftGroup) this.riftGroup.visible = true;
    } else if (preset === 'palace') {
      this.scene.background = new THREE.Color('#090e1d');
      this.scene.fog = new THREE.FogExp2('#0e1630', 0.017);
      skyMat.map = createRealisticSkyTexture('reality_collapse');
      this.sunKeyLight.color.set('#fef3c7');
      this.sunKeyLight.intensity = 2.75;
      this.coolFillLight.color.set('#38bdf8');
      this.coolFillLight.intensity = 1.45;
      this.rimLightA.color.set('#a855f7');
      this.rimLightA.intensity = 1.85;
      this.hemiLight.color.set('#bae6fd');
      this.hemiLight.intensity = 1.2;
      if (this.riftGroup) this.riftGroup.visible = false;
      if (this.timePalaceGroup) this.timePalaceGroup.visible = true;
    } else if (preset === 'cybercity') {
      this.scene.background = new THREE.Color('#050311');
      this.scene.fog = new THREE.FogExp2('#0c0622', 0.018);
      skyMat.map = createRealisticSkyTexture('night');
      this.sunKeyLight.color.set('#38bdf8');
      this.sunKeyLight.intensity = 2.45;
      this.coolFillLight.color.set('#c084fc');
      this.coolFillLight.intensity = 1.95;
      this.rimLightA.color.set('#a855f7');
      this.rimLightA.intensity = 2.4;
      this.hemiLight.color.set('#7dd3fc');
      this.hemiLight.intensity = 0.95;
      if (this.riftGroup) this.riftGroup.visible = false;
      if (this.timePalaceGroup) this.timePalaceGroup.visible = false;
      if (this.cyberCityGroup) this.cyberCityGroup.visible = true;
    } else if (preset === 'warzone') {
      this.scene.background = new THREE.Color('#0c0406');
      this.scene.fog = new THREE.FogExp2('#1d070a', 0.019);
      skyMat.map = createRealisticSkyTexture('night');
      this.sunKeyLight.color.set('#fca5a5');
      this.sunKeyLight.intensity = 2.55;
      this.coolFillLight.color.set('#f59e0b');
      this.coolFillLight.intensity = 1.65;
      this.rimLightA.color.set('#dc2626');
      this.rimLightA.intensity = 2.75;
      this.hemiLight.color.set('#fda4af');
      this.hemiLight.intensity = 0.85;
      if (this.riftGroup) this.riftGroup.visible = false;
      if (this.timePalaceGroup) this.timePalaceGroup.visible = false;
      if (this.cyberCityGroup) this.cyberCityGroup.visible = false;
      if (this.warzoneGroup) this.warzoneGroup.visible = true;
    } else if (preset === 'banzero') {
      this.scene.background = new THREE.Color('#06030b');
      this.scene.fog = new THREE.FogExp2('#13061a', 0.019);
      skyMat.map = createRealisticSkyTexture('night');
      this.sunKeyLight.color.set('#e2e8f0');
      this.sunKeyLight.intensity = 2.55;
      this.coolFillLight.color.set('#a855f7');
      this.coolFillLight.intensity = 1.95;
      this.rimLightA.color.set('#ef4444');
      this.rimLightA.intensity = 2.85;
      this.hemiLight.color.set('#d8b4fe');
      this.hemiLight.intensity = 0.9;
      if (this.riftGroup) this.riftGroup.visible = false;
      if (this.timePalaceGroup) this.timePalaceGroup.visible = false;
      if (this.cyberCityGroup) this.cyberCityGroup.visible = false;
      if (this.warzoneGroup) this.warzoneGroup.visible = false;
      if (this.banzeroGroup) this.banzeroGroup.visible = true;
    } else if (preset === 'hiphop') {
      this.scene.background = new THREE.Color('#090514');
      this.scene.fog = new THREE.FogExp2('#150a28', 0.017);
      skyMat.map = createRealisticSkyTexture('night');
      this.sunKeyLight.color.set('#fde68a');
      this.sunKeyLight.intensity = 2.7;
      this.coolFillLight.color.set('#a855f7');
      this.coolFillLight.intensity = 1.95;
      this.rimLightA.color.set('#fbbf24');
      this.rimLightA.intensity = 2.55;
      this.hemiLight.color.set('#d8b4fe');
      this.hemiLight.intensity = 1.05;
      if (this.riftGroup) this.riftGroup.visible = false;
      if (this.timePalaceGroup) this.timePalaceGroup.visible = false;
      if (this.cyberCityGroup) this.cyberCityGroup.visible = false;
      if (this.warzoneGroup) this.warzoneGroup.visible = false;
      if (this.banzeroGroup) this.banzeroGroup.visible = false;
      if (this.hiphopGroup) this.hiphopGroup.visible = true;
    } else {
      this.scene.background = new THREE.Color('#0c1124');
      this.scene.fog = new THREE.FogExp2('#151d38', 0.02);
      skyMat.map = createRealisticSkyTexture('reality_collapse');
      this.sunKeyLight.color.set('#e0f2fe');
      this.sunKeyLight.intensity = 2.35;
      this.coolFillLight.color.set('#22d3ee');
      this.coolFillLight.intensity = 1.15;
      this.rimLightA.color.set('#a855f7');
      this.rimLightA.intensity = 1.55;
      this.hemiLight.color.set('#9bd8ff');
      this.hemiLight.intensity = 1.05;
      if (this.riftGroup) this.riftGroup.visible = true;
      if (this.timePalaceGroup) this.timePalaceGroup.visible = false;
    }
    if (preset !== 'palace' && this.timePalaceGroup) {
      this.timePalaceGroup.visible = false;
    }
    if (preset !== 'cybercity' && this.cyberCityGroup) {
      this.cyberCityGroup.visible = false;
    }
    if (preset !== 'warzone' && this.warzoneGroup) {
      this.warzoneGroup.visible = false;
    }
    if (preset !== 'banzero' && this.banzeroGroup) {
      this.banzeroGroup.visible = false;
    }
    if (preset !== 'hiphop' && this.hiphopGroup) {
      this.hiphopGroup.visible = false;
    }
    skyMat.needsUpdate = true;
  }

  private rebuildHero(state: LobbySceneState) {
    if (this.heroRig) {
      this.heroPivot.remove(this.heroRig.group);
    }
    this.heroRebuildAt = performance.now();
    this.heroRig = createHeroRig({
      skinId: state.skinId,
      pantsId: state.pantsId,
      pickaxeId: state.pickaxeId,
      backblingId: state.backblingId,
      gliderId: state.gliderId,
      wrapId: state.wrapId,
      showShadow: true,
      custom: state.custom,
    });
    this.heroPivot.add(this.heroRig.group);
  }

  private rebuildParty(partySkins: string[], maxPartySlots?: number) {
    const showFourth = (maxPartySlots ?? this.currentState.maxPartySlots ?? 3) >= 4 || partySkins.length >= 4;
    for (let i = 0; i < this.partyPivots.length; i++) {
      const pv = this.partyPivots[i];
      const slotVisible = i < 3 || showFourth;
      pv.visible = slotVisible;
      if (this.partyPads[i]) this.partyPads[i].visible = slotVisible;
      if (this.partyRigs[i]) {
        pv.remove(this.partyRigs[i].group);
      }
      const skinId = slotVisible ? partySkins[i] : undefined;
      if (skinId) {
        const rig = createHeroRig({ skinId, showShadow: true, isPartyMember: true });
        rig.group.scale.setScalar(0.9);
        rig.group.rotation.y = i === 0 || i === 3 ? 0.32 : -0.32;
        this.partyRigs[i] = rig;
        pv.add(rig.group);
      }
    }
  }

  public updateState(next: LobbySceneState) {
    const customSig = (c?: CharacterCustomization) =>
      c
        ? `${c.hairStyle}|${c.hairColor}|${c.maskStyle}|${c.gloveStyle}|${c.bootStyle}|${c.accentOverride}|${c.expression}|${c.skinStyleVariant}|${c.mixHeadSkinId}|${c.mixTopSkinId}|${c.mixPantsSkinId}|${c.mixShoesSkinId}`
        : '';
    const heroChanged =
      next.skinId !== this.currentState.skinId ||
      next.pantsId !== this.currentState.pantsId ||
      next.pickaxeId !== this.currentState.pickaxeId ||
      next.backblingId !== this.currentState.backblingId ||
      next.gliderId !== this.currentState.gliderId ||
      next.wrapId !== this.currentState.wrapId ||
      customSig(next.custom) !== customSig(this.currentState.custom);
    const partyChanged =
      next.partySkins.join(',') !== this.currentState.partySkins.join(',') ||
      (next.maxPartySlots ?? 3) !== (this.currentState.maxPartySlots ?? 3);
    const defaultLightForSkin = (id: string): StudioLightingPreset =>
      id === 'skin_hiphop_legend'
        ? 'hiphop'
        : id === 'skin_ban_zero'
          ? 'banzero'
          : id === 'skin_bloodbyte_x' || id === 'skin_crimson_eclipse'
            ? 'warzone'
            : id === 'skin_null_x' || id === 'skin_phantom_elite' || id === 'skin_phantom_hood' || id === 'skin_cosmic_bunny_zero'
              ? 'cybercity'
              : id === 'skin_chronovex'
                ? 'palace'
                : 'rift';
    const resolvedLight = next.lightingPreset ?? defaultLightForSkin(next.skinId);
    const prevLight = this.currentState.lightingPreset ?? defaultLightForSkin(this.currentState.skinId);
    const lightChanged = resolvedLight !== prevLight || next.skinId !== this.currentState.skinId;
    const focusChanged = next.cameraFocus !== this.currentState.cameraFocus;
    this.currentState = next;
    if (focusChanged) {
      this.zoomOffset = 0;
      if (next.cameraFocus === 'front') this.targetYaw = 0;
      else if (next.cameraFocus === 'side') this.targetYaw = Math.PI * 0.5;
      else if (next.cameraFocus === 'back') this.targetYaw = Math.PI;
      else if (next.cameraFocus === 'full') this.targetYaw = 0.22;
    }
    if (heroChanged) this.rebuildHero(next);
    if (partyChanged) this.rebuildParty(next.partySkins, next.maxPartySlots);
    if (lightChanged) {
      const effectiveLight =
        next.skinId === 'skin_hiphop_legend' && (next.lightingPreset ?? 'rift') === 'rift'
          ? 'hiphop'
          : next.skinId === 'skin_ban_zero' && (next.lightingPreset ?? 'rift') === 'rift'
            ? 'banzero'
            : (next.skinId === 'skin_bloodbyte_x' || next.skinId === 'skin_crimson_eclipse') && (next.lightingPreset ?? 'rift') === 'rift'
              ? 'warzone'
              : (next.skinId === 'skin_null_x' || next.skinId === 'skin_phantom_elite' || next.skinId === 'skin_phantom_hood' || next.skinId === 'skin_cosmic_bunny_zero') && (next.lightingPreset ?? 'rift') === 'rift'
                ? 'cybercity'
                : next.skinId === 'skin_chronovex' && (next.lightingPreset ?? 'rift') === 'rift'
                  ? 'palace'
                  : resolvedLight;
      this.applyLightingPreset(effectiveLight);
    }
  }

  public rotateBy(deltaRad: number) {
    this.targetYaw += deltaRad;
  }

  public resetView() {
    this.targetYaw = 0.22;
    this.zoomOffset = 0;
  }

  private computeTargetDpr(): number {
    if (this.isSoftwareGl) return 1;
    const nativeDpr = window.devicePixelRatio || 1;
    const baseDpr = this.lobby8kMode ? Math.max(nativeDpr, 2.0) : Math.max(nativeDpr, 1.15);
    const maxCap = this.lobby8kMode ? 2.5 : 1.5;
    const raw = Math.min(maxCap, Math.max(0.85, baseDpr * this.resolutionScale * this.adaptiveResMult));
    // Guard against exceeding hardware max renderbuffer size (~7680px)
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const maxDim = Math.max(w, h);
    const hwSafeCap = Math.max(1, 7680 / maxDim);
    return Math.min(raw, hwSafeCap);
  }

  public setPerformanceOptions(targetFps: TargetFpsOption, resolutionScale: number, lobby8kMode = true) {
    this.targetFps = targetFps;
    this.resolutionScale = resolutionScale;
    this.lobby8kMode = lobby8kMode;
    this.adaptiveResMult = 1;
    const nextDpr = this.computeTargetDpr();
    if (Math.abs(nextDpr - this.lastAppliedDpr) > 0.005) {
      this.lastAppliedDpr = nextDpr;
      this.renderer.setPixelRatio(nextDpr);
    }
    const desiredShadow = this.isSoftwareGl ? 512 : lobby8kMode ? 2048 : 1024;
    if (this.sunKeyLight.shadow.mapSize.x !== desiredShadow) {
      this.sunKeyLight.shadow.mapSize.set(desiredShadow, desiredShadow);
      this.sunKeyLight.shadow.map?.dispose();
      this.sunKeyLight.shadow.map = null;
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  public exportHeroGLB(filename?: string) {
    if (!this.heroRig) return;
    const exporter = new GLTFExporter();
    const safeName = (filename || `${this.currentState.skinId || 'character'}.glb`).replace(/[^a-zA-Z0-9._-]/g, '_');
    exporter.parse(
      this.heroRig.group,
      (res) => {
        if (!(res instanceof ArrayBuffer)) return;
        const blob = new Blob([res], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = safeName.endsWith('.glb') ? safeName : `${safeName}.glb`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      () => {},
      { binary: true },
    );
  }

  private handleResize() {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const nextDpr = this.computeTargetDpr();
    if (Math.abs(nextDpr - this.lastAppliedDpr) > 0.005) {
      this.lastAppliedDpr = nextDpr;
      this.renderer.setPixelRatio(nextDpr);
    }
    this.renderer.setSize(w, h);
  }

  public setPaused(paused: boolean) {
    if (this.disposed || this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      cancelScheduledFrame(this.frameHandle);
    } else {
      this.lastFrameMs = performance.now();
      this.tick();
    }
  }

  private tick() {
    if (this.disposed || this.paused) return;
    const frameStartMs = performance.now();
    const t = (frameStartMs - this.startTime) * 0.001;
    const rawDt = (frameStartMs - this.lastFrameMs) * 0.001;
    this.lastFrameMs = frameStartMs;
    const dt = Math.min(Math.max(rawDt, 0.0005), 0.05);

    const effectiveTargetFps = this.targetFps ?? getGlobalTargetFps();
    const highFpsMode = effectiveTargetFps === 0 || effectiveTargetFps >= 120;
    const frameMs = Math.min(80, Math.max(0.5, rawDt * 1000));
    this.avgFrameMs = this.avgFrameMs * 0.9 + frameMs * 0.1;
    this.adaptiveCheckAccum += dt;
    // Protect 8K lobby sharpness: only trim resolution slightly if genuinely dropping below ~30 FPS (>34ms)
    if (!this.isSoftwareGl && this.adaptiveCheckAccum >= 0.75) {
      this.adaptiveCheckAccum = 0;
      let nextMult = this.adaptiveResMult;
      if (this.avgFrameMs > 34 && this.adaptiveResMult > 0.85) {
        nextMult = Math.max(0.85, this.adaptiveResMult - 0.05);
      } else if (this.avgFrameMs < 18 && this.adaptiveResMult < 1.0) {
        nextMult = Math.min(1.0, this.adaptiveResMult + 0.05);
      }
      if (Math.abs(nextMult - this.adaptiveResMult) > 0.01) {
        this.adaptiveResMult = nextMult;
        const nextDpr = this.computeTargetDpr();
        if (Math.abs(nextDpr - this.lastAppliedDpr) > 0.005) {
          this.lastAppliedDpr = nextDpr;
          this.renderer.setPixelRatio(nextDpr);
        }
      }
    }

    const focus = this.currentState.focusShowcase ? (this.currentState.cameraFocus ?? 'full') : 'full';
    if (focus === 'turntable' && !this.dragging) {
      this.targetYaw += dt * 0.65;
    }
    this.currentYaw = THREE.MathUtils.damp(this.currentYaw, this.targetYaw, 8, dt);
    this.heroPivot.rotation.y = this.currentYaw;

    const rightSide = this.currentState.focusShowcase && this.currentState.showcaseSide === 'right';
    const hasFiveSquad =
      (this.currentState.maxPartySlots ?? 3) >= 4 || this.currentState.partySkins.length >= 4;
    let targetCamZ = this.currentState.focusShowcase ? 4.05 : hasFiveSquad ? 5.65 : 5.25;
    let targetCamY = 1.78;
    let targetLookY = 1.12;
    let targetCamX = this.currentState.focusShowcase ? (rightSide ? -1.02 : 0.55) : 0;

    if (focus === 'front' || focus === 'side' || focus === 'back' || focus === 'turntable') {
      targetCamZ = 3.95;
      targetCamY = 1.56;
      targetLookY = 1.08;
      targetCamX = rightSide ? -0.95 : 0.36;
    } else if (focus === 'face') {
      targetCamZ = 1.78;
      targetCamY = 2.02;
      targetLookY = 1.96;
      targetCamX = rightSide ? -0.46 : 0.28;
    } else if (focus === 'upper') {
      targetCamZ = 2.75;
      targetCamY = 1.78;
      targetLookY = 1.56;
      targetCamX = rightSide ? -0.7 : 0.42;
    } else if (focus === 'boots') {
      targetCamZ = 2.6;
      targetCamY = 0.72;
      targetLookY = 0.48;
      targetCamX = rightSide ? -0.66 : 0.35;
    }

    targetCamZ = THREE.MathUtils.clamp(targetCamZ + this.zoomOffset, 1.35, 7.2);
    this.camZCurrent = THREE.MathUtils.damp(this.camZCurrent, targetCamZ, 5.5, dt);
    this.camYCurrent = THREE.MathUtils.damp(this.camYCurrent, targetCamY, 5.5, dt);
    this.camXCurrent = THREE.MathUtils.damp(this.camXCurrent, targetCamX, 5.5, dt);
    this.lookYCurrent = THREE.MathUtils.damp(this.lookYCurrent, targetLookY, 5.5, dt);
    this.camera.position.set(
      this.camXCurrent,
      this.camYCurrent + Math.sin(t * 0.45) * 0.025,
      this.camZCurrent,
    );
    const lookX = rightSide ? this.camXCurrent * 0.88 : 0;
    this.camera.lookAt(lookX, this.lookYCurrent, 0);

    if (this.radarDish) {
      this.radarDish.rotation.y = t * 0.45;
    }
    if (this.riftGroup) {
      this.riftGroup.children[0].rotation.z = t * 0.25;
      this.riftGroup.children[1].rotation.z = -t * 0.38;
      const pulse = 1 + Math.sin(t * 2.2) * 0.04;
      this.riftGroup.children[2].scale.setScalar(pulse);
    }
    if (this.riftLight) {
      this.riftLight.intensity = 3.8 + Math.sin(t * 2.8) * 1.1;
    }
    if (this.timePalaceGroup && this.timePalaceGroup.visible) {
      for (let i = 0; i < this.palaceRings.length; i++) {
        this.palaceRings[i].rotation.z = t * (i % 2 === 0 ? 0.14 : -0.22);
      }
      for (let i = 0; i < this.palaceObelisks.length; i++) {
        const ob = this.palaceObelisks[i];
        ob.rotation.y = t * 0.55 + i * 0.9;
        ob.position.y = (i < 2 ? 2.4 : 3.4) + Math.sin(t * 1.4 + i * 1.2) * 0.22;
      }
    }
    if (this.cyberCityGroup && this.cyberCityGroup.visible) {
      for (let i = 0; i < this.cyberCityRings.length; i++) {
        this.cyberCityRings[i].rotation.z = t * (i % 2 === 0 ? 0.2 : -0.32);
      }
      for (let i = 0; i < this.cyberCityCubes.length; i++) {
        const cube = this.cyberCityCubes[i];
        cube.rotation.x = t * 0.65 + i * 0.7;
        cube.rotation.y = t * 0.9 + i * 0.5;
        cube.position.y += Math.sin(t * 1.8 + i * 1.1) * 0.0022 * (dt * 60);
      }
    }
    if (this.warzoneGroup && this.warzoneGroup.visible) {
      for (let i = 0; i < this.warzoneRings.length; i++) {
        this.warzoneRings[i].rotation.z = t * (i % 2 === 0 ? -0.22 : 0.35);
      }
      for (let i = 0; i < this.warzoneEmbers.length; i++) {
        const em = this.warzoneEmbers[i];
        em.rotation.x = t * 1.4 + i;
        em.rotation.y = t * 1.8 - i;
        em.position.y = 1.9 + (i % 3) * 0.85 + Math.sin(t * 2.1 + i * 0.9) * 0.28;
      }
    }
    if (this.banzeroGroup && this.banzeroGroup.visible) {
      for (let i = 0; i < this.banzeroRings.length; i++) {
        this.banzeroRings[i].rotation.z = t * (i % 2 === 0 ? 0.24 : -0.36);
      }
      for (let i = 0; i < this.banzeroCubes.length; i++) {
        const cube = this.banzeroCubes[i];
        cube.rotation.x = t * 0.72 + i * 0.8;
        cube.rotation.y = t * 1.05 + i * 0.5;
        cube.position.y += Math.sin(t * 1.9 + i * 1.1) * 0.0024 * (dt * 60);
      }
    }
    if (this.hiphopGroup && this.hiphopGroup.visible) {
      const beatPulse = Math.pow(Math.max(0, Math.sin(t * Math.PI * 1.8)), 4);
      for (let i = 0; i < this.hiphopRings.length; i++) {
        this.hiphopRings[i].rotation.z = t * (i % 2 === 0 ? 0.18 : -0.26);
      }
      for (let i = 0; i < this.hiphopWoofers.length; i++) {
        const sc = 1 + beatPulse * 0.12;
        this.hiphopWoofers[i].scale.set(sc, 1, sc);
      }
      for (let i = 0; i < this.hiphopEqBars.length; i++) {
        const bar = this.hiphopEqBars[i];
        const barH = 0.4 + Math.abs(Math.sin(t * 5.2 + i * 0.55)) * 1.1 + beatPulse * 0.55;
        bar.scale.y = barH;
        bar.position.y = 0.12 + barH * 0.5;
      }
    }
    this.dustPoints.rotation.y = t * 0.018;

    if (this.heroRig) {
      const studioAnim = this.currentState.studioAnim;
      animateHeroRig(this.heroRig, t, {
        speed:
          studioAnim === 'sprint' || studioAnim === 'glitch_run' || studioAnim === 'legend_run'
            ? 16
            : studioAnim === 'run'
              ? 10.5
              : studioAnim === 'walk' || studioAnim === 'hacker_walk' || studioAnim === 'street_walk'
                ? 6
                : 0,
        grounded: studioAnim !== 'jump' && studioAnim !== 'shadow_jump' && studioAnim !== 'style_jump',
        stance: studioAnim === 'crouch' ? 'crouch' : studioAnim === 'slide' ? 'slide' : 'stand',
        lobbyIdle: !this.currentState.emote && (!studioAnim || studioAnim === 'idle'),
        emote: studioAnim === 'emote' ? this.currentState.emote || 'emote_reality_surge' : this.currentState.emote,
        studioAnim,
        expression: this.currentState.expression ?? this.currentState.custom?.expression,
        lobbyEntranceAge: (performance.now() - this.heroRebuildAt) * 0.001,
      });
    }

    for (let i = 0; i < this.partyRigs.length; i++) {
      const r = this.partyRigs[i];
      if (r && r.group.parent) {
        animateHeroRig(r, t + i * 1.1, { speed: 0, grounded: true, lobbyIdle: true });
      }
    }

    this.frameCounter++;
    this.shadowUpdateAccum += dt;
    const shadowIntervalSec = highFpsMode ? 0.28 : 0.08;
    if (this.sunKeyLight.castShadow && this.shadowUpdateAccum >= shadowIntervalSec) {
      this.shadowUpdateAccum = 0;
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);
    recordRenderedFrame();

    scheduleHighFpsFrame({
      handle: this.frameHandle,
      targetFps: effectiveTargetFps,
      isSoftwareGl: this.isSoftwareGl,
      renderer: this.renderer,
      frameStartMs,
      callback: () => this.tick(),
    });
  }

  public dispose() {
    this.disposed = true;
    cancelScheduledFrame(this.frameHandle);
    window.removeEventListener('resize', this.onResizeBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    this.renderer.domElement.removeEventListener('wheel', this.onWheelBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
