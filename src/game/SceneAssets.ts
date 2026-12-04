import * as THREE from 'three';

export const ROAD_WIDTH = 16; // 4 lanes * 4m each
export const LANE_WIDTH = 4;
export const LANE_CENTERS = [-6, -2, 2, 6] as const;

export interface PlayerCarRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  brakeLightMaterials: THREE.MeshStandardMaterial[];
  nitroFlames: THREE.Mesh[];
  nitroLight: THREE.PointLight;
}

export interface TrafficCarRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  halfWidth: number;
  halfLength: number;
}

export interface ObstacleRig {
  group: THREE.Group;
  beacon?: THREE.Mesh;
  halfWidth: number;
  halfLength: number;
}

export function createRoadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Base dark asphalt
  ctx.fillStyle = '#1b1f27';
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle asphalt grain noise
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const v = 22 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v}, ${v + 3}, ${v + 8})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire-wear tracks down each of the 4 lanes
  const lanePx = 1024 / 4;
  for (let lane = 0; lane < 4; lane++) {
    const cx = lane * lanePx + lanePx * 0.5;
    const grad = ctx.createLinearGradient(cx - 55, 0, cx + 55, 0);
    grad.addColorStop(0, 'rgba(10,12,16,0)');
    grad.addColorStop(0.25, 'rgba(10,12,16,0.28)');
    grad.addColorStop(0.5, 'rgba(18,22,28,0.06)');
    grad.addColorStop(0.75, 'rgba(10,12,16,0.28)');
    grad.addColorStop(1, 'rgba(10,12,16,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 55, 0, 110, 1024);
  }

  // Outer shoulder lines (amber left, crisp white right)
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(16, 0, 14, 1024);

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(1024 - 30, 0, 14, 1024);

  // Dashed lane dividers (3 inner dividers)
  ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
  const dashCount = 4;
  const dashPeriod = 1024 / dashCount;
  const dashLen = dashPeriod * 0.48;
  for (let d = 1; d <= 3; d++) {
    const x = d * lanePx - 6;
    for (let i = 0; i < dashCount; i++) {
      ctx.fillRect(x, i * dashPeriod + 24, 12, dashLen);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 2);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createBuildingTexture(accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 512);

  // Vertical architectural ribs
  ctx.fillStyle = '#1e293b';
  for (let x = 0; x < 256; x += 32) {
    ctx.fillRect(x, 0, 4, 512);
  }

  // Lit window grid
  const cols = 8;
  const rows = 20;
  const padX = 8;
  const padY = 8;
  const cellW = 256 / cols;
  const cellH = 512 / rows;

  for (let r = 1; r < rows - 1; r++) {
    const floorLitChance = 0.35 + Math.random() * 0.45;
    for (let c = 0; c < cols; c++) {
      if (Math.random() < floorLitChance) {
        const roll = Math.random();
        if (roll < 0.55) {
          ctx.fillStyle = '#fde68a';
        } else if (roll < 0.85) {
          ctx.fillStyle = '#7dd3fc';
        } else {
          ctx.fillStyle = accentHex;
        }
      } else {
        ctx.fillStyle = '#172133';
      }
      ctx.fillRect(
        c * cellW + padX * 0.6,
        r * cellH + padY * 0.5,
        cellW - padX * 1.2,
        cellH - padY,
      );
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyDome(): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#050816');
  grad.addColorStop(0.32, '#11183a');
  grad.addColorStop(0.47, '#3b1d5e');
  grad.addColorStop(0.53, '#be3b5e');
  grad.addColorStop(0.58, '#f97316');
  grad.addColorStop(0.65, '#1e1b33');
  grad.addColorStop(1.0, '#0b1020');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle stars in upper sky
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  for (let i = 0; i < 220; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 210;
    const s = Math.random() < 0.2 ? 2 : 1;
    ctx.fillRect(x, y, s, s);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const geo = new THREE.SphereGeometry(260, 32, 24);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  return new THREE.Mesh(geo, mat);
}

function createWheel(radius: number, width: number): THREE.Group {
  const wheel = new THREE.Group();

  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15181e,
    roughness: 0.85,
    metalness: 0.1,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  const rimGeo = new THREE.CylinderGeometry(
    radius * 0.62,
    radius * 0.62,
    width + 0.02,
    14,
  );
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd4dbe5,
    roughness: 0.25,
    metalness: 0.88,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wheel.add(rim);

  // Spokes / hubcap detail so wheel spin is clearly visible
  const spokeGeo = new THREE.BoxGeometry(width + 0.04, radius * 1.1, 0.07);
  const spokeMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.35,
    metalness: 0.8,
  });
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(spokeGeo, spokeMat);
    spoke.rotation.x = (i * Math.PI) / 3;
    wheel.add(spoke);
  }

  return wheel;
}

export function createPlayerCar(): PlayerCarRig {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Object3D[] = [];
  const brakeLightMaterials: THREE.MeshStandardMaterial[] = [];
  const nitroFlames: THREE.Mesh[] = [];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xe11d48,
    metalness: 0.55,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.4,
    roughness: 0.45,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x090d16,
    metalness: 0.15,
    roughness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.9,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.8,
    roughness: 0.25,
  });

  // Lower aero chassis & splitter
  const lowerChassis = new THREE.Mesh(
    new THREE.BoxGeometry(2.06, 0.24, 4.45),
    carbonMat,
  );
  lowerChassis.position.set(0, 0.32, 0);
  lowerChassis.castShadow = true;
  lowerChassis.receiveShadow = true;
  group.add(lowerChassis);

  // Main sculpted body
  const mainBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.94, 0.46, 4.28),
    bodyMat,
  );
  mainBody.position.set(0, 0.58, 0);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);

  // Front sloped nose
  const frontNose = new THREE.Mesh(
    new THREE.BoxGeometry(1.84, 0.3, 1.25),
    bodyMat,
  );
  frontNose.position.set(0, 0.56, -1.52);
  frontNose.rotation.x = 0.16;
  frontNose.castShadow = true;
  group.add(frontNose);

  // Racing center stripe
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.02, 4.18),
    carbonMat,
  );
  stripe.position.set(0, 0.82, 0.02);
  group.add(stripe);

  // Side skirts with cyan aero accent
  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.14, 2.5),
      carbonMat,
    );
    skirt.position.set(side * 1.02, 0.28, 0);
    group.add(skirt);

    const sideAccent = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.05, 1.9),
      accentMat,
    );
    sideAccent.position.set(side * 1.06, 0.28, 0);
    group.add(sideAccent);
  }

  // Aerodynamic cabin
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.52, 0.44, 1.95),
    glassMat,
  );
  cabin.position.set(0, 0.96, 0.2);
  cabin.castShadow = true;
  group.add(cabin);

  // Roof cap
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.08, 1.28),
    bodyMat,
  );
  roof.position.set(0, 1.18, 0.28);
  roof.castShadow = true;
  group.add(roof);

  // Side mirrors
  for (const side of [-1, 1]) {
    const mirror = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.1, 0.14),
      bodyMat,
    );
    mirror.position.set(side * 0.98, 0.86, -0.45);
    group.add(mirror);
  }

  // Rear GT spoiler wing
  const wingBlade = new THREE.Mesh(
    new THREE.BoxGeometry(2.05, 0.07, 0.4),
    carbonMat,
  );
  wingBlade.position.set(0, 1.16, 1.92);
  wingBlade.rotation.x = -0.14;
  wingBlade.castShadow = true;
  group.add(wingBlade);

  for (const side of [-0.62, 0.62]) {
    const strut = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.36, 0.24),
      carbonMat,
    );
    strut.position.set(side, 0.96, 1.88);
    group.add(strut);

    const endplate = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.24, 0.48),
      bodyMat,
    );
    endplate.position.set(side < 0 ? -1.03 : 1.03, 1.14, 1.92);
    group.add(endplate);
  }

  // LED Headlights (-Z front)
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 3.0,
  });
  for (const side of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.1, 0.12),
      headlightMat,
    );
    hl.position.set(side, 0.56, -2.14);
    group.add(hl);
  }

  // Headlight illumination on the road ahead
  const headlightBeam = new THREE.SpotLight(0xe0f2fe, 18, 42, Math.PI / 5, 0.55, 1.4);
  headlightBeam.position.set(0, 0.85, -2.1);
  const target = new THREE.Object3D();
  target.position.set(0, 0.1, -24);
  group.add(target);
  headlightBeam.target = target;
  group.add(headlightBeam);

  // LED Tail / Brake Lights (+Z rear)
  for (const side of [-0.68, 0.68]) {
    const brakeMat = new THREE.MeshStandardMaterial({
      color: 0xff1e38,
      emissive: 0xff0022,
      emissiveIntensity: 2.0,
    });
    brakeLightMaterials.push(brakeMat);
    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.11, 0.1),
      brakeMat,
    );
    tl.position.set(side, 0.64, 2.13);
    group.add(tl);
  }

  // Rear diffuser + twin exhaust pipes + nitro flames
  const diffuser = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.2, 0.18),
    carbonMat,
  );
  diffuser.position.set(0, 0.31, 2.16);
  group.add(diffuser);

  const exhaustMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.9,
    roughness: 0.2,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.9,
  });

  for (const side of [-0.42, 0.42]) {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.25, 12),
      exhaustMat,
    );
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(side, 0.34, 2.2);
    group.add(pipe);

    const flameGeo = new THREE.ConeGeometry(0.11, 0.95, 12);
    flameGeo.rotateX(Math.PI / 2);
    flameGeo.translate(0, 0, 0.45);
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(side, 0.34, 2.24);
    flame.visible = false;
    group.add(flame);
    nitroFlames.push(flame);
  }

  const nitroLight = new THREE.PointLight(0x38bdf8, 0, 9);
  nitroLight.position.set(0, 0.45, 2.7);
  group.add(nitroLight);

  // 4 Wheels
  const wheelOffsets: Array<[number, number, boolean]> = [
    [-0.98, -1.35, true],
    [0.98, -1.35, true],
    [-0.98, 1.35, false],
    [0.98, 1.35, false],
  ];
  for (const [x, z, isFront] of wheelOffsets) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.36, z);
    const wheel = createWheel(0.36, 0.28);
    pivot.add(wheel);
    group.add(pivot);
    wheels.push(wheel);
    if (isFront) {
      frontWheelPivots.push(pivot);
    }
  }

  return {
    group,
    wheels,
    frontWheelPivots,
    brakeLightMaterials,
    nitroFlames,
    nitroLight,
  };
}

export type TrafficVariant = 'sedan' | 'suv' | 'coupe' | 'van';

const TRAFFIC_COLORS = [
  0x2563eb, // cobalt blue
  0xeab308, // taxi amber
  0x10b981, // emerald
  0xf97316, // burnt orange
  0x8b5cf6, // violet
  0xe2e8f0, // pearl silver
  0x06b6d4, // cyan
];

export function createTrafficCar(variant: TrafficVariant): TrafficCarRig {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  const color =
    TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)];
  const paintMat = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.45,
    roughness: 0.28,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.6,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.2,
    roughness: 0.1,
  });

  let width = 1.92;
  let length = 4.25;
  let bodyHeight = 0.56;
  let cabinHeight = 0.52;
  let cabinLength = 2.1;

  if (variant === 'suv') {
    width = 2.08;
    length = 4.55;
    bodyHeight = 0.72;
    cabinHeight = 0.62;
    cabinLength = 2.65;
  } else if (variant === 'van') {
    width = 2.12;
    length = 4.95;
    bodyHeight = 0.85;
    cabinHeight = 0.75;
    cabinLength = 3.55;
  } else if (variant === 'coupe') {
    width = 1.9;
    length = 4.15;
    bodyHeight = 0.48;
    cabinHeight = 0.44;
    cabinLength = 1.85;
  }

  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(width, bodyHeight, length),
    paintMat,
  );
  chassis.position.set(0, 0.34 + bodyHeight * 0.5, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.82, cabinHeight, cabinLength),
    glassMat,
  );
  cabin.position.set(0, 0.34 + bodyHeight + cabinHeight * 0.46, 0.15);
  cabin.castShadow = true;
  group.add(cabin);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.78, 0.08, cabinLength * 0.82),
    paintMat,
  );
  roof.position.set(0, 0.34 + bodyHeight + cabinHeight * 0.94, 0.15);
  group.add(roof);

  // Bumpers
  const frontBumper = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.04, 0.2, 0.16),
    darkMat,
  );
  frontBumper.position.set(0, 0.36, -length * 0.5);
  group.add(frontBumper);

  const rearBumper = frontBumper.clone();
  rearBumper.position.z = length * 0.5;
  group.add(rearBumper);

  // Headlights (-Z)
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 1.8,
  });
  for (const side of [-width * 0.34, width * 0.34]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.08), hlMat);
    hl.position.set(side, 0.55, -length * 0.5 - 0.02);
    group.add(hl);
  }

  // Taillights (+Z facing player)
  const tlMat = new THREE.MeshStandardMaterial({
    color: 0xff2244,
    emissive: 0xff0022,
    emissiveIntensity: 2.2,
  });
  for (const side of [-width * 0.35, width * 0.35]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), tlMat);
    tl.position.set(side, 0.62, length * 0.5 + 0.02);
    group.add(tl);
  }

  // Wheels
  const wheelRadius = variant === 'suv' || variant === 'van' ? 0.38 : 0.34;
  const wheelZ = length * 0.32;
  const wheelX = width * 0.49;
  for (const [x, z] of [
    [-wheelX, -wheelZ],
    [wheelX, -wheelZ],
    [-wheelX, wheelZ],
    [wheelX, wheelZ],
  ]) {
    const w = createWheel(wheelRadius, 0.24);
    w.position.set(x, wheelRadius, z);
    group.add(w);
    wheels.push(w);
  }

  return {
    group,
    wheels,
    halfWidth: width * 0.5,
    halfLength: length * 0.5,
  };
}

export function createObstacle(kind: 'barrier' | 'cones'): ObstacleRig {
  const group = new THREE.Group();

  if (kind === 'barrier') {
    const orangeMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.45,
    });
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.4,
    });
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.7,
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.35, 0.8), baseMat);
    base.position.y = 0.175;
    base.castShadow = true;
    group.add(base);

    const stripeWidth = 0.52;
    for (let i = 0; i < 5; i++) {
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(stripeWidth, 0.62, 0.46),
        i % 2 === 0 ? orangeMat : whiteMat,
      );
      panel.position.set((i - 2) * stripeWidth, 0.66, 0);
      panel.castShadow = true;
      group.add(panel);
    }

    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 3.0,
    });
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.24, 12),
      beaconMat,
    );
    beacon.position.set(0, 1.08, 0);
    group.add(beacon);

    return {
      group,
      beacon,
      halfWidth: 1.35,
      halfLength: 0.45,
    };
  }

  // Cones cluster
  const coneMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.4,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.4,
  });

  for (const offsetX of [-0.75, 0, 0.75]) {
    const coneBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.08, 0.54),
      coneMat,
    );
    coneBase.position.set(offsetX, 0.04, 0);
    group.add(coneBase);

    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.85, 14),
      coneMat,
    );
    cone.position.set(offsetX, 0.46, 0);
    cone.castShadow = true;
    group.add(cone);

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.15, 0.18, 14),
      collarMat,
    );
    collar.position.set(offsetX, 0.52, 0);
    group.add(collar);
  }

  return {
    group,
    halfWidth: 1.1,
    halfLength: 0.45,
  };
}

export function createRoadSegment(
  length: number,
  roadTexture: THREE.CanvasTexture,
): THREE.Group {
  const seg = new THREE.Group();

  // Main 4-lane asphalt road
  const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, length);
  roadGeo.rotateX(-Math.PI / 2);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTexture,
    roughness: 0.78,
    metalness: 0.08,
  });
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.receiveShadow = true;
  seg.add(road);

  // Grass/terrain shoulders extending far to both sides
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0x101d1c,
    roughness: 0.95,
  });
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Mesh(
      new THREE.PlaneGeometry(90, length),
      terrainMat,
    );
    shoulder.rotation.x = -Math.PI / 2;
    shoulder.position.set(side * (ROAD_WIDTH * 0.5 + 45), -0.04, 0);
    shoulder.receiveShadow = true;
    seg.add(shoulder);
  }

  // Guardrails on left and right edges
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.72,
    roughness: 0.35,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.6,
    roughness: 0.5,
  });

  const postCount = 6;
  const step = length / postCount;

  for (const side of [-1, 1]) {
    const railX = side * (ROAD_WIDTH * 0.5 + 0.55);
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.28, length),
      railMat,
    );
    rail.position.set(railX, 0.58, 0);
    rail.castShadow = true;
    seg.add(rail);

    for (let i = 0; i < postCount; i++) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.8, 0.16),
        postMat,
      );
      post.position.set(
        railX + side * 0.08,
        0.4,
        -length * 0.5 + (i + 0.5) * step,
      );
      seg.add(post);
    }
  }

  return seg;
}

export function createStreetLamp(side: -1 | 1): THREE.Group {
  const lamp = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.75,
    roughness: 0.35,
  });

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.13, 6.8, 8),
    poleMat,
  );
  pole.position.y = 3.4;
  pole.castShadow = true;
  lamp.add(pole);

  const arm = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.1, 0.1),
    poleMat,
  );
  arm.position.set(-side * 0.95, 6.75, 0);
  lamp.add(arm);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfde68a,
    emissiveIntensity: 3.0,
  });
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.28), bulbMat);
  bulb.position.set(-side * 1.75, 6.68, 0);
  lamp.add(bulb);

  return lamp;
}

export function createTree(isPine: boolean): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x452719,
    roughness: 0.9,
  });
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.32, 1.8, 7),
    trunkMat,
  );
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  tree.add(trunk);

  if (isPine) {
    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0x14532d,
      roughness: 0.85,
    });
    const layers = [
      { r: 1.55, h: 2.3, y: 2.4 },
      { r: 1.2, h: 2.0, y: 3.7 },
      { r: 0.82, h: 1.6, y: 4.8 },
    ];
    for (const l of layers) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(l.r, l.h, 8),
        foliageMat,
      );
      cone.position.y = l.y;
      cone.castShadow = true;
      tree.add(cone);
    }
  } else {
    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0x166534,
      roughness: 0.85,
    });
    const crown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.5, 1),
      foliageMat,
    );
    crown.position.y = 3.1;
    crown.castShadow = true;
    tree.add(crown);
  }

  return tree;
}

export function createBuilding(
  width: number,
  height: number,
  depth: number,
  windowTex: THREE.CanvasTexture,
  accentColor: number,
): THREE.Group {
  const bldg = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    map: windowTex,
    roughness: 0.55,
    metalness: 0.25,
    emissive: 0x1e293b,
    emissiveMap: windowTex,
    emissiveIntensity: 0.85,
  });

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    bodyMat,
  );
  body.position.y = height * 0.5;
  bldg.add(body);

  // Rooftop neon trim
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 2.2,
  });
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.16, 0.28, depth + 0.16),
    trimMat,
  );
  trim.position.y = height - 0.18;
  bldg.add(trim);

  return bldg;
}
