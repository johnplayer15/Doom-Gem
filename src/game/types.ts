export type WeaponId =
  | 'pistol'
  | 'shotgun'
  | 'assault_rifle'
  | 'super_shotgun'
  | 'plasma_rifle'
  | 'chaingun'
  | 'rocket_launcher'
  | 'bfg9000';

export type OpticId = 'iron' | 'reflex' | 'acog' | 'thermal';
export type BarrelId = 'standard' | 'heavy_rifled' | 'suppressor' | 'overcharged';
export type MagazineId = 'standard' | 'extended' | 'ap_rounds' | 'incendiary';
export type UnderbarrelId = 'none' | 'tactical_grip' | 'laser_sight' | 'stabilizer';
export type FinishId = 'uac_matte' | 'brushed_titanium' | 'hellfire_crimson' | 'desert_ops' | 'argent_gold';

export interface WeaponCustomization {
  optic: OpticId;
  barrel: BarrelId;
  magazine: MagazineId;
  underbarrel: UnderbarrelId;
  finish: FinishId;
}

export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  category: string;
  description: string;
  price: number;
  damage: number;
  pellets: number;
  fireRate: number; // shots per second
  magSize: number;
  reserveMax: number;
  reloadTime: number; // seconds
  spread: number; // radians
  range: number;
  projectileSpeed: number; // 0 = hitscan/instant tracer, >0 = physical projectile
  splashRadius: number;
  automatic: boolean;
  recoil: number;
  color: string;
}

export interface ComputedWeaponStats {
  damage: number;
  pellets: number;
  fireRate: number;
  magSize: number;
  reserveMax: number;
  reloadTime: number;
  spread: number;
  range: number;
  projectileSpeed: number;
  splashRadius: number;
  recoil: number;
  adsFov: number;
  hasLaser: boolean;
  hasIncendiary: boolean;
  hasThermal: boolean;
}

export interface AttachmentOption<T extends string> {
  id: T;
  name: string;
  price: number;
  summary: string;
}

export interface ArmorTier {
  level: number;
  name: string;
  maxArmor: number;
  absorption: number; // 0.50 to 0.80
  upgradeCost: number;
  description: string;
}

export type DemonType =
  | 'imp'
  | 'hell_soldier'
  | 'pinky'
  | 'cacodemon'
  | 'mancubus'
  | 'baron';

export interface DemonDefinition {
  type: DemonType;
  name: string;
  maxHp: number;
  speed: number;
  damage: number;
  reward: number;
  attackRange: number;
  meleeRange: number;
  attackCooldown: number;
  scale: number;
  flying: boolean;
  ranged: boolean;
  color: number;
  accentColor: number;
}

export type VehicleType = 'buggy' | 'apache';

export type ControlMode = 'foot' | 'buggy' | 'apache';

export interface WeaponInventoryState {
  owned: WeaponId[];
  equipped: WeaponId[]; // max 3 slots
  activeSlot: number; // 0..2
  ammoInMag: Record<WeaponId, number>;
  ammoReserve: Record<WeaponId, number>;
  customizations: Record<WeaponId, WeaponCustomization>;
}

export interface KillFeedItem {
  id: number;
  demonName: string;
  reward: number;
  weaponName: string;
  timestamp: number;
}

export interface RadarBlip {
  x: number;
  z: number;
  kind: 'demon' | 'boss' | 'safehouse' | 'apache' | 'buggy' | 'outpost';
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  armorLevel: number;
  cash: number;
  medKits: number;
  maxMedKits: number;
  kills: number;
  isRegenerating: boolean;
  inSafeHouse: boolean;
  nearbyPrompt: string | null;
  controlMode: ControlMode;
  vehicleHp: number;
  vehicleMaxHp: number;
  speedKmh: number;
  altitudeM: number;
  cockpitView: boolean;
  isAiming: boolean;
  isReloading: boolean;
  reloadProgress: number;
  activeWeaponId: WeaponId;
  activeWeaponName: string;
  magAmmo: number;
  magMax: number;
  reserveAmmo: number;
  equippedSlots: {
    id: WeaponId;
    name: string;
    mag: number;
    reserve: number;
  }[];
  activeSlot: number;
  zoneName: string;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  radarBlips: RadarBlip[];
  hitMarkerTime: number;
  damageFlashTime: number;
  healFlashTime: number;
  pointerLocked: boolean;
  isDead: boolean;
  apacheRocketCooldown: number;
}

export const WEAPON_CATALOG: Record<WeaponId, WeaponDefinition> = {
  pistol: {
    id: 'pistol',
    name: 'UAC-9 Tactical Pistol',
    category: 'Sidearm',
    description: 'Standard-issue 9mm UAC combat pistol. Accurate, fast reload, reliable backup.',
    price: 0,
    damage: 28,
    pellets: 1,
    fireRate: 5.5,
    magSize: 15,
    reserveMax: 150,
    reloadTime: 1.15,
    spread: 0.012,
    range: 140,
    projectileSpeed: 0,
    splashRadius: 0,
    automatic: false,
    recoil: 0.022,
    color: '#94a3b8',
  },
  shotgun: {
    id: 'shotgun',
    name: 'SG-12 Combat Shotgun',
    category: 'Shotgun',
    description: 'Pump-action 12-gauge tactical scattergun built for close-quarters demon clearing.',
    price: 500,
    damage: 18,
    pellets: 8,
    fireRate: 1.45,
    magSize: 8,
    reserveMax: 64,
    reloadTime: 1.75,
    spread: 0.075,
    range: 65,
    projectileSpeed: 0,
    splashRadius: 0,
    automatic: false,
    recoil: 0.065,
    color: '#f59e0b',
  },
  assault_rifle: {
    id: 'assault_rifle',
    name: 'HAR-55 Heavy Carbine',
    category: 'Assault Rifle',
    description: 'Full-auto UAC kinetic rifle with high muzzle velocity and controllable recoil.',
    price: 1100,
    damage: 32,
    pellets: 1,
    fireRate: 9.5,
    magSize: 32,
    reserveMax: 320,
    reloadTime: 1.55,
    spread: 0.02,
    range: 180,
    projectileSpeed: 0,
    splashRadius: 0,
    automatic: true,
    recoil: 0.018,
    color: '#38bdf8',
  },
  super_shotgun: {
    id: 'super_shotgun',
    name: 'Hellbreaker Double-Barrel',
    category: 'Heavy Shotgun',
    description: 'Twin-bore sawed-off devastator. Unleashes 16 tungsten pellets per pull.',
    price: 1850,
    damage: 21,
    pellets: 16,
    fireRate: 0.95,
    magSize: 2,
    reserveMax: 48,
    reloadTime: 1.4,
    spread: 0.105,
    range: 52,
    projectileSpeed: 0,
    splashRadius: 0,
    automatic: false,
    recoil: 0.11,
    color: '#ef4444',
  },
  plasma_rifle: {
    id: 'plasma_rifle',
    name: 'MK-IV Argent Plasma',
    category: 'Energy',
    description: 'Fires superheated argent plasma bolts that sear through demonic chitin.',
    price: 2800,
    damage: 44,
    pellets: 1,
    fireRate: 10.5,
    magSize: 45,
    reserveMax: 360,
    reloadTime: 1.7,
    spread: 0.014,
    range: 200,
    projectileSpeed: 135,
    splashRadius: 1.8,
    automatic: true,
    recoil: 0.014,
    color: '#06b6d4',
  },
  chaingun: {
    id: 'chaingun',
    name: 'M134 Vulcan Chaingun',
    category: 'Heavy',
    description: 'Six-barrel rotary shredder delivering an unrelenting wall of 7.62mm lead.',
    price: 4000,
    damage: 26,
    pellets: 1,
    fireRate: 18,
    magSize: 120,
    reserveMax: 600,
    reloadTime: 2.35,
    spread: 0.035,
    range: 175,
    projectileSpeed: 0,
    splashRadius: 0,
    automatic: true,
    recoil: 0.016,
    color: '#eab308',
  },
  rocket_launcher: {
    id: 'rocket_launcher',
    name: 'RPG-X Hellfire Launcher',
    category: 'Explosive',
    description: 'High-explosive fragmentation warheads capable of wiping out entire demon packs.',
    price: 5500,
    damage: 240,
    pellets: 1,
    fireRate: 1.1,
    magSize: 5,
    reserveMax: 35,
    reloadTime: 2.1,
    spread: 0.008,
    range: 280,
    projectileSpeed: 95,
    splashRadius: 10,
    automatic: false,
    recoil: 0.09,
    color: '#f97316',
  },
  bfg9000: {
    id: 'bfg9000',
    name: 'BFG-9000 Prototype',
    category: 'Experimental',
    description: 'Cataclysmic argent energy cannon. Obliterates everything within its blast radius.',
    price: 9500,
    damage: 650,
    pellets: 1,
    fireRate: 0.6,
    magSize: 3,
    reserveMax: 15,
    reloadTime: 2.6,
    spread: 0.004,
    range: 320,
    projectileSpeed: 65,
    splashRadius: 20,
    automatic: false,
    recoil: 0.14,
    color: '#22c55e',
  },
};

export const WEAPON_ORDER: WeaponId[] = [
  'pistol',
  'shotgun',
  'assault_rifle',
  'super_shotgun',
  'plasma_rifle',
  'chaingun',
  'rocket_launcher',
  'bfg9000',
];

export const OPTIC_OPTIONS: AttachmentOption<OpticId>[] = [
  { id: 'iron', name: 'Iron Sights', price: 0, summary: 'Standard factory aperture' },
  { id: 'reflex', name: 'Red Dot Reflex', price: 150, summary: '-22% spread, crisp reflex dot' },
  { id: 'acog', name: 'Holo ACOG 2.5x', price: 350, summary: '-35% spread, deep zoom ADS' },
  { id: 'thermal', name: 'Thermal Rangefinder', price: 650, summary: '-40% spread, +15% range, thermal ADS' },
];

export const BARREL_OPTIONS: AttachmentOption<BarrelId>[] = [
  { id: 'standard', name: 'Standard Barrel', price: 0, summary: 'Balanced factory barrel' },
  { id: 'heavy_rifled', name: 'Heavy Rifled Barrel', price: 250, summary: '+18% damage, +20% range' },
  { id: 'suppressor', name: 'Tactical Muzzle Brake', price: 300, summary: '-40% recoil, -20% spread' },
  { id: 'overcharged', name: 'Fluted / Overcharged', price: 450, summary: '+22% fire rate, faster projectile' },
];

export const MAGAZINE_OPTIONS: AttachmentOption<MagazineId>[] = [
  { id: 'standard', name: 'Standard Feed', price: 0, summary: 'Factory capacity & ballistics' },
  { id: 'extended', name: 'Extended Drum Mag', price: 220, summary: '+55% magazine & reserve capacity' },
  { id: 'ap_rounds', name: 'Tungsten AP Rounds', price: 420, summary: '+28% armor-piercing damage' },
  { id: 'incendiary', name: 'Argent Incendiary', price: 580, summary: '+20% damage + scorching tracer burn' },
];

export const UNDERBARREL_OPTIONS: AttachmentOption<UnderbarrelId>[] = [
  { id: 'none', name: 'Bare Rail', price: 0, summary: 'No underbarrel attachment' },
  { id: 'tactical_grip', name: 'Angled Foregrip', price: 180, summary: '-25% reload time, -25% recoil' },
  { id: 'laser_sight', name: 'Tactical Laser Sight', price: 280, summary: 'Visible laser beam, -30% hip spread' },
  { id: 'stabilizer', name: 'Gyro Stabilizer', price: 420, summary: '-45% recoil, +10% fire rate' },
];

export const FINISH_OPTIONS: { id: FinishId; name: string; price: number; primaryHex: number; accentHex: number; metalness: number; roughness: number }[] = [
  { id: 'uac_matte', name: 'UAC Matte Black', price: 0, primaryHex: 0x242933, accentHex: 0x64748b, metalness: 0.72, roughness: 0.42 },
  { id: 'brushed_titanium', name: 'Brushed Titanium', price: 150, primaryHex: 0x8d99ae, accentHex: 0x38bdf8, metalness: 0.92, roughness: 0.22 },
  { id: 'hellfire_crimson', name: 'Hellfire Crimson', price: 250, primaryHex: 0x6b141a, accentHex: 0xf97316, metalness: 0.78, roughness: 0.30 },
  { id: 'desert_ops', name: 'Desert Ops Tan', price: 200, primaryHex: 0x7c6a4c, accentHex: 0xd97706, metalness: 0.45, roughness: 0.55 },
  { id: 'argent_gold', name: 'Argent Gold', price: 600, primaryHex: 0xc89b3c, accentHex: 0x10b981, metalness: 0.96, roughness: 0.18 },
];

export const ARMOR_TIERS: ArmorTier[] = [
  { level: 1, name: 'UAC Tactical Vest', maxArmor: 50, absorption: 0.50, upgradeCost: 0, description: 'Light ballistic composite. Absorbs 50% incoming damage.' },
  { level: 2, name: 'Reinforced Combat Plate', maxArmor: 100, absorption: 0.60, upgradeCost: 450, description: 'Titanium-ceramic plating. Absorbs 60% incoming damage.' },
  { level: 3, name: 'Praetor Suit Mk.I', maxArmor: 160, absorption: 0.68, upgradeCost: 1100, description: 'Hell-forged UAC exoskeleton. Absorbs 68% incoming damage.' },
  { level: 4, name: 'Praetor Suit Mk.II', maxArmor: 230, absorption: 0.75, upgradeCost: 2200, description: 'Argent-shielded heavy harness. Absorbs 75% incoming damage.' },
  { level: 5, name: 'Sentinel Godplate', maxArmor: 320, absorption: 0.82, upgradeCost: 4000, description: 'Apex Sentinel armor. Absorbs 82% incoming damage.' },
];

export const DEMON_CATALOG: Record<DemonType, DemonDefinition> = {
  imp: {
    type: 'imp',
    name: 'Imp Stalker',
    maxHp: 90,
    speed: 9.2,
    damage: 14,
    reward: 150,
    attackRange: 52,
    meleeRange: 2.8,
    attackCooldown: 1.7,
    scale: 1.0,
    flying: false,
    ranged: true,
    color: 0x6b2d1f,
    accentColor: 0xff5a1f,
  },
  hell_soldier: {
    type: 'hell_soldier',
    name: 'Possessed Trooper',
    maxHp: 135,
    speed: 7.4,
    damage: 16,
    reward: 250,
    attackRange: 65,
    meleeRange: 2.6,
    attackCooldown: 1.4,
    scale: 1.05,
    flying: false,
    ranged: true,
    color: 0x3f4954,
    accentColor: 0xef4444,
  },
  pinky: {
    type: 'pinky',
    name: 'Pinky Charger',
    maxHp: 220,
    speed: 13.5,
    damage: 28,
    reward: 375,
    attackRange: 4.5,
    meleeRange: 3.6,
    attackCooldown: 1.15,
    scale: 1.25,
    flying: false,
    ranged: false,
    color: 0x9d3b4d,
    accentColor: 0xfbbf24,
  },
  cacodemon: {
    type: 'cacodemon',
    name: 'Cacodemon',
    maxHp: 310,
    speed: 8.2,
    damage: 24,
    reward: 550,
    attackRange: 75,
    meleeRange: 3.5,
    attackCooldown: 1.85,
    scale: 1.5,
    flying: true,
    ranged: true,
    color: 0x8f1d24,
    accentColor: 0x38bdf8,
  },
  mancubus: {
    type: 'mancubus',
    name: 'Mancubus Heavy',
    maxHp: 560,
    speed: 5.2,
    damage: 34,
    reward: 850,
    attackRange: 70,
    meleeRange: 4.2,
    attackCooldown: 2.1,
    scale: 1.85,
    flying: false,
    ranged: true,
    color: 0x634b3b,
    accentColor: 0xf97316,
  },
  baron: {
    type: 'baron',
    name: 'Baron of Hell',
    maxHp: 1150,
    speed: 8.6,
    damage: 45,
    reward: 1500,
    attackRange: 85,
    meleeRange: 4.5,
    attackCooldown: 1.55,
    scale: 2.25,
    flying: false,
    ranged: true,
    color: 0x7c1522,
    accentColor: 0x22c55e,
  },
};

export function createDefaultCustomization(): WeaponCustomization {
  return {
    optic: 'iron',
    barrel: 'standard',
    magazine: 'standard',
    underbarrel: 'none',
    finish: 'uac_matte',
  };
}

export function computeWeaponStats(
  weaponId: WeaponId,
  custom: WeaponCustomization,
): ComputedWeaponStats {
  const base = WEAPON_CATALOG[weaponId];
  let damage = base.damage;
  let fireRate = base.fireRate;
  let magSize = base.magSize;
  let reserveMax = base.reserveMax;
  let reloadTime = base.reloadTime;
  let spread = base.spread;
  let range = base.range;
  let projectileSpeed = base.projectileSpeed;
  let recoil = base.recoil;
  let adsFov = 58;

  // Optic
  if (custom.optic === 'reflex') {
    spread *= 0.78;
    adsFov = 52;
  } else if (custom.optic === 'acog') {
    spread *= 0.65;
    adsFov = 38;
  } else if (custom.optic === 'thermal') {
    spread *= 0.6;
    range *= 1.15;
    adsFov = 34;
  }

  // Barrel
  if (custom.barrel === 'heavy_rifled') {
    damage *= 1.18;
    range *= 1.2;
  } else if (custom.barrel === 'suppressor') {
    recoil *= 0.6;
    spread *= 0.8;
  } else if (custom.barrel === 'overcharged') {
    fireRate *= 1.22;
    if (projectileSpeed > 0) projectileSpeed *= 1.25;
  }

  // Magazine
  if (custom.magazine === 'extended') {
    magSize = Math.max(base.magSize + 1, Math.round(base.magSize * 1.55));
    reserveMax = Math.round(base.reserveMax * 1.55);
  } else if (custom.magazine === 'ap_rounds') {
    damage *= 1.28;
  } else if (custom.magazine === 'incendiary') {
    damage *= 1.2;
  }

  // Underbarrel
  if (custom.underbarrel === 'tactical_grip') {
    reloadTime *= 0.75;
    recoil *= 0.75;
  } else if (custom.underbarrel === 'laser_sight') {
    spread *= 0.7;
  } else if (custom.underbarrel === 'stabilizer') {
    recoil *= 0.55;
    fireRate *= 1.1;
  }

  return {
    damage: Math.round(damage),
    pellets: base.pellets,
    fireRate: Number(fireRate.toFixed(2)),
    magSize,
    reserveMax,
    reloadTime: Number(reloadTime.toFixed(2)),
    spread,
    range: Math.round(range),
    projectileSpeed,
    splashRadius: base.splashRadius,
    recoil,
    adsFov,
    hasLaser: custom.underbarrel === 'laser_sight',
    hasIncendiary: custom.magazine === 'incendiary',
    hasThermal: custom.optic === 'thermal',
  };
}

export const MEDKIT_PRICE = 120;
export const MEDKIT_HEAL_AMOUNT = 60;
export const MAX_MEDKITS = 5;
export const AMMO_RESUPPLY_PRICE = 150;
export const ARMOR_REPAIR_PRICE = 140;
export const SAFE_HOUSE_RADIUS = 46;
export const WORLD_BOUNDARY = 620;

export interface SavedPlayerProgress {
  cash: number;
  kills: number;
  armorLevel: number;
  medKits: number;
  ownedWeapons: WeaponId[];
  equippedWeapons: WeaponId[];
  customizations: Record<WeaponId, WeaponCustomization>;
  unlockedAttachments: Record<WeaponId, string[]>;
}
