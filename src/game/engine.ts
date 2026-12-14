import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { audioEngine } from './audio';
import {
  buildApacheModel,
  buildBuggyModel,
  buildDemonModel,
  buildSafeHouseCompound,
  buildWeaponViewModel,
  type ApacheModelHandle,
  type BuggyModelHandle,
  type DemonModelHandle,
} from './models';
import { getZoneNameAt, groundHeightAt, groundNormalAt, WORLD_OUTPOSTS } from './terrain';
import { createProceduralTexturePack, type ProceduralTexturePack } from './textures';
import {
  AMMO_RESUPPLY_PRICE,
  ARMOR_REPAIR_PRICE,
  ARMOR_TIERS,
  computeWeaponStats,
  createDefaultCustomization,
  DEMON_CATALOG,
  MAX_MEDKITS,
  MEDKIT_HEAL_AMOUNT,
  MEDKIT_PRICE,
  SAFE_HOUSE_RADIUS,
  WEAPON_CATALOG,
  WORLD_BOUNDARY,
  type ControlMode,
  type DemonType,
  type HudSnapshot,
  type KillFeedItem,
  type RadarBlip,
  type SavedPlayerProgress,
  type WeaponCustomization,
  type WeaponId,
} from './types';

// Reusable module-scope math helpers (Zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _mat = new THREE.Matrix4();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

const STORAGE_KEY = 'doom_hellscape_save_v1';

interface DemonEntity {
  id: number;
  type: DemonType;
  model: DemonModelHandle;
  hp: number;
  maxHp: number;
  velocity: THREE.Vector3;
  attackTimer: number;
  animPhase: number;
  homeX: number;
  homeZ: number;
  burnTimer: number;
}

interface ProjectileEntity {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  fromPlayer: boolean;
  damage: number;
  splashRadius: number;
  life: number;
  color: number;
  incendiary: boolean;
}

interface ParticleEntity {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

interface TracerEntity {
  line: THREE.Line;
  life: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onKillFeed: (item: KillFeedItem) => void;
  onOpenSafeHouse: () => void;
  onOpenCustomizer: () => void;
  onPauseMenu: () => void;
  onToast: (msg: string) => void;
}

export class DoomOpenWorldEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTexturePack;
  private isSoftwareGl = false;

  private frameId = 0;
  private disposed = false;
  private paused = true;
  private menuOpen = false;
  private clock = new THREE.Clock();

  // Input state
  private keys: Record<string, boolean> = {};
  private mouseDownLeft = false;
  private mouseDownRight = false;
  private pointerLocked = false;

  // Player state
  private playerPos = new THREE.Vector3(0, 0, 14);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private playerPitch = 0;
  private onGround = true;
  private hp = 100;
  private maxHp = 100;
  private armor = 50;
  private armorLevel = 1;
  private cash = 0;
  private kills = 0;
  private medKits = 1;
  private timeSinceHurt = 10;
  private isDead = false;
  private deathTimer = 0;
  private hitMarkerTime = 0;
  private damageFlashTime = 0;
  private healFlashTime = 0;

  // Weapons & Customization
  private ownedWeapons: WeaponId[] = ['pistol'];
  private equippedWeapons: WeaponId[] = ['pistol'];
  private activeSlot = 0;
  private ammoInMag: Record<WeaponId, number> = {} as Record<WeaponId, number>;
  private ammoReserve: Record<WeaponId, number> = {} as Record<WeaponId, number>;
  private customizations: Record<WeaponId, WeaponCustomization> = {} as Record<WeaponId, WeaponCustomization>;
  private unlockedAttachments: Record<WeaponId, string[]> = {} as Record<WeaponId, string[]>;
  private fireCooldown = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private reloadDuration = 1.2;
  private recoilOffset = 0;
  private weaponSwayPhase = 0;
  private viewModelAnchor = new THREE.Group();
  private currentViewModel: { group: THREE.Group; muzzlePoint: THREE.Object3D; laserBeam: THREE.Mesh | null } | null = null;
  private muzzleFlashLight!: THREE.PointLight;
  private muzzleFlashTimer = 0;

  // Vehicles
  private controlMode: ControlMode = 'foot';
  private cockpitView = false;
  private buggy!: BuggyModelHandle;
  private buggyPos = new THREE.Vector3(-12, 0, 16);
  private buggyYaw = -0.35;
  private buggySpeed = 0;
  private buggySteer = 0;
  private buggyHp = 450;
  private buggyMaxHp = 450;
  private buggyFireCd = 0;

  private apache!: ApacheModelHandle;
  private apachePos = new THREE.Vector3(18, 0.25, -8);
  private apacheVel = new THREE.Vector3();
  private apacheYaw = 0.6;
  private apachePitch = 0;
  private apacheRoll = 0;
  private apacheRotorSpeed = 0.5;
  private apacheHp = 750;
  private apacheMaxHp = 750;
  private apacheGunCd = 0;
  private apacheRocketCd = 0;

  // Safe house & Outposts
  private armoryPos = new THREE.Vector3(-14, 0, -10);
  private helipadPos = new THREE.Vector3(18, 0.25, -8);

  // Entities
  private demons: DemonEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private particles: ParticleEntity[] = [];
  private tracers: TracerEntity[] = [];
  private nextEntityId = 1;
  private spawnTimer = 0;
  private hudSyncTimer = 0;
  private killFeedSeq = 1;

  // Shared geometries for projectiles/particles
  private projGeo = new THREE.SphereGeometry(0.24, 8, 8);
  private rocketGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.72, 8);
  private particleGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.initDefaultInventory();
    this.loadProgress();
    this.initRendererAndScene();
    this.buildWorld();
    this.rebuildWeaponViewModel();
    this.spawnInitialDemons();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.pushHudSnapshot();
    this.startLoop();
  }

  private initDefaultInventory() {
    (Object.keys(WEAPON_CATALOG) as WeaponId[]).forEach((id) => {
      const def = WEAPON_CATALOG[id];
      this.customizations[id] = createDefaultCustomization();
      this.unlockedAttachments[id] = ['iron', 'standard', 'none', 'uac_matte'];
      this.ammoInMag[id] = def.magSize;
      this.ammoReserve[id] = def.reserveMax;
    });
  }

  private loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<SavedPlayerProgress>;
      if (typeof saved.cash === 'number') this.cash = saved.cash;
      if (typeof saved.kills === 'number') this.kills = saved.kills;
      if (typeof saved.armorLevel === 'number') {
        this.armorLevel = Math.min(ARMOR_TIERS.length, Math.max(1, saved.armorLevel));
        this.armor = ARMOR_TIERS[this.armorLevel - 1].maxArmor;
      }
      if (typeof saved.medKits === 'number') {
        this.medKits = Math.min(MAX_MEDKITS, Math.max(0, saved.medKits));
      }
      if (Array.isArray(saved.ownedWeapons) && saved.ownedWeapons.length > 0) {
        this.ownedWeapons = saved.ownedWeapons.filter((w) => w in WEAPON_CATALOG);
      }
      if (Array.isArray(saved.equippedWeapons) && saved.equippedWeapons.length > 0) {
        this.equippedWeapons = saved.equippedWeapons.filter((w) => this.ownedWeapons.includes(w)).slice(0, 3);
      }
      if (this.equippedWeapons.length === 0) this.equippedWeapons = ['pistol'];
      if (saved.customizations) {
        for (const id of Object.keys(saved.customizations) as WeaponId[]) {
          if (this.customizations[id]) {
            this.customizations[id] = { ...this.customizations[id], ...saved.customizations[id] };
          }
        }
      }
      if (saved.unlockedAttachments) {
        for (const id of Object.keys(saved.unlockedAttachments) as WeaponId[]) {
          if (Array.isArray(saved.unlockedAttachments[id])) {
            this.unlockedAttachments[id] = saved.unlockedAttachments[id];
          }
        }
      }
      // Refresh magazine sizes according to loaded customizations
      for (const id of this.ownedWeapons) {
        const stats = computeWeaponStats(id, this.customizations[id]);
        this.ammoInMag[id] = stats.magSize;
        this.ammoReserve[id] = stats.reserveMax;
      }
    } catch {
      // Ignore corrupt save
    }
  }

  public saveProgress() {
    try {
      const data: SavedPlayerProgress = {
        cash: this.cash,
        kills: this.kills,
        armorLevel: this.armorLevel,
        medKits: this.medKits,
        ownedWeapons: this.ownedWeapons,
        equippedWeapons: this.equippedWeapons,
        customizations: this.customizations,
        unlockedAttachments: this.unlockedAttachments,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }

  public resetProgress() {
    localStorage.removeItem(STORAGE_KEY);
    this.cash = 0;
    this.kills = 0;
    this.armorLevel = 1;
    this.armor = ARMOR_TIERS[0].maxArmor;
    this.hp = this.maxHp;
    this.medKits = 1;
    this.ownedWeapons = ['pistol'];
    this.equippedWeapons = ['pistol'];
    this.activeSlot = 0;
    this.initDefaultInventory();
    this.rebuildWeaponViewModel();
    this.pushHudSnapshot();
  }

  private initRendererAndScene() {
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1110);
    this.scene.fog = new THREE.FogExp2(0x1a1110, 0.0024);

    // Studio PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTexturePack(maxAniso);

    const aspect = (this.container.clientWidth || window.innerWidth) / (this.container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(75, aspect, 0.1, 1100);
    this.scene.add(this.camera);

    // Viewmodel anchor attached to camera
    this.viewModelAnchor.position.set(0.24, -0.22, -0.42);
    this.camera.add(this.viewModelAnchor);

    this.muzzleFlashLight = new THREE.PointLight(0xffaa44, 0, 14, 2);
    this.muzzleFlashLight.position.set(0.2, -0.1, -1.0);
    this.camera.add(this.muzzleFlashLight);

    // 3-Point Outdoor Volcanic Lighting
    const hemi = new THREE.HemisphereLight(0x7c8ea6, 0x3b180e, 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffd0a0, 2.25);
    sun.position.set(110, 145, 75);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 420;
    const d = 140;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);

    const rimLight = new THREE.DirectionalLight(0xef4444, 0.55);
    rimLight.position.set(-120, 60, -140);
    this.scene.add(rimLight);
  }

  private buildWorld() {
    // 1. Atmospheric Volcanic Sky Dome
    const skyGeo = new THREE.SphereGeometry(880, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x0b0e14) },
        midColor: { value: new THREE.Color(0x2a1412) },
        horizonColor: { value: new THREE.Color(0x6b2814) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.22, max(h, 0.0)));
          col = mix(col, topColor, smoothstep(0.22, 0.72, max(h, 0.0)));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(skyDome);

    // 2. Open-World Displaced Terrain (1500m x 1500m)
    const segs = 170;
    const size = 1520;
    const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const _col = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const y = groundHeightAt(x, z);
      posAttr.setY(i, y);

      const distSafe = Math.hypot(x, z);
      const distHell = Math.hypot(x - 20, z - 310);
      if (distSafe < 48) {
        _col.setRGB(0.68, 0.72, 0.75);
      } else if (distHell < 90) {
        _col.setRGB(0.95, 0.42, 0.28);
      } else if (y > 14) {
        _col.setRGB(0.55, 0.48, 0.46);
      } else {
        _col.setRGB(0.85, 0.74, 0.68);
      }
      colors[i * 3] = _col.r;
      colors[i * 3 + 1] = _col.g;
      colors[i * 3 + 2] = _col.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      map: this.textures.basaltColor,
      normalMap: this.textures.basaltNormal,
      roughnessMap: this.textures.basaltRoughness,
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.06,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // 3. Safe House Bastion at (0, 0)
    const safeHouse = buildSafeHouseCompound(this.textures, this.isSoftwareGl);
    this.armoryPos.copy(safeHouse.armoryPos);
    this.helipadPos.copy(safeHouse.helipadPos);
    this.scene.add(safeHouse.group);

    // 4. Outpost Landmarks & Lava Caldera
    this.buildOutpostStructures();

    // 5. Instanced Basalt Boulders & Scorched Spires across Open World
    this.buildInstancedRocksAndSpires();

    // 6. Spawn Player Vehicles: AH-64 Apache on Helipad + Armored Recon Buggy in Motor Pool
    this.apache = buildApacheModel(this.textures, this.isSoftwareGl);
    this.apachePos.set(this.helipadPos.x, groundHeightAt(this.helipadPos.x, this.helipadPos.z) + 0.25, this.helipadPos.z);
    this.apache.group.position.copy(this.apachePos);
    this.apache.group.rotation.y = this.apacheYaw;
    this.scene.add(this.apache.group);

    this.buggy = buildBuggyModel(this.textures, this.isSoftwareGl);
    this.buggyPos.set(-12, groundHeightAt(-12, 18) + 0.14, 18);
    this.buggy.group.position.copy(this.buggyPos);
    this.buggy.group.rotation.y = this.buggyYaw;
    this.scene.add(this.buggy.group);

    // Initial player spawn right inside Safe House courtyard facing the vehicles & world
    this.playerPos.set(0, groundHeightAt(0, 12), 12);
    this.playerYaw = Math.PI;
  }

  private buildOutpostStructures() {
    const steelMat = new THREE.MeshStandardMaterial({
      map: this.textures.uacSteelColor,
      normalMap: this.textures.uacSteelNormal,
      roughness: 0.48,
      metalness: 0.65,
    });
    const darkObsidianMat = new THREE.MeshStandardMaterial({
      color: 0x161214,
      roughness: 0.55,
      metalness: 0.3,
    });
    const lavaMat = new THREE.MeshStandardMaterial({
      map: this.textures.lavaColor,
      emissive: 0xff4500,
      emissiveMap: this.textures.lavaColor,
      emissiveIntensity: 1.5,
      roughness: 0.3,
    });

    for (const op of WORLD_OUTPOSTS) {
      if (op.id === 'safehouse') continue;
      const gy = groundHeightAt(op.x, op.z);
      const group = new THREE.Group();
      group.position.set(op.x, gy, op.z);

      if (op.id === 'hell_citadel') {
        // Towering Obsidian Hellgate Arch
        for (const sx of [-9, 9]) {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.5, 22, 4.5), darkObsidianMat);
          pillar.position.set(sx, 11, 0);
          pillar.castShadow = !this.isSoftwareGl;
          group.add(pillar);
        }
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(24, 4, 5), darkObsidianMat);
        lintel.position.set(0, 23, 0);
        group.add(lintel);

        const portal = new THREE.Mesh(
          new THREE.PlaneGeometry(14.5, 20),
          new THREE.MeshBasicMaterial({ color: 0xdc2626, side: THREE.DoubleSide, transparent: true, opacity: 0.72 }),
        );
        portal.position.set(0, 10.5, 0);
        group.add(portal);

        const pLight = new THREE.PointLight(0xef4444, 30, 65, 1.5);
        pLight.position.set(0, 11, 2);
        group.add(pLight);
      } else if (op.id === 'lava_ridge') {
        // Molten Caldera Pool
        const pool = new THREE.Mesh(new THREE.CylinderGeometry(28, 30, 0.35, 24), lavaMat);
        pool.position.y = 0.12;
        group.add(pool);
        const rimLight = new THREE.PointLight(0xf97316, 25, 60, 1.5);
        rimLight.position.set(0, 6, 0);
        group.add(rimLight);
      } else {
        // UAC Industrial Outpost Tower + Reactor Core
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(22, 24, 0.4, 16), steelMat);
        pad.position.y = 0.15;
        pad.receiveShadow = true;
        group.add(pad);

        const tower = new THREE.Mesh(new THREE.BoxGeometry(8, 16, 8), steelMat);
        tower.position.set(-8, 8, -8);
        tower.castShadow = !this.isSoftwareGl;
        group.add(tower);

        const coreColor = op.id === 'reactor_ruins' ? 0x06b6d4 : 0xf59e0b;
        const core = new THREE.Mesh(
          new THREE.CylinderGeometry(1.4, 1.4, 14, 12),
          new THREE.MeshStandardMaterial({ color: coreColor, emissive: coreColor, emissiveIntensity: 1.6 }),
        );
        core.position.set(6, 7, 4);
        group.add(core);
      }

      this.scene.add(group);
    }
  }

  private buildInstancedRocksAndSpires() {
    const rockCount = 210;
    const rockGeo = new THREE.DodecahedronGeometry(2.2, 1);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x3b2f2c,
      roughness: 0.92,
      metalness: 0.08,
    });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rocks.castShadow = !this.isSoftwareGl;
    rocks.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    let placed = 0;

    for (let i = 0; i < rockCount * 3 && placed < rockCount; i++) {
      const angle = (i * 2.39996) % (Math.PI * 2);
      const radius = 58 + ((i * 37) % 490);
      const rx = Math.cos(angle) * radius;
      const rz = Math.sin(angle) * radius;

      // Avoid placing rocks directly inside outpost pads
      if (WORLD_OUTPOSTS.some((op) => Math.hypot(rx - op.x, rz - op.z) < op.radius + 6)) continue;

      const s = 0.75 + ((i * 13) % 100) / 55;
      const gy = groundHeightAt(rx, rz);
      dummy.position.set(rx, gy + s * 0.6, rz);
      dummy.rotation.set(((i * 7) % 10) * 0.2, ((i * 11) % 31) * 0.2, 0);
      dummy.scale.set(s * 1.2, s * 0.85, s);
      dummy.updateMatrix();
      rocks.setMatrixAt(placed, dummy.matrix);

      const shade = 0.82 + ((i * 19) % 30) / 100;
      tint.setRGB(shade, shade * 0.9, shade * 0.86);
      rocks.setColorAt(placed, tint);
      placed++;
    }
    rocks.count = placed;
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    this.scene.add(rocks);

    // Jagged Obsidian Volcanic Spires
    const spireCount = 110;
    const spireGeo = new THREE.ConeGeometry(3.2, 16, 6);
    const spireMat = new THREE.MeshStandardMaterial({
      color: 0x241b1a,
      roughness: 0.88,
      metalness: 0.14,
    });
    const spires = new THREE.InstancedMesh(spireGeo, spireMat, spireCount);
    spires.castShadow = !this.isSoftwareGl;
    spires.receiveShadow = true;

    let sPlaced = 0;
    for (let i = 0; i < spireCount * 3 && sPlaced < spireCount; i++) {
      const angle = (i * 1.718) % (Math.PI * 2);
      const radius = 110 + ((i * 53) % 440);
      const rx = Math.cos(angle) * radius;
      const rz = Math.sin(angle) * radius;
      if (WORLD_OUTPOSTS.some((op) => Math.hypot(rx - op.x, rz - op.z) < op.radius + 10)) continue;

      const s = 0.8 + ((i * 17) % 100) / 70;
      const gy = groundHeightAt(rx, rz);
      dummy.position.set(rx, gy + 6 * s, rz);
      dummy.rotation.set(0, i * 0.5, ((i % 5) - 2) * 0.08);
      dummy.scale.set(s, s * (0.9 + (i % 3) * 0.25), s);
      dummy.updateMatrix();
      spires.setMatrixAt(sPlaced, dummy.matrix);
      sPlaced++;
    }
    spires.count = sPlaced;
    spires.instanceMatrix.needsUpdate = true;
    spires.computeBoundingSphere();
    this.scene.add(spires);
  }

  private spawnInitialDemons() {
    // Immediate patrol wave around Safe House outer rim (65m–160m) + Outpost squads
    const initialTypes: DemonType[] = [
      'imp', 'hell_soldier', 'imp', 'hell_soldier', 'pinky',
      'hell_soldier', 'imp', 'cacodemon', 'hell_soldier', 'pinky',
      'imp', 'hell_soldier', 'cacodemon', 'mancubus',
    ];
    for (let i = 0; i < initialTypes.length; i++) {
      const angle = (i / initialTypes.length) * Math.PI * 2;
      const dist = 68 + (i % 4) * 28;
      this.spawnDemonAt(initialTypes[i], Math.cos(angle) * dist, Math.sin(angle) * dist);
    }

    // Outpost defenders & Baron of Hell at South Hellgate Citadel
    for (const op of WORLD_OUTPOSTS) {
      if (op.id === 'safehouse') continue;
      const squad: DemonType[] =
        op.threatLevel >= 3
          ? ['baron', 'mancubus', 'cacodemon', 'hell_soldier', 'pinky']
          : op.threatLevel === 2
            ? ['mancubus', 'cacodemon', 'hell_soldier', 'pinky', 'imp']
            : ['hell_soldier', 'hell_soldier', 'imp', 'pinky'];
      squad.forEach((dt, idx) => {
        const a = (idx / squad.length) * Math.PI * 2;
        this.spawnDemonAt(dt, op.x + Math.cos(a) * 18, op.z + Math.sin(a) * 18);
      });
    }
  }

  private spawnDemonAt(type: DemonType, x: number, z: number) {
    const def = DEMON_CATALOG[type];
    const model = buildDemonModel(type, this.isSoftwareGl);
    const gy = groundHeightAt(x, z);
    model.group.position.set(x, gy + (def.flying ? 2.8 : 0), z);
    this.scene.add(model.group);

    this.demons.push({
      id: this.nextEntityId++,
      type,
      model,
      hp: def.maxHp,
      maxHp: def.maxHp,
      velocity: new THREE.Vector3(),
      attackTimer: 0.6 + Math.random() * 1.0,
      animPhase: Math.random() * Math.PI * 2,
      homeX: x,
      homeZ: z,
      burnTimer: 0,
    });
  }

  public rebuildWeaponViewModel() {
    if (this.currentViewModel) {
      this.viewModelAnchor.remove(this.currentViewModel.group);
      this.currentViewModel = null;
    }
    const weaponId = this.getActiveWeaponId();
    const custom = this.customizations[weaponId];
    const vm = buildWeaponViewModel(weaponId, custom);
    this.currentViewModel = vm;
    this.viewModelAnchor.add(vm.group);
    this.viewModelAnchor.visible = this.controlMode === 'foot';
  }

  private getActiveWeaponId(): WeaponId {
    return this.equippedWeapons[this.activeSlot] ?? this.equippedWeapons[0] ?? 'pistol';
  }

  // --- PUBLIC ACTIONS CALLED FROM REACT UI ---

  public setPaused(p: boolean) {
    this.paused = p;
    if (p && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
  }

  public setMenuOpen(open: boolean) {
    this.menuOpen = open;
    if (open && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
  }

  public requestPointerLock() {
    if (this.paused || this.menuOpen) return;
    this.renderer.domElement.requestPointerLock?.();
  }

  public getStateSnapshot() {
    return {
      cash: this.cash,
      hp: this.hp,
      maxHp: this.maxHp,
      armor: this.armor,
      armorLevel: this.armorLevel,
      medKits: this.medKits,
      ownedWeapons: [...this.ownedWeapons],
      equippedWeapons: [...this.equippedWeapons],
      activeSlot: this.activeSlot,
      customizations: { ...this.customizations },
      unlockedAttachments: { ...this.unlockedAttachments },
      ammoInMag: { ...this.ammoInMag },
      ammoReserve: { ...this.ammoReserve },
      buggyHp: this.buggyHp,
      apacheHp: this.apacheHp,
    };
  }

  public buyOrEquipWeapon(weaponId: WeaponId, targetSlot?: number): { ok: boolean; message: string } {
    const def = WEAPON_CATALOG[weaponId];
    if (!this.ownedWeapons.includes(weaponId)) {
      if (this.cash < def.price) {
        return { ok: false, message: `Need $${def.price - this.cash} more to purchase ${def.name}.` };
      }
      this.cash -= def.price;
      this.ownedWeapons.push(weaponId);
      const stats = computeWeaponStats(weaponId, this.customizations[weaponId]);
      this.ammoInMag[weaponId] = stats.magSize;
      this.ammoReserve[weaponId] = stats.reserveMax;
      audioEngine.playCashReward();

      if (this.equippedWeapons.length < 3) {
        this.equippedWeapons.push(weaponId);
        this.activeSlot = this.equippedWeapons.length - 1;
      } else if (typeof targetSlot === 'number' && targetSlot >= 0 && targetSlot < 3) {
        this.equippedWeapons[targetSlot] = weaponId;
        this.activeSlot = targetSlot;
      }
      this.rebuildWeaponViewModel();
      this.saveProgress();
      this.pushHudSnapshot();
      return { ok: true, message: `Purchased ${def.name}` };
    }

    // Already owned — equip into active/target slot (max 3 weapons held)
    const existingIdx = this.equippedWeapons.indexOf(weaponId);
    if (existingIdx !== -1) {
      this.activeSlot = existingIdx;
      this.rebuildWeaponViewModel();
      this.saveProgress();
      this.pushHudSnapshot();
      return { ok: true, message: `Selected ${def.name}` };
    }

    if (this.equippedWeapons.length < 3) {
      this.equippedWeapons.push(weaponId);
      this.activeSlot = this.equippedWeapons.length - 1;
    } else {
      const slot = typeof targetSlot === 'number' && targetSlot >= 0 && targetSlot < 3 ? targetSlot : this.activeSlot;
      this.equippedWeapons[slot] = weaponId;
      this.activeSlot = slot;
    }
    this.rebuildWeaponViewModel();
    this.saveProgress();
    this.pushHudSnapshot();
    return { ok: true, message: `Equipped ${def.name} in Slot ${this.activeSlot + 1}` };
  }

  public applyCustomization(
    weaponId: WeaponId,
    slotKey: keyof WeaponCustomization,
    optionId: string,
    price: number,
  ): { ok: boolean; message: string } {
    const unlocked = this.unlockedAttachments[weaponId] || [];
    const alreadyUnlocked = unlocked.includes(`${slotKey}:${optionId}`) || price === 0;
    if (!alreadyUnlocked) {
      if (this.cash < price) {
        return { ok: false, message: `Insufficient funds ($${price} required).` };
      }
      this.cash -= price;
      unlocked.push(`${slotKey}:${optionId}`);
      this.unlockedAttachments[weaponId] = unlocked;
      audioEngine.playCashReward();
    }

    this.customizations[weaponId] = {
      ...this.customizations[weaponId],
      [slotKey]: optionId,
    };

    const stats = computeWeaponStats(weaponId, this.customizations[weaponId]);
    this.ammoInMag[weaponId] = Math.min(this.ammoInMag[weaponId], stats.magSize);
    if (slotKey === 'magazine') {
      this.ammoInMag[weaponId] = stats.magSize;
      this.ammoReserve[weaponId] = stats.reserveMax;
    }

    if (weaponId === this.getActiveWeaponId()) {
      this.rebuildWeaponViewModel();
    }
    this.saveProgress();
    this.pushHudSnapshot();
    return { ok: true, message: 'Weapon configuration updated' };
  }

  public upgradeArmor(): { ok: boolean; message: string } {
    if (this.armorLevel >= ARMOR_TIERS.length) {
      return { ok: false, message: 'Armor is already at maximum Sentinel tier.' };
    }
    const nextTier = ARMOR_TIERS[this.armorLevel];
    if (this.cash < nextTier.upgradeCost) {
      return { ok: false, message: `Need $${nextTier.upgradeCost - this.cash} more.` };
    }
    this.cash -= nextTier.upgradeCost;
    this.armorLevel = nextTier.level;
    this.armor = nextTier.maxArmor;
    audioEngine.playCashReward();
    this.saveProgress();
    this.pushHudSnapshot();
    return { ok: true, message: `Upgraded to ${nextTier.name}` };
  }

  public repairArmor(): { ok: boolean; message: string } {
    const tier = ARMOR_TIERS[this.armorLevel - 1];
    if (this.armor >= tier.maxArmor) {
      return { ok: false, message: 'Armor plating is already at 100%.' };
    }
    if (this.cash < ARMOR_REPAIR_PRICE) {
      return { ok: false, message: `Need $${ARMOR_REPAIR_PRICE} to repair armor.` };
    }
    this.cash -= ARMOR_REPAIR_PRICE;
    this.armor = tier.maxArmor;
    audioEngine.playCashReward();
    this.saveProgress();
    this.pushHudSnapshot();
    return { ok: true, message: 'Armor fully restored' };
  }

  public buyMedKit(): { ok: boolean; message: string } {
    if (this.medKits >= MAX_MEDKITS) {
      return { ok: false, message: `Carrying maximum ${MAX_MEDKITS} Med Kits.` };
    }
    if (this.cash < MEDKIT_PRICE) {
      return { ok: false, message: `Need $${MEDKIT_PRICE} for a Med Kit.` };
    }
    this.cash -= MEDKIT_PRICE;
    this.medKits += 1;
    audioEngine.playCashReward();
    this.saveProgress();
    this.pushHudSnapshot();
    return { ok: true, message: 'Purchased Bio-Stim Med Kit' };
  }

  public buyAmmoResupply(): { ok: boolean; message: string } {
    if (this.cash < AMMO_RESUPPLY_PRICE) {
      return { ok: false, message: `Need $${AMMO_RESUPPLY_PRICE} for full ammo resupply.` };
    }
    this.cash -= AMMO_RESUPPLY_PRICE;
    for (const id of this.ownedWeapons) {
      const stats = computeWeaponStats(id, this.customizations[id]);
      this.ammoInMag[id] = stats.magSize;
      this.ammoReserve[id] = stats.reserveMax;
    }
    this.buggyHp = this.buggyMaxHp;
    this.apacheHp = this.apacheMaxHp;
    audioEngine.playCashReward();
    this.saveProgress();
    this.pushHudSnapshot();
    return { ok: true, message: 'All weapons & vehicle armor resupplied' };
  }

  public useMedKit() {
    if (this.isDead || this.medKits <= 0 || this.hp >= this.maxHp) return;
    this.medKits -= 1;
    this.hp = Math.min(this.maxHp, this.hp + MEDKIT_HEAL_AMOUNT);
    this.healFlashTime = 0.55;
    audioEngine.playHeal();
    this.saveProgress();
    this.pushHudSnapshot();
  }

  public respawnAtSafeHouse() {
    this.isDead = false;
    this.hp = this.maxHp;
    this.armor = ARMOR_TIERS[this.armorLevel - 1].maxArmor;
    this.controlMode = 'foot';
    this.viewModelAnchor.visible = true;
    this.playerPos.set(0, groundHeightAt(0, 12), 12);
    this.playerVel.set(0, 0, 0);
    this.buggyHp = this.buggyMaxHp;
    this.apacheHp = this.apacheMaxHp;
    this.pushHudSnapshot();
  }

  // --- INPUT & EVENTS ---

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.paused) return;
    this.keys[e.code] = true;

    if (e.code === 'Escape') {
      if (!this.menuOpen) {
        this.callbacks.onPauseMenu();
      }
      return;
    }

    if (this.menuOpen) return;

    if (e.code === 'Digit1') this.switchWeaponSlot(0);
    if (e.code === 'Digit2') this.switchWeaponSlot(1);
    if (e.code === 'Digit3') this.switchWeaponSlot(2);
    if (e.code === 'KeyR' && this.controlMode === 'foot') this.startReload();
    if (e.code === 'KeyH') this.useMedKit();
    if (e.code === 'KeyC' && this.controlMode === 'foot') {
      this.callbacks.onOpenCustomizer();
    }
    if (e.code === 'KeyB') {
      if (this.isInsideSafeHouse()) {
        this.callbacks.onOpenSafeHouse();
      } else {
        this.callbacks.onToast('Return to Safe House Bastion to access the Armory Shop.');
      }
    }
    if (e.code === 'KeyE') {
      this.handleInteractKey();
    }
    if (e.code === 'KeyV' && this.controlMode !== 'foot') {
      this.cockpitView = !this.cockpitView;
      this.pushHudSnapshot();
    }
    if (e.code === 'KeyF' && this.controlMode === 'apache') {
      this.fireApacheRockets();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.paused || this.menuOpen || !this.pointerLocked) return;
    const sens = this.mouseDownRight && this.controlMode === 'foot' ? 0.0013 : 0.0021;
    this.playerYaw -= e.movementX * sens;
    this.playerPitch = THREE.MathUtils.clamp(
      this.playerPitch - e.movementY * sens,
      -Math.PI * 0.46,
      Math.PI * 0.46,
    );
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.paused || this.menuOpen) return;
    if (!this.pointerLocked && e.target === this.renderer.domElement) {
      this.requestPointerLock();
    }
    if (e.button === 0) {
      this.mouseDownLeft = true;
      if (this.controlMode === 'foot') this.tryFireFootWeapon(true);
    } else if (e.button === 2) {
      this.mouseDownRight = true;
      if (this.controlMode === 'apache') {
        this.fireApacheRockets();
      }
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.mouseDownLeft = false;
    if (e.button === 2) this.mouseDownRight = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.paused || this.menuOpen || this.controlMode !== 'foot') return;
    if (this.equippedWeapons.length <= 1) return;
    const dir = e.deltaY > 0 ? 1 : -1;
    const next = (this.activeSlot + dir + this.equippedWeapons.length) % this.equippedWeapons.length;
    this.switchWeaponSlot(next);
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.pushHudSnapshot();
  };

  private onContextMenu = (e: MouseEvent) => e.preventDefault();

  private onResize = () => {
    if (!this.container || this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('wheel', this.onWheel);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
  }

  private switchWeaponSlot(slot: number) {
    if (slot < 0 || slot >= this.equippedWeapons.length || slot === this.activeSlot) return;
    this.activeSlot = slot;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.rebuildWeaponViewModel();
    this.pushHudSnapshot();
  }

  private isInsideSafeHouse(): boolean {
    return Math.hypot(this.playerPos.x, this.playerPos.z) <= SAFE_HOUSE_RADIUS;
  }

  private handleInteractKey() {
    if (this.controlMode === 'buggy') {
      // Exit buggy to the side
      this.controlMode = 'foot';
      this.viewModelAnchor.visible = true;
      this.playerPos.set(
        this.buggyPos.x - Math.cos(this.buggyYaw) * 2.8,
        groundHeightAt(this.buggyPos.x, this.buggyPos.z),
        this.buggyPos.z + Math.sin(this.buggyYaw) * 2.8,
      );
      this.playerVel.set(0, 0, 0);
      this.pushHudSnapshot();
      return;
    }
    if (this.controlMode === 'apache') {
      const gy = groundHeightAt(this.apachePos.x, this.apachePos.z);
      if (this.apachePos.y - gy > 5.5) {
        this.callbacks.onToast('Descend closer to the ground ([C] / [Ctrl]) before exiting the AH-64 Apache.');
        return;
      }
      this.controlMode = 'foot';
      this.viewModelAnchor.visible = true;
      this.playerPos.set(this.apachePos.x - 3.6, gy, this.apachePos.z);
      this.playerVel.set(0, 0, 0);
      this.pushHudSnapshot();
      return;
    }

    // Check distance to Armory Terminal
    if (this.playerPos.distanceTo(this.armoryPos) < 6.5 || this.isInsideSafeHouse()) {
      const distApache = this.playerPos.distanceTo(this.apachePos);
      const distBuggy = this.playerPos.distanceTo(this.buggyPos);
      if (distApache < 6.2) {
        this.enterApache();
        return;
      }
      if (distBuggy < 5.5) {
        this.enterBuggy();
        return;
      }
      if (this.playerPos.distanceTo(this.armoryPos) < 8.5) {
        this.callbacks.onOpenSafeHouse();
        return;
      }
    }

    // Anywhere in world: enter nearby vehicle
    if (this.playerPos.distanceTo(this.apachePos) < 6.8) {
      this.enterApache();
    } else if (this.playerPos.distanceTo(this.buggyPos) < 5.8) {
      this.enterBuggy();
    } else if (this.isInsideSafeHouse()) {
      this.callbacks.onOpenSafeHouse();
    }
  }

  private enterBuggy() {
    this.controlMode = 'buggy';
    this.cockpitView = false;
    this.viewModelAnchor.visible = false;
    this.playerYaw = this.buggyYaw;
    this.playerPitch = -0.14;
    this.callbacks.onToast('Driving UAC Recon 4x4 · [LMB] Roof Turret · [Shift] Boost · [V] Cam · [E] Exit');
    this.pushHudSnapshot();
  }

  private enterApache() {
    this.controlMode = 'apache';
    this.cockpitView = false;
    this.viewModelAnchor.visible = false;
    this.playerYaw = this.apacheYaw;
    this.playerPitch = -0.18;
    this.callbacks.onToast('Piloting AH-64 Apache · [Space] Ascend · [C/Ctrl] Descend · [LMB] 30mm Cannon · [RMB/F] Rockets · [V] Cockpit');
    this.pushHudSnapshot();
  }

  // --- COMBAT & WEAPONS ---

  private startReload() {
    if (this.isReloading) return;
    const id = this.getActiveWeaponId();
    const stats = computeWeaponStats(id, this.customizations[id]);
    if (this.ammoInMag[id] >= stats.magSize || this.ammoReserve[id] <= 0) return;
    this.isReloading = true;
    this.reloadDuration = stats.reloadTime;
    this.reloadTimer = stats.reloadTime;
    audioEngine.playReload();
  }

  private tryFireFootWeapon(isInitialClick: boolean) {
    if (this.isDead || this.isReloading || this.fireCooldown > 0) return;
    const weaponId = this.getActiveWeaponId();
    const def = WEAPON_CATALOG[weaponId];
    if (!isInitialClick && !def.automatic) return;

    if (this.ammoInMag[weaponId] <= 0) {
      this.startReload();
      return;
    }

    const custom = this.customizations[weaponId];
    const stats = computeWeaponStats(weaponId, custom);

    this.ammoInMag[weaponId] -= 1;
    this.fireCooldown = 1 / stats.fireRate;
    this.recoilOffset = Math.min(0.16, this.recoilOffset + stats.recoil * 1.4);
    this.playerPitch = Math.min(Math.PI * 0.45, this.playerPitch + stats.recoil * 0.22);
    this.muzzleFlashLight.intensity = 10;
    this.muzzleFlashTimer = 0.055;

    audioEngine.playWeaponFire(weaponId, custom.barrel === 'suppressor');

    const muzzleWorld = new THREE.Vector3();
    if (this.currentViewModel) {
      this.currentViewModel.muzzlePoint.getWorldPosition(muzzleWorld);
    } else {
      muzzleWorld.copy(this.camera.position);
    }

    const adsSpreadMul = this.mouseDownRight ? 0.42 : 1.0;
    const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();

    for (let p = 0; p < stats.pellets; p++) {
      const spread = stats.spread * adsSpreadMul;
      const sx = (Math.random() - 0.5) * 2 * spread;
      const sy = (Math.random() - 0.5) * 2 * spread;
      const sz = (Math.random() - 0.5) * 2 * spread;
      const shotDir = camDir.clone().add(_v1.set(sx, sy, sz)).normalize();

      if (stats.projectileSpeed > 0) {
        this.spawnProjectile(
          muzzleWorld,
          shotDir.multiplyScalar(stats.projectileSpeed),
          true,
          stats.damage,
          stats.splashRadius,
          parseInt(def.color.replace('#', ''), 16),
          stats.hasIncendiary,
          weaponId === 'rocket_launcher',
        );
      } else {
        this.fireHitscanRay(
          this.camera.position,
          shotDir,
          muzzleWorld,
          stats.range,
          stats.damage,
          stats.hasIncendiary ? 0xf97316 : parseInt(def.color.replace('#', ''), 16),
          stats.hasIncendiary,
        );
      }
    }

    if (this.ammoInMag[weaponId] === 0 && this.ammoReserve[weaponId] > 0) {
      this.startReload();
    }
  }

  private fireHitscanRay(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    tracerStart: THREE.Vector3,
    range: number,
    damage: number,
    tracerColor: number,
    incendiary: boolean,
  ) {
    let closestDist = range;
    let hitDemon: DemonEntity | null = null;
    const hitPoint = origin.clone().addScaledVector(dir, range);

    for (const d of this.demons) {
      const center = _v1.set(
        d.model.group.position.x,
        d.model.group.position.y + d.model.hitHeight * 0.52,
        d.model.group.position.z,
      );
      const toDemon = _v2.subVectors(center, origin);
      const proj = toDemon.dot(dir);
      if (proj < 0 || proj > closestDist) continue;
      const closestOnRay = _v3.copy(origin).addScaledVector(dir, proj);
      const perpDist = closestOnRay.distanceTo(center);
      if (perpDist <= d.model.hitRadius * 1.15) {
        closestDist = proj;
        hitDemon = d;
        hitPoint.copy(closestOnRay);
      }
    }

    // Terrain hit check (stepped sampling)
    if (!hitDemon) {
      const steps = 16;
      for (let s = 1; s <= steps; s++) {
        const dist = (s / steps) * range;
        const px = origin.x + dir.x * dist;
        const py = origin.y + dir.y * dist;
        const pz = origin.z + dir.z * dist;
        if (py <= groundHeightAt(px, pz)) {
          hitPoint.set(px, groundHeightAt(px, pz) + 0.05, pz);
          this.spawnExplosionParticles(hitPoint, 0x9ca3af, 3, 4);
          break;
        }
      }
    }

    if (hitDemon) {
      this.damageDemon(hitDemon, damage, hitPoint, incendiary);
    }

    this.spawnTracer(tracerStart, hitPoint, tracerColor);
  }

  private spawnProjectile(
    origin: THREE.Vector3,
    velocity: THREE.Vector3,
    fromPlayer: boolean,
    damage: number,
    splashRadius: number,
    color: number,
    incendiary: boolean,
    isRocket = false,
  ) {
    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(isRocket ? this.rocketGeo : this.projGeo, mat);
    mesh.position.copy(origin);
    if (isRocket) {
      mesh.quaternion.setFromUnitVectors(_up, velocity.clone().normalize());
    }
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      velocity,
      fromPlayer,
      damage,
      splashRadius,
      life: 4.5,
      color,
      incendiary,
    });
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, color: number) {
    const geo = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.08 });
  }

  private spawnExplosionParticles(pos: THREE.Vector3, color: number, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.copy(pos);
      const scale = 0.6 + Math.random() * 1.1;
      mesh.scale.setScalar(scale);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * speed * 2,
          Math.random() * speed * 1.4 + 2,
          (Math.random() - 0.5) * speed * 2,
        ),
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        gravity: 16,
      });
    }
  }

  private fireApacheRockets() {
    if (this.apacheRocketCd > 0) return;
    this.apacheRocketCd = 1.65;
    audioEngine.playWeaponFire('rocket_launcher', false);

    const forward = new THREE.Vector3(0, 0, -1)
      .applyQuaternion(this.camera.quaternion)
      .normalize();

    for (const side of [-2.2, 2.2]) {
      const offset = new THREE.Vector3(side, 1.35, -0.5).applyAxisAngle(_up, this.apacheYaw);
      const origin = this.apachePos.clone().add(offset);
      this.spawnProjectile(
        origin,
        forward.clone().multiplyScalar(120),
        true,
        280,
        12,
        0xf97316,
        true,
        true,
      );
    }
  }

  private damageDemon(demon: DemonEntity, damage: number, hitPos: THREE.Vector3, incendiary = false) {
    demon.hp -= damage;
    if (incendiary) demon.burnTimer = 2.5;
    this.hitMarkerTime = 0.14;

    const killed = demon.hp <= 0;
    audioEngine.playHitMarker(killed);
    this.spawnExplosionParticles(hitPos, killed ? 0xf97316 : 0xdc2626, killed ? 14 : 4, killed ? 10 : 5);

    if (killed) {
      const def = DEMON_CATALOG[demon.type];
      this.cash += def.reward;
      this.kills += 1;
      audioEngine.playCashReward();

      const weaponLabel =
        this.controlMode === 'apache'
          ? 'AH-64 Apache'
          : this.controlMode === 'buggy'
            ? 'Recon 4x4 Turret'
            : WEAPON_CATALOG[this.getActiveWeaponId()].name;

      this.callbacks.onKillFeed({
        id: this.killFeedSeq++,
        demonName: def.name,
        reward: def.reward,
        weaponName: weaponLabel,
        timestamp: Date.now(),
      });

      this.scene.remove(demon.model.group);
      this.demons = this.demons.filter((d) => d.id !== demon.id);
      this.saveProgress();
    }
  }

  private applyPlayerDamage(rawDamage: number) {
    if (this.isDead || this.isInsideSafeHouse()) return;
    this.timeSinceHurt = 0;
    this.damageFlashTime = 0.28;
    audioEngine.playPlayerHurt();

    if (this.controlMode === 'apache') {
      this.apacheHp -= rawDamage * 0.65;
      if (this.apacheHp <= 0) {
        this.apacheHp = 150;
        this.controlMode = 'foot';
        this.viewModelAnchor.visible = true;
        this.playerPos.set(this.apachePos.x, groundHeightAt(this.apachePos.x, this.apachePos.z), this.apachePos.z);
        this.callbacks.onToast('AH-64 Apache critically damaged! Ejected.');
      }
      return;
    }

    if (this.controlMode === 'buggy') {
      this.buggyHp -= rawDamage * 0.6;
      if (this.buggyHp <= 0) {
        this.buggyHp = 120;
        this.controlMode = 'foot';
        this.viewModelAnchor.visible = true;
        this.playerPos.set(this.buggyPos.x, groundHeightAt(this.buggyPos.x, this.buggyPos.z), this.buggyPos.z);
        this.callbacks.onToast('Recon Buggy disabled! Ejected.');
      }
      return;
    }

    const tier = ARMOR_TIERS[this.armorLevel - 1];
    let hpDamage = rawDamage;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, rawDamage * tier.absorption);
      this.armor = Math.max(0, this.armor - absorbed);
      hpDamage = rawDamage - absorbed;
    }

    this.hp = Math.max(0, this.hp - hpDamage);
    if (this.hp <= 0) {
      this.isDead = true;
      this.deathTimer = 2.5;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    }
  }

  // --- MAIN TICK LOOP ---

  private startLoop() {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);

      if (!this.paused && !this.menuOpen) {
        this.updateSimulation(dt);
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private updateSimulation(dt: number) {
    if (this.isDead) {
      this.deathTimer -= dt;
      if (this.deathTimer <= 0) {
        this.respawnAtSafeHouse();
      }
      this.pushHudSnapshot();
      return;
    }

    // Cooldowns & timers
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.apacheGunCd = Math.max(0, this.apacheGunCd - dt);
    this.apacheRocketCd = Math.max(0, this.apacheRocketCd - dt);
    this.buggyFireCd = Math.max(0, this.buggyFireCd - dt);
    this.hitMarkerTime = Math.max(0, this.hitMarkerTime - dt);
    this.damageFlashTime = Math.max(0, this.damageFlashTime - dt);
    this.healFlashTime = Math.max(0, this.healFlashTime - dt);
    this.timeSinceHurt += dt;

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) this.muzzleFlashLight.intensity = 0;
    }

    // Automatic Health Regeneration after 4.0 seconds out of combat
    if (this.timeSinceHurt >= 4.0 && this.hp < this.maxHp) {
      const regenRate = this.isInsideSafeHouse() ? 18 : 7.5;
      this.hp = Math.min(this.maxHp, this.hp + regenRate * dt);
    }

    // Update based on active control mode
    if (this.controlMode === 'foot') {
      this.updateFootPlayer(dt);
    } else if (this.controlMode === 'buggy') {
      this.updateBuggy(dt);
    } else if (this.controlMode === 'apache') {
      this.updateApache(dt);
    }

    // Spin Apache rotors gently when idle, fast when piloted
    const targetRotor = this.controlMode === 'apache' ? 28 : 0.6;
    this.apacheRotorSpeed = THREE.MathUtils.damp(this.apacheRotorSpeed, targetRotor, 2.2, dt);
    this.apache.mainRotor.rotation.y += this.apacheRotorSpeed * dt;
    this.apache.tailRotor.rotation.x += this.apacheRotorSpeed * 1.4 * dt;

    // Update AI Demons, Projectiles, Particles, Tracers
    this.updateDemons(dt);
    this.updateProjectiles(dt);
    this.updateParticlesAndTracers(dt);

    // Periodic open-world demon reinforcement
    this.spawnTimer += dt;
    if (this.spawnTimer >= 4.5 && this.demons.length < 34) {
      this.spawnTimer = 0;
      const angle = Math.random() * Math.PI * 2;
      const dist = 75 + Math.random() * 260;
      const sx = Math.cos(angle) * dist;
      const sz = Math.sin(angle) * dist;
      const pool: DemonType[] =
        dist > 220
          ? ['hell_soldier', 'pinky', 'cacodemon', 'mancubus', 'baron']
          : ['imp', 'hell_soldier', 'pinky', 'cacodemon'];
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      this.spawnDemonAt(chosen, sx, sz);
    }

    // Push HUD snapshot ~20Hz
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.05) {
      this.hudSyncTimer = 0;
      this.pushHudSnapshot();
    }
  }

  private updateFootPlayer(dt: number) {
    // Reload progression
    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const id = this.getActiveWeaponId();
        const stats = computeWeaponStats(id, this.customizations[id]);
        const needed = stats.magSize - this.ammoInMag[id];
        const take = Math.min(needed, this.ammoReserve[id]);
        this.ammoInMag[id] += take;
        this.ammoReserve[id] -= take;
        this.isReloading = false;
      }
    }

    // Continuous auto fire
    if (this.mouseDownLeft) {
      this.tryFireFootWeapon(false);
    }

    // Movement vector from yaw
    _dir.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));

    let fwd = (this.keys['KeyW'] ? 1 : 0) - (this.keys['KeyS'] ? 1 : 0);
    let str = (this.keys['KeyD'] ? 1 : 0) - (this.keys['KeyA'] ? 1 : 0);
    const len = Math.hypot(fwd, str);
    if (len > 1) {
      fwd /= len;
      str /= len;
    }

    const sprinting = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    const moveSpeed = sprinting ? 17.5 : 11.5;

    const wishX = (_dir.x * fwd + _right.x * str) * moveSpeed;
    const wishZ = (_dir.z * fwd + _right.z * str) * moveSpeed;
    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, wishX, 12, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, wishZ, 12, dt);

    if (this.onGround && this.keys['Space']) {
      this.playerVel.y = 9.5;
      this.onGround = false;
    }

    this.playerVel.y -= 24 * dt;
    this.playerPos.addScaledVector(this.playerVel, dt);

    // Clamp to open world boundary
    const r = Math.hypot(this.playerPos.x, this.playerPos.z);
    if (r > WORLD_BOUNDARY) {
      this.playerPos.x *= WORLD_BOUNDARY / r;
      this.playerPos.z *= WORLD_BOUNDARY / r;
    }

    const gy = groundHeightAt(this.playerPos.x, this.playerPos.z);
    if (this.playerPos.y <= gy) {
      this.playerPos.y = gy;
      this.playerVel.y = 0;
      this.onGround = true;
    }

    // Camera position & ADS FOV damping
    const eyeHeight = 1.75;
    this.camera.position.set(this.playerPos.x, this.playerPos.y + eyeHeight, this.playerPos.z);
    _euler.set(this.playerPitch, this.playerYaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);

    const activeId = this.getActiveWeaponId();
    const stats = computeWeaponStats(activeId, this.customizations[activeId]);
    const targetFov = this.mouseDownRight ? stats.adsFov : sprinting && len > 0.1 ? 82 : 75;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }

    // Viewmodel sway, ADS centering & recoil recovery
    this.recoilOffset = THREE.MathUtils.damp(this.recoilOffset, 0, 14, dt);
    const speedNorm = Math.hypot(this.playerVel.x, this.playerVel.z) / 14;
    this.weaponSwayPhase += dt * (2.5 + speedNorm * 8);

    const targetX = this.mouseDownRight ? 0 : 0.24 + Math.cos(this.weaponSwayPhase * 0.5) * 0.008 * speedNorm;
    const targetY = (this.mouseDownRight ? -0.155 : -0.21) + Math.abs(Math.sin(this.weaponSwayPhase)) * 0.01 * speedNorm - (this.isReloading ? 0.12 : 0);
    const targetZ = (this.mouseDownRight ? -0.34 : -0.42) + this.recoilOffset;

    this.viewModelAnchor.position.x = THREE.MathUtils.damp(this.viewModelAnchor.position.x, targetX, 16, dt);
    this.viewModelAnchor.position.y = THREE.MathUtils.damp(this.viewModelAnchor.position.y, targetY, 16, dt);
    this.viewModelAnchor.position.z = THREE.MathUtils.damp(this.viewModelAnchor.position.z, targetZ, 16, dt);
    this.viewModelAnchor.rotation.x = this.recoilOffset * 1.6;
  }

  private updateBuggy(dt: number) {
    const throttle = (this.keys['KeyW'] ? 1 : 0) - (this.keys['KeyS'] ? 1 : 0);
    const steerInput = (this.keys['KeyA'] ? 1 : 0) - (this.keys['KeyD'] ? 1 : 0);
    const boost = this.keys['ShiftLeft'] || this.keys['ShiftRight'] ? 1.45 : 1.0;
    const handbrake = Boolean(this.keys['Space']);

    const maxSpeed = 38 * boost;
    if (handbrake) {
      this.buggySpeed = THREE.MathUtils.damp(this.buggySpeed, 0, 6.5, dt);
    } else if (throttle !== 0) {
      this.buggySpeed = THREE.MathUtils.damp(this.buggySpeed, throttle * maxSpeed, 3.2, dt);
    } else {
      this.buggySpeed = THREE.MathUtils.damp(this.buggySpeed, 0, 1.8, dt);
    }

    this.buggySteer = THREE.MathUtils.damp(this.buggySteer, steerInput * 0.55, 8, dt);
    if (Math.abs(this.buggySpeed) > 0.5) {
      const turnFactor = (this.buggySpeed >= 0 ? 1 : -1) * Math.min(1, Math.abs(this.buggySpeed) / 10);
      this.buggyYaw += this.buggySteer * 2.1 * turnFactor * dt;
    }

    const fwdX = -Math.sin(this.buggyYaw);
    const fwdZ = -Math.cos(this.buggyYaw);
    this.buggyPos.x += fwdX * this.buggySpeed * dt;
    this.buggyPos.z += fwdZ * this.buggySpeed * dt;

    // Boundary clamp
    const r = Math.hypot(this.buggyPos.x, this.buggyPos.z);
    if (r > WORLD_BOUNDARY) {
      this.buggyPos.x *= WORLD_BOUNDARY / r;
      this.buggyPos.z *= WORLD_BOUNDARY / r;
      this.buggySpeed *= 0.3;
    }

    const gy = groundHeightAt(this.buggyPos.x, this.buggyPos.z);
    this.buggyPos.y = gy + 0.05;

    // Terrain normal alignment
    const norm = groundNormalAt(this.buggyPos.x, this.buggyPos.z);
    this.buggy.group.position.copy(this.buggyPos);
    const upVec = _v1.set(norm.nx, norm.ny, norm.nz).normalize();
    const fwdVec = _v2.set(fwdX, 0, fwdZ);
    const rightVec = _v3.crossVectors(fwdVec, upVec).normalize();
    const alignedFwd = _dir.crossVectors(upVec, rightVec).normalize();
    _mat.makeBasis(rightVec, upVec, alignedFwd.negate());
    this.buggy.group.quaternion.slerp(_quat.setFromRotationMatrix(_mat), 1 - Math.exp(-10 * dt));

    // Wheel spin & steering visual
    const wheelSpin = (this.buggySpeed / 0.56) * dt;
    for (const w of this.buggy.frontWheels) {
      w.rotation.y = this.buggySteer;
      w.children[0].rotation.x -= wheelSpin;
    }
    for (const w of this.buggy.rearWheels) {
      w.children[0].rotation.x -= wheelSpin;
    }

    // Roadkill damage to demons when speeding
    if (Math.abs(this.buggySpeed) > 12) {
      for (const d of [...this.demons]) {
        if (d.model.group.position.distanceTo(this.buggyPos) < 3.2) {
          this.damageDemon(d, Math.abs(this.buggySpeed) * 3.5, d.model.group.position);
        }
      }
    }

    // Roof MG Turret aiming & firing
    this.buggy.roofTurret.rotation.y = this.playerYaw - this.buggyYaw;
    if (this.mouseDownLeft && this.buggyFireCd <= 0) {
      this.buggyFireCd = 0.085;
      audioEngine.playWeaponFire('chaingun', false);
      const muzzle = new THREE.Vector3();
      this.buggy.muzzlePoint.getWorldPosition(muzzle);
      const shotDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      this.fireHitscanRay(this.camera.position, shotDir, muzzle, 180, 34, 0xfbbf24, false);
    }

    // Sync player position
    this.playerPos.copy(this.buggyPos);

    // Camera follow (Chase vs Driver hood view)
    if (this.cockpitView) {
      const driverPos = this.buggyPos.clone().add(_v1.set(0, 2.0, 0));
      this.camera.position.copy(driverPos);
      _euler.set(this.playerPitch, this.playerYaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(_euler);
    } else {
      const camOffset = _v1.set(
        Math.sin(this.playerYaw) * 8.5,
        3.8 - Math.sin(this.playerPitch) * 3.5,
        Math.cos(this.playerYaw) * 8.5,
      );
      const targetCam = this.buggyPos.clone().add(camOffset);
      const minY = groundHeightAt(targetCam.x, targetCam.z) + 1.2;
      if (targetCam.y < minY) targetCam.y = minY;
      this.camera.position.lerp(targetCam, 1 - Math.exp(-10 * dt));
      this.camera.lookAt(this.buggyPos.x, this.buggyPos.y + 1.6, this.buggyPos.z);
    }
  }

  private updateApache(dt: number) {
    const collective =
      (this.keys['Space'] || this.keys['KeyR'] ? 1 : 0) -
      (this.keys['ControlLeft'] || this.keys['KeyC'] || this.keys['KeyZ'] ? 1 : 0);
    const pitchInput = (this.keys['KeyW'] ? 1 : 0) - (this.keys['KeyS'] ? 1 : 0);
    const yawInput = (this.keys['KeyA'] ? 1 : 0) - (this.keys['KeyD'] ? 1 : 0);

    // Yaw & banking roll
    this.apacheYaw += yawInput * 1.45 * dt;
    const targetPitch = -pitchInput * 0.28;
    const targetRoll = yawInput * 0.34;
    this.apachePitch = THREE.MathUtils.damp(this.apachePitch, targetPitch, 5.5, dt);
    this.apacheRoll = THREE.MathUtils.damp(this.apacheRoll, targetRoll, 5.5, dt);

    // Horizontal thrust from cyclic pitch
    const fwdX = -Math.sin(this.apacheYaw);
    const fwdZ = -Math.cos(this.apacheYaw);
    const thrust = pitchInput * 54;
    this.apacheVel.x = THREE.MathUtils.damp(this.apacheVel.x, fwdX * thrust, 2.2, dt);
    this.apacheVel.z = THREE.MathUtils.damp(this.apacheVel.z, fwdZ * thrust, 2.2, dt);

    // Vertical collective lift
    const targetVy = collective * 24;
    this.apacheVel.y = THREE.MathUtils.damp(this.apacheVel.y, targetVy, 3.8, dt);

    this.apachePos.addScaledVector(this.apacheVel, dt);

    // Clamp to world bounds and terrain / ceiling
    const r = Math.hypot(this.apachePos.x, this.apachePos.z);
    if (r > WORLD_BOUNDARY) {
      this.apachePos.x *= WORLD_BOUNDARY / r;
      this.apachePos.z *= WORLD_BOUNDARY / r;
    }

    const gy = groundHeightAt(this.apachePos.x, this.apachePos.z);
    const minAlt = gy + 0.25;
    const maxAlt = 190;
    if (this.apachePos.y < minAlt) {
      this.apachePos.y = minAlt;
      if (this.apacheVel.y < 0) this.apacheVel.y = 0;
      this.apachePitch *= 0.7;
      this.apacheRoll *= 0.7;
    } else if (this.apachePos.y > maxAlt) {
      this.apachePos.y = maxAlt;
      if (this.apacheVel.y > 0) this.apacheVel.y = 0;
    }

    this.apache.group.position.copy(this.apachePos);
    _euler.set(this.apachePitch, this.apacheYaw, this.apacheRoll, 'YXZ');
    this.apache.group.quaternion.setFromEuler(_euler);

    // Aim M230 30mm chin turret with player camera look
    this.apache.chinTurret.rotation.y = this.playerYaw - this.apacheYaw;
    this.apache.chinTurret.rotation.x = THREE.MathUtils.clamp(this.playerPitch, -0.6, 0.25);

    // Fire 30mm M230 Chain Gun
    if (this.mouseDownLeft && this.apacheGunCd <= 0) {
      this.apacheGunCd = 0.09;
      audioEngine.playApacheCannon();
      const muzzle = new THREE.Vector3();
      this.apache.muzzlePoint.getWorldPosition(muzzle);
      const shotDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      this.fireHitscanRay(this.camera.position, shotDir, muzzle, 320, 62, 0xf59e0b, true);
    }

    this.playerPos.copy(this.apachePos);

    if (this.cockpitView) {
      const cockpitOffset = _v1.set(0, 2.35, -1.5).applyEuler(_euler);
      this.camera.position.copy(this.apachePos).add(cockpitOffset);
      _euler.set(this.playerPitch, this.playerYaw, this.apacheRoll * 0.35, 'YXZ');
      this.camera.quaternion.setFromEuler(_euler);
    } else {
      const chaseOffset = _v1.set(
        Math.sin(this.playerYaw) * 14.5,
        5.5 - Math.sin(this.playerPitch) * 6.5,
        Math.cos(this.playerYaw) * 14.5,
      );
      const targetCam = this.apachePos.clone().add(chaseOffset);
      const minCamY = groundHeightAt(targetCam.x, targetCam.z) + 1.5;
      if (targetCam.y < minCamY) targetCam.y = minCamY;
      this.camera.position.lerp(targetCam, 1 - Math.exp(-8 * dt));
      this.camera.lookAt(this.apachePos.x, this.apachePos.y + 1.8, this.apachePos.z);
    }
  }

  private updateDemons(dt: number) {
    for (const d of [...this.demons]) {
      const def = DEMON_CATALOG[d.type];
      const pos = d.model.group.position;

      // Burn DoT from Argent Incendiary ammo
      if (d.burnTimer > 0) {
        d.burnTimer -= dt;
        d.hp -= 12 * dt;
        if (d.hp <= 0) {
          this.damageDemon(d, 10, pos, false);
          continue;
        }
      }

      const toPlayer = _v1.subVectors(this.playerPos, pos);
      const flatDist = Math.hypot(toPlayer.x, toPlayer.z);
      const targetAngle = Math.atan2(-toPlayer.x, -toPlayer.z);
      d.model.group.rotation.y = targetAngle;

      // Safe House Sanctuary Boundary: demons stop & patrol outside SAFE_HOUSE_RADIUS
      const demonDistFromSafe = Math.hypot(pos.x, pos.z);
      const playerSafe = this.isInsideSafeHouse();

      if (flatDist < 175 && !playerSafe) {
        const stopDist = def.ranged ? 18 : def.meleeRange * 0.85;
        if (flatDist > stopDist) {
          const dirX = toPlayer.x / (flatDist || 1);
          const dirZ = toPlayer.z / (flatDist || 1);
          const nextX = pos.x + dirX * def.speed * dt;
          const nextZ = pos.z + dirZ * def.speed * dt;
          if (Math.hypot(nextX, nextZ) > SAFE_HOUSE_RADIUS + 2) {
            pos.x = nextX;
            pos.z = nextZ;
          }
        }
      } else if (demonDistFromSafe < SAFE_HOUSE_RADIUS + 4) {
        // Push gently out of Safe House perimeter
        const pushLen = demonDistFromSafe || 1;
        pos.x = (pos.x / pushLen) * (SAFE_HOUSE_RADIUS + 5);
        pos.z = (pos.z / pushLen) * (SAFE_HOUSE_RADIUS + 5);
      }

      const gy = groundHeightAt(pos.x, pos.z);
      d.animPhase += dt * def.speed * 0.9;
      if (def.flying) {
        const hoverY = Math.max(gy + 3.2, this.playerPos.y + 1.5) + Math.sin(d.animPhase * 0.6) * 0.7;
        pos.y = THREE.MathUtils.damp(pos.y, hoverY, 3, dt);
      } else {
        pos.y = gy;
        const swing = Math.sin(d.animPhase) * 0.55;
        d.model.leftLeg.rotation.x = swing;
        d.model.rightLeg.rotation.x = -swing;
        d.model.leftArm.rotation.x = -swing * 0.6;
        d.model.rightArm.rotation.x = swing * 0.6;
      }

      // Demon Attack Logic
      d.attackTimer -= dt;
      if (!playerSafe && d.attackTimer <= 0) {
        if (flatDist <= def.meleeRange && Math.abs(this.playerPos.y - pos.y) < 4.5) {
          d.attackTimer = def.attackCooldown;
          this.applyPlayerDamage(def.damage);
        } else if (def.ranged && flatDist <= def.attackRange) {
          d.attackTimer = def.attackCooldown;
          const shootFrom = pos.clone().add(_v2.set(0, d.model.hitHeight * 0.65, 0));
          const aimAt = this.playerPos.clone().add(_v3.set(0, 1.3, 0));
          const dir = aimAt.sub(shootFrom).normalize();
          this.spawnProjectile(
            shootFrom,
            dir.multiplyScalar(d.type === 'baron' ? 44 : 34),
            false,
            def.damage,
            0,
            def.accentColor,
            false,
          );
        }
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.velocity, dt);

      let remove = p.life <= 0;
      const gy = groundHeightAt(p.mesh.position.x, p.mesh.position.z);
      if (p.mesh.position.y <= gy) {
        remove = true;
      }

      if (p.fromPlayer) {
        for (const d of [...this.demons]) {
          const center = _v1.set(
            d.model.group.position.x,
            d.model.group.position.y + d.model.hitHeight * 0.5,
            d.model.group.position.z,
          );
          if (center.distanceTo(p.mesh.position) <= d.model.hitRadius + 0.65) {
            remove = true;
            if (p.splashRadius <= 0) {
              this.damageDemon(d, p.damage, p.mesh.position, p.incendiary);
            }
            break;
          }
        }
      } else {
        // Enemy fireball vs player
        const playerCenter = _v1.set(this.playerPos.x, this.playerPos.y + 1.3, this.playerPos.z);
        const hitDist = this.controlMode === 'foot' ? 1.35 : 2.8;
        if (playerCenter.distanceTo(p.mesh.position) <= hitDist) {
          this.applyPlayerDamage(p.damage);
          remove = true;
        }
      }

      if (remove) {
        if (p.fromPlayer && p.splashRadius > 0) {
          audioEngine.playExplosion(p.splashRadius > 8 ? 1.2 : 0.65);
          this.spawnExplosionParticles(p.mesh.position, p.color, p.splashRadius > 8 ? 18 : 7, 14);
          for (const d of [...this.demons]) {
            const dist = d.model.group.position.distanceTo(p.mesh.position);
            if (dist <= p.splashRadius) {
              const falloff = 1 - (dist / p.splashRadius) * 0.5;
              this.damageDemon(d, Math.round(p.damage * falloff), d.model.group.position, p.incendiary);
            }
          }
        }
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateParticlesAndTracers(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.velocity.y -= pt.gravity * dt;
      pt.mesh.position.addScaledVector(pt.velocity, dt);
      (pt.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, pt.life / pt.maxLife);
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        (pt.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        (tr.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }
  }

  private computeNearbyPrompt(): string | null {
    if (this.controlMode === 'buggy') {
      return 'Driving UAC Recon 4x4 · [E] Exit · [V] Toggle Camera';
    }
    if (this.controlMode === 'apache') {
      return 'Piloting AH-64 Apache · [E] Exit (near ground) · [V] Cockpit View';
    }
    if (this.playerPos.distanceTo(this.apachePos) < 6.8) {
      return 'Press [E] to Pilot AH-64 Apache Helicopter';
    }
    if (this.playerPos.distanceTo(this.buggyPos) < 5.8) {
      return 'Press [E] to Drive UAC Recon 4x4 Buggy';
    }
    if (this.playerPos.distanceTo(this.armoryPos) < 8.5) {
      return 'Press [E] or [B] to Open Safe House Armory & Shop';
    }
    if (this.isInsideSafeHouse()) {
      return 'Safe House Sanctuary · [B] Armory Shop · [C] Customize Weapons';
    }
    return null;
  }

  public pushHudSnapshot() {
    const activeId = this.getActiveWeaponId();
    const stats = computeWeaponStats(activeId, this.customizations[activeId]);
    const tier = ARMOR_TIERS[this.armorLevel - 1];

    const blips: RadarBlip[] = [
      { x: 0, z: 0, kind: 'safehouse' },
      { x: this.apachePos.x, z: this.apachePos.z, kind: 'apache' },
      { x: this.buggyPos.x, z: this.buggyPos.z, kind: 'buggy' },
    ];
    for (const op of WORLD_OUTPOSTS) {
      if (op.id !== 'safehouse') blips.push({ x: op.x, z: op.z, kind: 'outpost' });
    }
    for (const d of this.demons) {
      blips.push({
        x: d.model.group.position.x,
        z: d.model.group.position.z,
        kind: d.type === 'baron' ? 'boss' : 'demon',
      });
    }

    const speedKmh =
      this.controlMode === 'buggy'
        ? Math.round(Math.abs(this.buggySpeed) * 3.6)
        : this.controlMode === 'apache'
          ? Math.round(this.apacheVel.length() * 3.6)
          : Math.round(Math.hypot(this.playerVel.x, this.playerVel.z) * 3.6);

    const altitudeM =
      this.controlMode === 'apache'
        ? Math.max(0, Math.round(this.apachePos.y - groundHeightAt(this.apachePos.x, this.apachePos.z)))
        : 0;

    this.callbacks.onHudUpdate({
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      armor: Math.round(this.armor),
      maxArmor: tier.maxArmor,
      armorLevel: this.armorLevel,
      cash: this.cash,
      medKits: this.medKits,
      maxMedKits: MAX_MEDKITS,
      kills: this.kills,
      isRegenerating: this.timeSinceHurt >= 4.0 && this.hp < this.maxHp && !this.isDead,
      inSafeHouse: this.isInsideSafeHouse(),
      nearbyPrompt: this.computeNearbyPrompt(),
      controlMode: this.controlMode,
      vehicleHp: Math.round(this.controlMode === 'apache' ? this.apacheHp : this.buggyHp),
      vehicleMaxHp: this.controlMode === 'apache' ? this.apacheMaxHp : this.buggyMaxHp,
      speedKmh,
      altitudeM,
      cockpitView: this.cockpitView,
      isAiming: this.mouseDownRight && this.controlMode === 'foot',
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? 1 - this.reloadTimer / this.reloadDuration : 0,
      activeWeaponId: activeId,
      activeWeaponName: WEAPON_CATALOG[activeId].name,
      magAmmo: this.ammoInMag[activeId],
      magMax: stats.magSize,
      reserveAmmo: this.ammoReserve[activeId],
      equippedSlots: this.equippedWeapons.map((id) => ({
        id,
        name: WEAPON_CATALOG[id].name,
        mag: this.ammoInMag[id],
        reserve: this.ammoReserve[id],
      })),
      activeSlot: this.activeSlot,
      zoneName: getZoneNameAt(this.playerPos.x, this.playerPos.z),
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      radarBlips: blips,
      hitMarkerTime: this.hitMarkerTime,
      damageFlashTime: this.damageFlashTime,
      healFlashTime: this.healFlashTime,
      pointerLocked: this.pointerLocked,
      isDead: this.isDead,
      apacheRocketCooldown: this.apacheRocketCd,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.textures.dispose();
    this.projGeo.dispose();
    this.rocketGeo.dispose();
    this.particleGeo.dispose();
    this.renderer.dispose();
  }
}
