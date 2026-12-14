import * as THREE from 'three';
import {
  DEMON_CATALOG,
  FINISH_OPTIONS,
  type DemonType,
  type WeaponCustomization,
  type WeaponId,
} from './types';
import type { ProceduralTexturePack } from './textures';

export interface ApacheModelHandle {
  group: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  chinTurret: THREE.Group;
  muzzlePoint: THREE.Object3D;
}

export interface BuggyModelHandle {
  group: THREE.Group;
  frontWheels: THREE.Group[];
  rearWheels: THREE.Group[];
  roofTurret: THREE.Group;
  muzzlePoint: THREE.Object3D;
}

export interface DemonModelHandle {
  group: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  coreMesh: THREE.Mesh;
  hitRadius: number;
  hitHeight: number;
}

/**
 * Builds the detailed 12+ part AH-64 Apache Attack Helicopter.
 * Bottom of skids sits at local y = 0. Forward is -Z.
 */
export function buildApacheModel(
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
): ApacheModelHandle {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x353b34,
    map: textures.carbonFiberColor,
    roughness: 0.52,
    metalness: 0.48,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e23,
    roughness: 0.35,
    metalness: 0.85,
  });
  const rotorBladeMat = new THREE.MeshStandardMaterial({
    color: 0x20242a,
    roughness: 0.4,
    metalness: 0.7,
  });
  const tipYellowMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.4,
    metalness: 0.3,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    metalness: 0.1,
    roughness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.65,
    transparent: true,
    opacity: isSoftwareGl ? 0.55 : 0.88,
    ior: 1.5,
    clearcoat: 1.0,
  });

  // 1. Primary Fuselage (sculpted extruded side profile)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-4.4, 1.0);
  hullShape.lineTo(-1.8, 1.35);
  hullShape.lineTo(1.2, 1.55);
  hullShape.lineTo(2.8, 2.25);
  hullShape.lineTo(1.8, 2.65);
  hullShape.lineTo(-1.2, 2.55);
  hullShape.lineTo(-3.2, 1.9);
  hullShape.lineTo(-4.4, 1.35);
  hullShape.closePath();

  const fuselageGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.5,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.14,
    bevelSegments: 2,
  });
  fuselageGeo.center();
  // Orient so shape length runs along Z (forward -Z)
  fuselageGeo.rotateY(Math.PI / 2);
  const fuselage = new THREE.Mesh(fuselageGeo, hullMat);
  fuselage.position.set(0, 1.75, 0);
  fuselage.castShadow = !isSoftwareGl;
  fuselage.receiveShadow = true;
  group.add(fuselage);

  // 2. Stepped Tandem Cockpit Canopy
  const canopyGeo = new THREE.BoxGeometry(1.18, 0.95, 3.2);
  const canopy = new THREE.Mesh(canopyGeo, glassMat);
  canopy.position.set(0, 2.42, -1.35);
  canopy.rotation.x = 0.18;
  group.add(canopy);

  // Cockpit frame bars
  const frameGeo = new THREE.BoxGeometry(1.24, 0.1, 3.26);
  const frame = new THREE.Mesh(frameGeo, darkMetalMat);
  frame.position.set(0, 2.86, -1.35);
  frame.rotation.x = 0.18;
  group.add(frame);

  // 3. Nose TADS / PNVS Sensor Turret
  const noseSensor = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.72, 12), darkMetalMat);
  noseSensor.rotation.x = Math.PI / 2;
  noseSensor.position.set(0, 1.68, -4.15);
  group.add(noseSensor);

  const sensorLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.8, roughness: 0.1, metalness: 0.8 }),
  );
  sensorLens.position.set(0, 1.68, -4.48);
  group.add(sensorLens);

  // 4. Twin T700 Turboshaft Engine Nacelles
  for (const side of [-1, 1]) {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 2.9, 12), hullMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(side * 1.1, 2.48, 0.35);
    nacelle.castShadow = !isSoftwareGl;
    group.add(nacelle);

    const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.35, 12), darkMetalMat);
    intake.rotation.x = Math.PI / 2;
    intake.position.set(side * 1.1, 2.48, -1.15);
    group.add(intake);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.5, 12), darkMetalMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(side * 1.1, 2.48, 1.85);
    group.add(exhaust);
  }

  // 5. Stub Wings & 4 Hydra-70 Rocket Pods
  const wingGeo = new THREE.BoxGeometry(5.6, 0.18, 1.15);
  const wings = new THREE.Mesh(wingGeo, hullMat);
  wings.position.set(0, 1.68, 0.05);
  wings.castShadow = !isSoftwareGl;
  group.add(wings);

  for (const xPos of [-2.45, -1.65, 1.65, 2.45]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.65, 10), darkMetalMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(xPos, 1.38, -0.05);
    group.add(pod);

    const podCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5, metalness: 0.3 }),
    );
    podCap.rotation.x = Math.PI / 2;
    podCap.position.set(xPos, 1.38, -0.88);
    group.add(podCap);
  }

  // Wingtip Navigation Lights
  const portLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  portLight.position.set(-2.85, 1.72, 0.05);
  group.add(portLight);

  const stbdLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x22c55e }),
  );
  stbdLight.position.set(2.85, 1.72, 0.05);
  group.add(stbdLight);

  // 6. Tail Boom + Vertical Fin + Stabilator
  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.52, 5.4, 10), hullMat);
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 2.15, 4.75);
  tailBoom.castShadow = !isSoftwareGl;
  group.add(tailBoom);

  const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.55, 1.05), hullMat);
  vFin.position.set(0, 2.75, 7.25);
  vFin.rotation.x = -0.35;
  group.add(vFin);

  const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.6), hullMat);
  hStab.position.set(0, 3.25, 7.55);
  group.add(hStab);

  // 7. Landing Gear (Grounded at y = 0)
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.15, 8), darkMetalMat);
    strut.position.set(side * 1.15, 0.72, -1.65);
    strut.rotation.z = side * 0.35;
    group.add(strut);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14), darkMetalMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 1.38, 0.32, -1.65);
    group.add(wheel);
  }
  // Tail wheel
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12), darkMetalMat);
  tailWheel.rotation.z = Math.PI / 2;
  tailWheel.position.set(0, 0.18, 6.75);
  group.add(tailWheel);
  const tailStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 8), darkMetalMat);
  tailStrut.position.set(0, 1.08, 6.75);
  group.add(tailStrut);

  // 8. M230 30mm Chin Chain Gun Turret
  const chinTurret = new THREE.Group();
  chinTurret.position.set(0, 1.05, -2.55);
  const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.35, 10), darkMetalMat);
  chinTurret.add(turretBase);
  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.85), darkMetalMat);
  gunBody.position.set(0, -0.18, -0.2);
  chinTurret.add(gunBody);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.55, 8), darkMetalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, -0.18, -1.15);
  chinTurret.add(barrel);
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, -0.18, -1.98);
  chinTurret.add(muzzlePoint);
  group.add(chinTurret);

  // 9. 4-Blade Main Rotor + Longbow Radar Mast
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 3.25, 0.1);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.7, 12), darkMetalMat);
  mainRotor.add(mast);
  const radome = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.32, 16), hullMat);
  radome.position.y = 0.52;
  mainRotor.add(radome);

  for (let i = 0; i < 4; i++) {
    const bladeHolder = new THREE.Group();
    bladeHolder.rotation.y = (i * Math.PI) / 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 6.2), rotorBladeMat);
    blade.position.z = 3.25;
    bladeHolder.add(blade);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.35), tipYellowMat);
    tip.position.z = 6.2;
    bladeHolder.add(tip);
    mainRotor.add(bladeHolder);
  }
  group.add(mainRotor);

  // 10. Tail Rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.32, 3.05, 7.52);
  for (let i = 0; i < 4; i++) {
    const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.25, 0.16), rotorBladeMat);
    tBlade.rotation.x = (i * Math.PI) / 2 + 0.3;
    tailRotor.add(tBlade);
  }
  group.add(tailRotor);

  return { group, mainRotor, tailRotor, chinTurret, muzzlePoint };
}

/**
 * Builds the UAC Armored Recon 4x4 Buggy.
 * Bottom of tires sits at local y = 0. Forward is -Z.
 */
export function buildBuggyModel(
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
): BuggyModelHandle {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x3b4252,
    map: textures.uacSteelColor,
    normalMap: textures.uacSteelNormal,
    roughness: 0.42,
    metalness: 0.65,
  });
  const cageMat = new THREE.MeshStandardMaterial({
    color: 0x181a20,
    roughness: 0.35,
    metalness: 0.85,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x141619,
    roughness: 0.88,
    metalness: 0.08,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.25,
    metalness: 0.9,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.15,
    transparent: true,
    opacity: 0.6,
  });

  // Lower Armored Chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.72, 4.7), bodyMat);
  chassis.position.set(0, 0.88, 0);
  chassis.castShadow = !isSoftwareGl;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Sloped Hood
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.42, 1.65), bodyMat);
  hood.position.set(0, 1.25, -1.35);
  hood.rotation.x = 0.16;
  hood.castShadow = !isSoftwareGl;
  group.add(hood);

  // Roll Cage & Roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 2.05), cageMat);
  roof.position.set(0, 2.15, 0.25);
  group.add(roof);

  const pillarCoords = [
    [-0.9, 1.68, -0.68],
    [0.9, 1.68, -0.68],
    [-0.9, 1.68, 1.2],
    [0.9, 1.68, 1.2],
  ];
  for (const [px, py, pz] of pillarCoords) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.05, 8), cageMat);
    p.position.set(px, py, pz);
    if (pz < 0) p.rotation.x = -0.22;
    group.add(p);
  }

  // Windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 0.08), glassMat);
  windshield.position.set(0, 1.72, -0.68);
  windshield.rotation.x = -0.3;
  group.add(windshield);

  // Bull Bar & Headlights
  const bullbar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.25), cageMat);
  bullbar.position.set(0, 0.92, -2.42);
  group.add(bullbar);

  for (const sx of [-0.75, 0.75]) {
    const hl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    hl.rotation.x = Math.PI / 2;
    hl.position.set(sx, 1.15, -2.36);
    group.add(hl);
  }

  // 4 Knobby Wheels (grounded at y = 0, radius = 0.56)
  const frontWheels: THREE.Group[] = [];
  const rearWheels: THREE.Group[] = [];
  const wheelCoords: [number, number, boolean][] = [
    [-1.22, -1.55, true],
    [1.22, -1.55, true],
    [-1.22, 1.55, false],
    [1.22, 1.55, false],
  ];

  for (const [wx, wz, isFront] of wheelCoords) {
    const wPivot = new THREE.Group();
    wPivot.position.set(wx, 0.56, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.42, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = !isSoftwareGl;
    wPivot.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.44, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    wPivot.add(rim);
    group.add(wPivot);
    if (isFront) frontWheels.push(wPivot);
    else rearWheels.push(wPivot);
  }

  // Roof Heavy Machine Gun Turret
  const roofTurret = new THREE.Group();
  roofTurret.position.set(0, 2.28, 0.25);
  const tMount = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.24, 12), cageMat);
  roofTurret.add(tMount);
  const gunBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.25, 0.75), cageMat);
  gunBox.position.set(0, 0.22, -0.15);
  roofTurret.add(gunBox);
  const gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.25, 8), rimMat);
  gunBarrel.rotation.x = Math.PI / 2;
  gunBarrel.position.set(0, 0.24, -0.95);
  roofTurret.add(gunBarrel);
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.24, -1.62);
  roofTurret.add(muzzlePoint);
  group.add(roofTurret);

  return { group, frontWheels, rearWheels, roofTurret, muzzlePoint };
}

/**
 * Builds one of the 6 distinct Demon archetypes as a composite multi-part group.
 * Bottom-center pivoted at y = 0. Forward is -Z.
 */
export function buildDemonModel(type: DemonType, isSoftwareGl: boolean): DemonModelHandle {
  const def = DEMON_CATALOG[type];
  const group = new THREE.Group();
  const s = def.scale;

  const skinMat = new THREE.MeshStandardMaterial({
    color: def.color,
    roughness: 0.62,
    metalness: 0.18,
  });
  const chitinMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b18,
    roughness: 0.38,
    metalness: 0.55,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: def.accentColor,
    emissive: def.accentColor,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  let coreMesh: THREE.Mesh;
  let hitRadius = 0.9 * s;
  let hitHeight = 2.3 * s;

  if (type === 'cacodemon') {
    // Floating horned crimson sphere beast
    const body = new THREE.Mesh(new THREE.SphereGeometry(1.1 * s, 18, 16), skinMat);
    body.position.y = 2.2 * s;
    body.castShadow = !isSoftwareGl;
    group.add(body);
    coreMesh = body;

    // Cyclops glowing eye
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.34 * s, 12, 12), glowMat);
    eye.position.set(0, 2.45 * s, -0.96 * s);
    group.add(eye);

    // Maw & fangs
    const maw = new THREE.Mesh(new THREE.BoxGeometry(0.95 * s, 0.36 * s, 0.35 * s), chitinMat);
    maw.position.set(0, 1.78 * s, -0.92 * s);
    group.add(maw);

    // Crown horns
    for (let i = -2; i <= 2; i++) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14 * s, 0.68 * s, 7), chitinMat);
      horn.position.set(i * 0.34 * s, 3.22 * s, (Math.abs(i) * 0.18 - 0.1) * s);
      horn.rotation.z = -i * 0.22;
      group.add(horn);
    }

    hitRadius = 1.25 * s;
    hitHeight = 3.3 * s;
    group.add(leftArm, rightArm, leftLeg, rightLeg);
    return { group, leftArm, rightArm, leftLeg, rightLeg, coreMesh, hitRadius, hitHeight };
  }

  // Bipedal / Quadruped body assembly
  const torsoW = type === 'mancubus' ? 1.45 * s : type === 'pinky' ? 1.15 * s : 0.92 * s;
  const torsoH = type === 'mancubus' ? 1.25 * s : 1.05 * s;
  const legH = type === 'pinky' ? 0.85 * s : 0.98 * s;

  const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoW, torsoH, 0.68 * s), skinMat);
  torso.position.y = legH + torsoH * 0.5;
  torso.castShadow = !isSoftwareGl;
  group.add(torso);
  coreMesh = torso;

  // Chest armor / glowing furnace core
  const chestPlate = new THREE.Mesh(
    new THREE.BoxGeometry(torsoW * 0.72, torsoH * 0.55, 0.74 * s),
    type === 'hell_soldier' ? chitinMat : glowMat,
  );
  chestPlate.position.set(0, legH + torsoH * 0.55, -0.02 * s);
  group.add(chestPlate);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56 * s, 0.56 * s, 0.58 * s), skinMat);
  head.position.set(0, legH + torsoH + 0.3 * s, type === 'pinky' ? -0.35 * s : -0.05 * s);
  head.castShadow = !isSoftwareGl;
  group.add(head);

  // Glowing Eyes
  for (const ex of [-0.14 * s, 0.14 * s]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075 * s, 8, 8), glowMat);
    eye.position.set(ex, head.position.y + 0.06 * s, head.position.z - 0.3 * s);
    group.add(eye);
  }

  // Horns for demonic archetypes (Imp, Pinky, Baron)
  if (type === 'imp' || type === 'pinky' || type === 'baron') {
    const hornLen = type === 'baron' ? 0.72 * s : 0.42 * s;
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09 * s, hornLen, 7), chitinMat);
      horn.position.set(side * 0.28 * s, head.position.y + 0.38 * s, head.position.z);
      horn.rotation.z = -side * 0.42;
      horn.rotation.x = 0.25;
      group.add(horn);
    }
  }

  // Arms / Weapons
  const armW = type === 'mancubus' ? 0.42 * s : 0.26 * s;
  const armH = 0.92 * s;
  for (const [armGroup, side] of [
    [leftArm, -1],
    [rightArm, 1],
  ] as const) {
    armGroup.position.set(side * (torsoW * 0.5 + armW * 0.55), legH + torsoH * 0.85, 0);
    const armMesh = new THREE.Mesh(new THREE.BoxGeometry(armW, armH, armW), skinMat);
    armMesh.position.y = -armH * 0.45;
    armMesh.castShadow = !isSoftwareGl;
    armGroup.add(armMesh);

    if (type === 'mancubus' || type === 'baron') {
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.2 * s, 0.65 * s, 8), type === 'mancubus' ? chitinMat : glowMat);
      cannon.rotation.x = Math.PI / 2;
      cannon.position.set(0, -armH * 0.8, -0.25 * s);
      armGroup.add(cannon);
    } else if (type === 'hell_soldier' && side === 1) {
      const gun = new THREE.Mesh(new THREE.BoxGeometry(0.12 * s, 0.16 * s, 0.82 * s), chitinMat);
      gun.position.set(0, -armH * 0.75, -0.45 * s);
      armGroup.add(gun);
    }
    group.add(armGroup);
  }

  // Legs (grounded at y = 0)
  for (const [legGroup, side] of [
    [leftLeg, -1],
    [rightLeg, 1],
  ] as const) {
    legGroup.position.set(side * torsoW * 0.27, legH, 0);
    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32 * s, legH, 0.34 * s), chitinMat);
    legMesh.position.y = -legH * 0.5;
    legMesh.castShadow = !isSoftwareGl;
    legGroup.add(legMesh);
    group.add(legGroup);
  }

  hitRadius = 0.85 * s;
  hitHeight = legH + torsoH + 0.65 * s;
  return { group, leftArm, rightArm, leftLeg, rightLeg, coreMesh, hitRadius, hitHeight };
}

/**
 * Builds the first-person 3D weapon viewmodel dynamically reflecting
 * the weapon archetype AND all customized attachments (optic, barrel, mag, underbarrel, finish).
 */
export function buildWeaponViewModel(
  weaponId: WeaponId,
  custom: WeaponCustomization,
): { group: THREE.Group; muzzlePoint: THREE.Object3D; laserBeam: THREE.Mesh | null } {
  const group = new THREE.Group();
  const finish = FINISH_OPTIONS.find((f) => f.id === custom.finish) ?? FINISH_OPTIONS[0];

  const primaryMat = new THREE.MeshStandardMaterial({
    color: finish.primaryHex,
    metalness: finish.metalness,
    roughness: finish.roughness,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: finish.accentHex,
    metalness: 0.75,
    roughness: 0.28,
  });
  const darkGripMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    metalness: 0.2,
    roughness: 0.82,
  });

  // Base Receiver dimensions per weapon
  let receiverW = 0.075;
  let receiverH = 0.095;
  let receiverL = 0.36;
  let barrelLen = 0.24;
  let barrelRad = 0.018;

  if (weaponId === 'pistol') {
    receiverW = 0.055;
    receiverH = 0.075;
    receiverL = 0.24;
    barrelLen = 0.14;
    barrelRad = 0.014;
  } else if (weaponId === 'shotgun' || weaponId === 'super_shotgun') {
    receiverW = weaponId === 'super_shotgun' ? 0.11 : 0.08;
    receiverH = 0.09;
    receiverL = 0.4;
    barrelLen = 0.38;
    barrelRad = 0.022;
  } else if (weaponId === 'chaingun') {
    receiverW = 0.15;
    receiverH = 0.16;
    receiverL = 0.44;
    barrelLen = 0.48;
    barrelRad = 0.018;
  } else if (weaponId === 'rocket_launcher' || weaponId === 'bfg9000') {
    receiverW = 0.16;
    receiverH = 0.17;
    receiverL = 0.52;
    barrelLen = 0.35;
    barrelRad = 0.055;
  }

  // Receiver body
  const receiver = new THREE.Mesh(
    new THREE.BoxGeometry(receiverW, receiverH, receiverL),
    primaryMat,
  );
  group.add(receiver);

  // Pistol / Rifle Grip
  const grip = new THREE.Mesh(
    new THREE.BoxGeometry(receiverW * 0.72, 0.14, 0.075),
    darkGripMat,
  );
  grip.position.set(0, -receiverH * 0.85, receiverL * 0.28);
  grip.rotation.x = 0.22;
  group.add(grip);

  // Barrel(s)
  const bLen = custom.barrel === 'heavy_rifled' ? barrelLen * 1.25 : custom.barrel === 'suppressor' ? barrelLen * 1.15 : barrelLen;
  const bMat = custom.barrel === 'overcharged'
    ? new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.75, metalness: 0.85, roughness: 0.2 })
    : accentMat;

  if (weaponId === 'super_shotgun') {
    for (const bx of [-0.026, 0.026]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(barrelRad, barrelRad, bLen, 10), bMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(bx, 0.015, -receiverL * 0.5 - bLen * 0.5 + 0.04);
      group.add(b);
    }
  } else if (weaponId === 'chaingun') {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, bLen, 8), bMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(Math.cos(a) * 0.042, Math.sin(a) * 0.042, -receiverL * 0.5 - bLen * 0.5 + 0.04);
      group.add(b);
    }
  } else {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(barrelRad, barrelRad * 1.1, bLen, 12), bMat);
    b.rotation.x = Math.PI / 2;
    b.position.set(0, 0.015, -receiverL * 0.5 - bLen * 0.5 + 0.04);
    group.add(b);
  }

  // Suppressor / Muzzle Brake attachment
  if (custom.barrel === 'suppressor') {
    const supp = new THREE.Mesh(new THREE.CylinderGeometry(barrelRad * 1.75, barrelRad * 1.75, 0.16, 12), darkGripMat);
    supp.rotation.x = Math.PI / 2;
    supp.position.set(0, 0.015, -receiverL * 0.5 - bLen - 0.03);
    group.add(supp);
  }

  // Plasma / BFG glowing coils
  if (weaponId === 'plasma_rifle' || weaponId === 'bfg9000') {
    const coreColor = weaponId === 'bfg9000' ? 0x22c55e : 0x06b6d4;
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(receiverW * 1.08, receiverH * 0.35, receiverL * 0.62),
      new THREE.MeshStandardMaterial({ color: coreColor, emissive: coreColor, emissiveIntensity: 1.6 }),
    );
    core.position.set(0, 0.01, -0.04);
    group.add(core);
  }

  // Optic Attachment
  if (custom.optic === 'reflex') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.04, 0.055), darkGripMat);
    frame.position.set(0, receiverH * 0.5 + 0.022, 0.02);
    group.add(frame);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    dot.position.set(0, receiverH * 0.5 + 0.025, 0.02);
    group.add(dot);
  } else if (custom.optic === 'acog' || custom.optic === 'thermal') {
    const scope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.14, 12),
      custom.optic === 'thermal' ? accentMat : darkGripMat,
    );
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, receiverH * 0.5 + 0.028, 0.01);
    group.add(scope);
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.02, 12),
      new THREE.MeshBasicMaterial({ color: custom.optic === 'thermal' ? 0xf97316 : 0x38bdf8 }),
    );
    lens.position.set(0, receiverH * 0.5 + 0.028, 0.081);
    group.add(lens);
  }

  // Magazine Attachment
  if (custom.magazine === 'extended') {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.06, 12), darkGripMat);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, -receiverH * 0.72, -0.05);
    group.add(drum);
  } else if (custom.magazine === 'incendiary' || custom.magazine === 'ap_rounds') {
    const mag = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.11, 0.055),
      new THREE.MeshStandardMaterial({
        color: custom.magazine === 'incendiary' ? 0xf97316 : 0x38bdf8,
        emissive: custom.magazine === 'incendiary' ? 0xea580c : 0x0284c7,
        emissiveIntensity: 0.7,
      }),
    );
    mag.position.set(0, -receiverH * 0.75, -0.05);
    group.add(mag);
  }

  // Underbarrel Attachment + Laser Beam
  let laserBeam: THREE.Mesh | null = null;
  if (custom.underbarrel === 'tactical_grip') {
    const fg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.095, 8), darkGripMat);
    fg.position.set(0, -receiverH * 0.72, -receiverL * 0.35);
    fg.rotation.x = -0.25;
    group.add(fg);
  } else if (custom.underbarrel === 'laser_sight' || custom.underbarrel === 'stabilizer') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, 0.08), darkGripMat);
    box.position.set(receiverW * 0.5, -0.015, -receiverL * 0.38);
    group.add(box);
    if (custom.underbarrel === 'laser_sight') {
      const beamGeo = new THREE.CylinderGeometry(0.0025, 0.0025, 45, 6);
      beamGeo.rotateX(Math.PI / 2);
      beamGeo.translate(0, 0, -22.5);
      laserBeam = new THREE.Mesh(
        beamGeo,
        new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.55 }),
      );
      laserBeam.position.set(receiverW * 0.5, -0.015, -receiverL * 0.42);
      group.add(laserBeam);
    }
  }

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.015, -receiverL * 0.5 - bLen - (custom.barrel === 'suppressor' ? 0.1 : 0));
  group.add(muzzlePoint);

  return { group, muzzlePoint, laserBeam };
}

/**
 * Builds the Safe House Bastion compound at (0, 0) with grounded bunker,
 * glowing Armory terminal, safe zone perimeter pylons, and Helipad.
 */
export function buildSafeHouseCompound(
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
): { group: THREE.Group; armoryPos: THREE.Vector3; helipadPos: THREE.Vector3 } {
  const group = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x262b33,
    roughness: 0.85,
    metalness: 0.15,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.uacSteelColor,
    normalMap: textures.uacSteelNormal,
    roughness: 0.45,
    metalness: 0.65,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.35,
    metalness: 0.85,
  });

  // Main Concrete Apron (slightly raised y = 0.03 so no Z-fighting)
  const apron = new THREE.Mesh(new THREE.CylinderGeometry(38, 40, 0.25, 32), concreteMat);
  apron.position.set(0, 0.02, 0);
  apron.receiveShadow = true;
  group.add(apron);

  // Bunker Structure on North-West side of Safe House (-14, 0, -14)
  const bunker = new THREE.Group();
  bunker.position.set(-14, 0.14, -14);

  const bFloor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 14), concreteMat);
  bFloor.position.y = 0.15;
  bFloor.receiveShadow = true;
  bunker.add(bFloor);

  const bBack = new THREE.Mesh(new THREE.BoxGeometry(16, 5.4, 1.2), wallMat);
  bBack.position.set(0, 2.7, -6.4);
  bBack.castShadow = !isSoftwareGl;
  bBack.receiveShadow = true;
  bunker.add(bBack);

  for (const sx of [-7.4, 7.4]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5.4, 14), wallMat);
    sideWall.position.set(sx, 2.7, 0);
    sideWall.castShadow = !isSoftwareGl;
    sideWall.receiveShadow = true;
    bunker.add(sideWall);
  }

  const bRoof = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.8, 15.2), trimMat);
  bRoof.position.set(0, 5.65, 0);
  bRoof.castShadow = !isSoftwareGl;
  bunker.add(bRoof);

  // Glowing Armory Kiosk Terminal inside Bunker
  const kioskBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.35, 1.1), trimMat);
  kioskBase.position.set(0, 0.95, -4.6);
  bunker.add(kioskBase);

  const kioskScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 1.0),
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );
  kioskScreen.position.set(0, 2.25, -4.5);
  bunker.add(kioskScreen);

  const bunkerLight = new THREE.PointLight(0x4ade80, 12, 22, 1.5);
  bunkerLight.position.set(0, 4.4, -1.5);
  bunker.add(bunkerLight);

  group.add(bunker);

  // Helipad Platform on East side (18, 0.14, -8)
  const helipadPos = new THREE.Vector3(18, 0.25, -8);
  const helipadMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(11, 11.4, 0.24, 32),
    new THREE.MeshStandardMaterial({
      map: textures.helipadColor,
      roughness: 0.72,
      metalness: 0.2,
    }),
  );
  helipadMesh.position.set(helipadPos.x, 0.14, helipadPos.z);
  helipadMesh.receiveShadow = true;
  group.add(helipadMesh);

  // Safe Perimeter Pylons & Glowing Green Beacon Ring
  const pylonGeo = new THREE.CylinderGeometry(0.28, 0.36, 4.2, 8);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 2.0,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    const px = Math.cos(a) * 38;
    const pz = Math.sin(a) * 38;
    const pylon = new THREE.Mesh(pylonGeo, trimMat);
    pylon.position.set(px, 2.1, pz);
    pylon.castShadow = !isSoftwareGl;
    group.add(pylon);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), beaconMat);
    bulb.position.set(px, 4.35, pz);
    group.add(bulb);
  }

  return {
    group,
    armoryPos: new THREE.Vector3(-14, 0.3, -10.5),
    helipadPos,
  };
}
