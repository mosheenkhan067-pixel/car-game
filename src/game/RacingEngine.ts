import * as THREE from 'three';
import {
  LANE_CENTERS,
  ROAD_WIDTH,
  createBuilding,
  createBuildingTexture,
  createObstacle,
  createPlayerCar,
  createRoadSegment,
  createRoadTexture,
  createSkyDome,
  createStreetLamp,
  createTrafficCar,
  createTree,
  type ObstacleRig,
  type PlayerCarRig,
  type TrafficCarRig,
  type TrafficVariant,
} from './SceneAssets';
import type { SoundEngine } from '../audio/SoundEngine';
import type {
  ControlState,
  GameEventToast,
  GamePhase,
  GameStatsSummary,
  HudTelemetry,
} from '../types/game';

interface ActiveEntity {
  id: number;
  kind: 'traffic' | 'obstacle';
  lane: number;
  x: number;
  z: number;
  speedMs: number; // meters per second forward (-Z)
  halfWidth: number;
  halfLength: number;
  group: THREE.Group;
  wheels?: THREE.Object3D[];
  beacon?: THREE.Mesh;
  nearMissed: boolean;
}

interface SceneryProp {
  group: THREE.Group;
  z: number;
}

interface SpeedLine {
  mesh: THREE.Mesh;
  speedMul: number;
}

export interface RacingEngineCallbacks {
  onHudUpdate: (telemetry: HudTelemetry) => void;
  onToast: (toast: GameEventToast) => void;
  onGameOver: (summary: GameStatsSummary) => void;
}

const HIGH_SCORE_STORAGE_KEY = 'apex_velocity_high_score_v1';
const SEGMENT_LENGTH = 50;
const SEGMENT_COUNT = 6;
const TOTAL_TRACK_LENGTH = SEGMENT_LENGTH * SEGMENT_COUNT;
const PLAYER_HALF_WIDTH = 0.84; // slightly forgiving hitbox
const PLAYER_HALF_LENGTH = 1.95;

// Convert internal m/s to displayed KM/H (scaled for thrilling arcade highway feel)
const MS_TO_KMH = 3.6;

export class RacingEngine {
  private container: HTMLElement;
  private sound: SoundEngine;
  private callbacks: RacingEngineCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private roadTexture: THREE.CanvasTexture;

  private playerCar: PlayerCarRig;
  private roadSegments: THREE.Group[] = [];
  private lamps: SceneryProp[] = [];
  private trees: SceneryProp[] = [];
  private buildings: SceneryProp[] = [];
  private speedLines: SpeedLine[] = [];
  private entities: ActiveEntity[] = [];

  private phase: GamePhase = 'menu';
  private controls: ControlState = {
    left: false,
    right: false,
    accelerate: false,
    brake: false,
    nitro: false,
  };

  private animFrameId: number | null = null;
  private lastTime = 0;
  private elapsedMenuTime = 0;
  private hudEmitAccum = 0;
  private spawnCooldown = 0;
  private nextEntityId = 1;
  private nextToastId = 1;

  // Player physics state
  private playerX = 0;
  private lateralVel = 0;
  private speedMs = 26; // m/s (~94 km/h)
  private nitro = 100;
  private isNitroActive = false;
  private score = 0;
  private distanceMeters = 0;
  private highScore = 0;
  private topSpeedKmh = 0;
  private nearMisses = 0;
  private level = 1;
  private cameraShake = 0;

  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    sound: SoundEngine,
    callbacks: RacingEngineCallbacks,
  ) {
    this.container = container;
    this.sound = sound;
    this.callbacks = callbacks;
    this.highScore = this.loadHighScore();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);

    // Scene & Atmosphere
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x161229, 0.0082);

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      60,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      400,
    );
    this.camera.position.set(0, 3.6, 7.8);
    this.camera.lookAt(0, 1.0, -14);

    this.setupLights();
    this.scene.add(createSkyDome());

    this.roadTexture = createRoadTexture();
    this.buildTrackAndEnvironment();
    this.buildSpeedLines();

    // Player Car
    this.playerCar = createPlayerCar();
    this.playerCar.group.position.set(0, 0, 0);
    this.scene.add(this.playerCar.group);

    // Handle responsive resize
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    window.addEventListener('resize', this.handleResize);

    // Emit initial telemetry & start loop
    this.emitHud();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private loadHighScore(): number {
    try {
      const raw = localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
      const parsed = raw ? parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  private saveHighScore(value: number): void {
    try {
      localStorage.setItem(HIGH_SCORE_STORAGE_KEY, String(Math.floor(value)));
    } catch {
      // Ignore storage errors
    }
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight(0xa5b4fc, 0x1e1b2e, 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffedd5, 1.9);
    sun.position.set(22, 34, -30);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 110;
    sun.shadow.camera.left = -22;
    sun.shadow.camera.right = 22;
    sun.shadow.camera.top = 24;
    sun.shadow.camera.bottom = -24;
    this.scene.add(sun);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rimLight.position.set(-18, 12, 20);
    this.scene.add(rimLight);
  }

  private buildTrackAndEnvironment(): void {
    // Repeating road segments from z = +50 to z = -250
    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const seg = createRoadSegment(SEGMENT_LENGTH, this.roadTexture);
      seg.position.z = 50 - i * SEGMENT_LENGTH;
      this.scene.add(seg);
      this.roadSegments.push(seg);
    }

    // Street lamps every 25m on both sides
    for (let z = 35; z > -245; z -= 25) {
      for (const side of [-1, 1] as const) {
        const lamp = createStreetLamp(side);
        lamp.position.set(side * (ROAD_WIDTH * 0.5 + 1.15), 0, z);
        this.scene.add(lamp);
        this.lamps.push({ group: lamp, z });
      }
    }

    // Trees lining both sides of the highway
    for (let z = 40; z > -250; z -= 11) {
      for (const side of [-1, 1]) {
        if (Math.random() < 0.85) {
          const tree = createTree(Math.random() < 0.65);
          const x = side * (ROAD_WIDTH * 0.5 + 3.8 + Math.random() * 8.5);
          const scale = 0.85 + Math.random() * 0.55;
          tree.scale.setScalar(scale);
          tree.position.set(x, 0, z + (Math.random() - 0.5) * 4);
          this.scene.add(tree);
          this.trees.push({ group: tree, z: tree.position.z });
        }
      }
    }

    // Lit city buildings in mid-distance
    const accents = [0x38bdf8, 0xf43f5e, 0xa855f7, 0x22d3ee];
    const buildingTextures = ['#38bdf8', '#f472b6', '#34d399', '#fbbf24'].map(
      (hex) => createBuildingTexture(hex),
    );

    for (let z = 30; z > -250; z -= 22) {
      for (const side of [-1, 1]) {
        const width = 8 + Math.random() * 7;
        const depth = 8 + Math.random() * 7;
        const height = 16 + Math.random() * 32;
        const tex =
          buildingTextures[Math.floor(Math.random() * buildingTextures.length)];
        const accent = accents[Math.floor(Math.random() * accents.length)];

        const bldg = createBuilding(width, height, depth, tex, accent);
        const x = side * (ROAD_WIDTH * 0.5 + 18 + Math.random() * 16);
        bldg.position.set(x, 0, z + (Math.random() - 0.5) * 5);
        this.scene.add(bldg);
        this.buildings.push({ group: bldg, z: bldg.position.z });
      }
    }
  }

  private buildSpeedLines(): void {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.45,
    });
    const geo = new THREE.BoxGeometry(0.035, 0.035, 4.2);

    for (let i = 0; i < 36; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      const side = i % 2 === 0 ? -1 : 1;
      mesh.position.set(
        side * (3.2 + Math.random() * 6.5),
        0.5 + Math.random() * 3.8,
        -120 + Math.random() * 135,
      );
      mesh.visible = false;
      this.scene.add(mesh);
      this.speedLines.push({ mesh, speedMul: 1.4 + Math.random() * 0.7 });
    }
  }

  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public setControls(next: Partial<ControlState>): void {
    Object.assign(this.controls, next);
  }

  public startGame(): void {
    this.clearEntities();
    this.playerX = 0;
    this.lateralVel = 0;
    this.speedMs = 26; // ~94 km/h rolling start
    this.nitro = 100;
    this.isNitroActive = false;
    this.score = 0;
    this.distanceMeters = 0;
    this.topSpeedKmh = Math.round(this.speedMs * MS_TO_KMH);
    this.nearMisses = 0;
    this.level = 1;
    this.cameraShake = 0;
    this.spawnCooldown = 0.7;

    this.playerCar.group.position.set(0, 0, 0);
    this.playerCar.group.rotation.set(0, 0, 0);
    this.phase = 'playing';

    this.sound.playStartRace();
    this.sound.startMusic();
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.sound.updateEngine(0, false, false);
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.lastTime = performance.now();
    this.emitHud();
  }

  public returnToMenu(): void {
    this.clearEntities();
    this.phase = 'menu';
    this.playerX = 0;
    this.lateralVel = 0;
    this.speedMs = 24;
    this.isNitroActive = false;
    this.playerCar.group.position.set(0, 0, 0);
    this.playerCar.group.rotation.set(0, 0, 0);
    this.sound.updateEngine(0, false, false);
    this.emitHud();
  }

  private clearEntities(): void {
    for (const ent of this.entities) {
      this.scene.remove(ent.group);
    }
    this.entities = [];
  }

  private loop = (now: number): void => {
    this.animFrameId = requestAnimationFrame(this.loop);

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05); // clamp delta for tab-switch safety

    if (this.phase === 'menu') {
      this.updateMenuShowcase(dt);
    } else if (this.phase === 'playing') {
      this.updatePlaying(dt);
    } else if (this.phase === 'paused') {
      this.sound.updateEngine(0, false, false);
    } else if (this.phase === 'gameover') {
      this.updateGameOverIdle(dt);
    }

    this.renderer.render(this.scene, this.camera);
  };

  private updateMenuShowcase(dt: number): void {
    this.elapsedMenuTime += dt;
    const cruiseSpeed = 24;
    this.scrollEnvironment(cruiseSpeed, dt);
    this.spinPlayerWheels(cruiseSpeed, dt, 0);

    // Gentle weaving showcase
    this.playerCar.group.position.x = Math.sin(this.elapsedMenuTime * 0.55) * 1.4;
    this.playerCar.group.rotation.y =
      -Math.cos(this.elapsedMenuTime * 0.55) * 0.03;
    this.playerCar.group.rotation.z =
      Math.cos(this.elapsedMenuTime * 0.55) * 0.02;

    // Cinematic camera sweep
    const camX = Math.sin(this.elapsedMenuTime * 0.35) * 4.2;
    const camZ = 7.4 + Math.cos(this.elapsedMenuTime * 0.35) * 1.4;
    this.camera.position.set(camX, 3.3, camZ);
    this.camera.lookAt(this.playerCar.group.position.x * 0.5, 0.9, -8);
    this.camera.fov = 58;
    this.camera.updateProjectionMatrix();

    this.setNitroVisuals(false, dt);
    this.setBrakeVisuals(false);
    this.updateSpeedLines(cruiseSpeed, false, dt);
    this.sound.updateEngine(0, false, false);
  }

  private updateGameOverIdle(dt: number): void {
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.5);
    this.setNitroVisuals(false, dt);
    this.setBrakeVisuals(true);
    this.sound.updateEngine(0, false, false);

    const shakeX = (Math.random() - 0.5) * this.cameraShake * 0.7;
    const shakeY = (Math.random() - 0.5) * this.cameraShake * 0.5;
    this.camera.position.set(
      this.playerX * 0.62 + shakeX,
      3.5 + shakeY,
      7.8,
    );
    this.camera.lookAt(this.playerX * 0.45, 0.85, -14);
  }

  private updatePlaying(dt: number): void {
    // Difficulty scales smoothly with distance
    const nextLevel = 1 + Math.floor(this.distanceMeters / 550);
    if (nextLevel > this.level) {
      this.level = nextLevel;
      this.sound.playLevelUp();
      this.pushToast({
        label: `LEVEL ${this.level}`,
        sublabel: 'Speed & Traffic Increased!',
        tone: 'level',
      });
    }

    const baseMaxSpeedMs = Math.min(82, 54 + (this.level - 1) * 4.2); // 194 -> 295 km/h
    const minSpeedMs = 12; // ~43 km/h

    // Nitro handling
    const wantsNitro = this.controls.nitro && this.nitro > 1;
    if (wantsNitro && (!this.controls.brake || this.controls.accelerate)) {
      this.isNitroActive = true;
      this.nitro = Math.max(0, this.nitro - 27 * dt);
    } else {
      this.isNitroActive = false;
      this.nitro = Math.min(100, this.nitro + 7.5 * dt);
    }

    const effectiveMaxMs = this.isNitroActive
      ? baseMaxSpeedMs * 1.35
      : baseMaxSpeedMs;

    // Longitudinal speed physics
    if (this.controls.brake) {
      this.speedMs = Math.max(minSpeedMs, this.speedMs - 38 * dt);
    } else if (this.controls.accelerate || this.isNitroActive) {
      const accel = this.isNitroActive ? 34 : 19;
      this.speedMs = Math.min(effectiveMaxMs, this.speedMs + accel * dt);
    } else {
      // Gentle highway cruise target so the car keeps rolling smoothly
      const cruiseTarget = 27 + (this.level - 1) * 1.6;
      if (this.speedMs > cruiseTarget) {
        this.speedMs = Math.max(cruiseTarget, this.speedMs - 8.5 * dt);
      } else {
        this.speedMs = Math.min(cruiseTarget, this.speedMs + 6.5 * dt);
      }
    }

    // Clamp excess speed smoothly after nitro ends
    if (!this.isNitroActive && this.speedMs > baseMaxSpeedMs) {
      this.speedMs = Math.max(baseMaxSpeedMs, this.speedMs - 22 * dt);
    }

    // Lateral steering physics
    const steerInput =
      (this.controls.right ? 1 : 0) - (this.controls.left ? 1 : 0);
    const steerSpeed = 14.5 + Math.min(5, this.speedMs * 0.08);
    const targetLatVel = steerInput * steerSpeed;
    const latLerp = 1 - Math.exp(-12 * dt);
    this.lateralVel += (targetLatVel - this.lateralVel) * latLerp;

    this.playerX += this.lateralVel * dt;
    const roadLimit = ROAD_WIDTH * 0.5 - 1.25;
    if (this.playerX < -roadLimit) {
      this.playerX = -roadLimit;
      this.lateralVel = Math.max(0, this.lateralVel);
    } else if (this.playerX > roadLimit) {
      this.playerX = roadLimit;
      this.lateralVel = Math.min(0, this.lateralVel);
    }

    // Update car transforms (yaw & body roll)
    this.playerCar.group.position.x = this.playerX;
    const targetYaw = -this.lateralVel * 0.018;
    const targetRoll = this.lateralVel * 0.015;
    this.playerCar.group.rotation.y +=
      (targetYaw - this.playerCar.group.rotation.y) * (1 - Math.exp(-14 * dt));
    this.playerCar.group.rotation.z +=
      (targetRoll - this.playerCar.group.rotation.z) * (1 - Math.exp(-14 * dt));

    this.spinPlayerWheels(this.speedMs, dt, steerInput);
    this.setNitroVisuals(this.isNitroActive, dt);
    this.setBrakeVisuals(this.controls.brake);

    // Distance & Score
    const deltaDist = this.speedMs * dt;
    this.distanceMeters += deltaDist;
    const speedMultiplier = 1 + this.speedMs / 35 + (this.isNitroActive ? 0.8 : 0);
    this.score += deltaDist * 2.2 * speedMultiplier;

    const currentKmh = Math.round(this.speedMs * MS_TO_KMH);
    if (currentKmh > this.topSpeedKmh) {
      this.topSpeedKmh = currentKmh;
    }

    // World & Traffic updates
    this.scrollEnvironment(this.speedMs, dt);
    this.updateSpawning(dt);
    this.updateEntities(dt);
    this.updateSpeedLines(this.speedMs, this.isNitroActive, dt);

    // Smooth Chase Camera
    this.cameraShake = Math.max(0, this.cameraShake - dt * 3);
    const speedRatio = Math.min(1.3, (this.speedMs - 12) / 65);
    const targetFov = 58 + speedRatio * 12 + (this.isNitroActive ? 6.5 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-7 * dt));
    this.camera.updateProjectionMatrix();

    const targetCamX = this.playerX * 0.62;
    const targetCamY = 3.45 + (this.isNitroActive ? -0.15 : 0);
    const targetCamZ = 7.65 + (this.isNitroActive ? 0.55 : 0);
    const camLerp = 1 - Math.exp(-9 * dt);

    this.camera.position.x += (targetCamX - this.camera.position.x) * camLerp;
    this.camera.position.y += (targetCamY - this.camera.position.y) * camLerp;
    this.camera.position.z += (targetCamZ - this.camera.position.z) * camLerp;

    if (this.isNitroActive) {
      this.camera.position.x += (Math.random() - 0.5) * 0.04;
      this.camera.position.y += (Math.random() - 0.5) * 0.03;
    }

    this.camera.lookAt(this.playerX * 0.42, 0.95, -16);

    // Sound engine update
    this.sound.updateEngine(speedRatio, this.isNitroActive, true);

    // Throttled HUD updates (~30fps for smooth speedometer needle & numbers)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.033) {
      this.hudEmitAccum = 0;
      this.emitHud(baseMaxSpeedMs);
    }
  }

  private spinPlayerWheels(
    speedMs: number,
    dt: number,
    steerInput: number,
  ): void {
    const angularDelta = (speedMs / 0.36) * dt;
    for (const w of this.playerCar.wheels) {
      w.rotation.x -= angularDelta;
    }
    const targetSteerAngle = -steerInput * 0.28;
    for (const pivot of this.playerCar.frontWheelPivots) {
      pivot.rotation.y +=
        (targetSteerAngle - pivot.rotation.y) * (1 - Math.exp(-16 * dt));
    }
  }

  private setNitroVisuals(active: boolean, dt: number): void {
    for (const flame of this.playerCar.nitroFlames) {
      flame.visible = active;
      if (active) {
        const flicker = 0.85 + Math.random() * 0.45;
        flame.scale.set(1, 1, flicker);
        flame.rotation.z += dt * 25;
      }
    }
    this.playerCar.nitroLight.intensity = active
      ? 5.5 + Math.random() * 2.5
      : 0;
  }

  private setBrakeVisuals(braking: boolean): void {
    const intensity = braking ? 5.5 : 1.8;
    for (const mat of this.playerCar.brakeLightMaterials) {
      mat.emissiveIntensity = intensity;
    }
  }

  private scrollEnvironment(speedMs: number, dt: number): void {
    const dz = speedMs * dt;

    for (const seg of this.roadSegments) {
      seg.position.z += dz;
      if (seg.position.z > 50 + SEGMENT_LENGTH * 0.5) {
        seg.position.z -= TOTAL_TRACK_LENGTH;
      }
    }

    const recycleLoop = (items: SceneryProp[], span: number, resetZ: number) => {
      for (const item of items) {
        item.z += dz;
        if (item.z > 35) {
          item.z -= span;
        }
        item.group.position.z = item.z;
      }
      void resetZ;
    };

    recycleLoop(this.lamps, 275, -240);
    recycleLoop(this.trees, 286, -251);
    recycleLoop(this.buildings, 286, -256);
  }

  private updateSpeedLines(speedMs: number, isNitro: boolean, dt: number): void {
    const active = speedMs > 42 || isNitro;
    for (const line of this.speedLines) {
      line.mesh.visible = active;
      if (active) {
        line.mesh.position.z += speedMs * line.speedMul * dt;
        if (line.mesh.position.z > 14) {
          line.mesh.position.z = -110 - Math.random() * 30;
        }
      }
    }
  }

  private updateSpawning(dt: number): void {
    this.spawnCooldown -= dt;
    if (this.spawnCooldown > 0) return;

    // Interval shrinks as level increases, bounded so gameplay stays fair
    const minInterval = Math.max(0.42, 1.05 - (this.level - 1) * 0.08);
    const maxInterval = Math.max(0.85, 1.65 - (this.level - 1) * 0.1);
    this.spawnCooldown =
      minInterval + Math.random() * (maxInterval - minInterval);

    const spawnZ = -185;
    // Check which lanes are already occupied near spawnZ so we never block all 4 lanes
    const blockedNearSpawn = new Set<number>();
    for (const ent of this.entities) {
      if (ent.z < -145) {
        blockedNearSpawn.add(ent.lane);
      }
    }

    const availableLanes = [0, 1, 2, 3].filter((l) => !blockedNearSpawn.has(l));
    // Always keep at least 1 lane completely open across the spawn band
    if (availableLanes.length <= 1) return;

    const maxToSpawn = Math.min(
      availableLanes.length - 1,
      this.level >= 4 ? 2 : Math.random() < 0.35 + this.level * 0.06 ? 2 : 1,
    );

    // Shuffle available lanes
    for (let i = availableLanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [availableLanes[i], availableLanes[j]] = [
        availableLanes[j],
        availableLanes[i],
      ];
    }

    for (let i = 0; i < maxToSpawn; i++) {
      const lane = availableLanes[i];
      const spawnObstacleChance = Math.min(0.28, 0.1 + (this.level - 1) * 0.03);
      if (Math.random() < spawnObstacleChance) {
        this.spawnObstacle(lane, spawnZ - i * 8);
      } else {
        this.spawnTrafficCar(lane, spawnZ - i * 6);
      }
    }
  }

  private spawnTrafficCar(lane: number, z: number): void {
    const variants: TrafficVariant[] = ['sedan', 'suv', 'coupe', 'van'];
    const variant = variants[Math.floor(Math.random() * variants.length)];
    const rig: TrafficCarRig = createTrafficCar(variant);

    const x = LANE_CENTERS[lane];
    rig.group.position.set(x, 0, z);
    this.scene.add(rig.group);

    // Varied lane speeds (right lanes slightly slower, left lanes faster)
    const baseLaneSpeed = 14 + (3 - lane) * 2.2 + Math.random() * 5;
    const speedMs = Math.min(34, baseLaneSpeed + (this.level - 1) * 1.1);

    this.entities.push({
      id: this.nextEntityId++,
      kind: 'traffic',
      lane,
      x,
      z,
      speedMs,
      halfWidth: rig.halfWidth * 0.88,
      halfLength: rig.halfLength * 0.9,
      group: rig.group,
      wheels: rig.wheels,
      nearMissed: false,
    });
  }

  private spawnObstacle(lane: number, z: number): void {
    const kind = Math.random() < 0.55 ? 'barrier' : 'cones';
    const rig: ObstacleRig = createObstacle(kind);
    const x = LANE_CENTERS[lane];
    rig.group.position.set(x, 0, z);
    this.scene.add(rig.group);

    this.entities.push({
      id: this.nextEntityId++,
      kind: 'obstacle',
      lane,
      x,
      z,
      speedMs: 0,
      halfWidth: rig.halfWidth * 0.86,
      halfLength: rig.halfLength,
      group: rig.group,
      beacon: rig.beacon,
      nearMissed: false,
    });
  }

  private updateEntities(dt: number): void {
    const nowSec = performance.now() * 0.001;

    for (let i = this.entities.length - 1; i >= 0; i--) {
      const ent = this.entities[i];
      // Relative movement toward player (+Z)
      const relSpeed = this.speedMs - ent.speedMs;
      ent.z += relSpeed * dt;
      ent.group.position.z = ent.z;

      // Spin traffic wheels
      if (ent.wheels && ent.speedMs > 0) {
        const rot = (ent.speedMs / 0.35) * dt;
        for (const w of ent.wheels) {
          w.rotation.x -= rot;
        }
      }

      // Flash barrier beacon
      if (ent.beacon) {
        const mat = ent.beacon.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = Math.sin(nowSec * 10 + ent.id) > 0 ? 4.2 : 0.4;
      }

      // Collision check (Player is at z = 0)
      const dx = Math.abs(this.playerX - ent.x);
      const dz = Math.abs(ent.z);
      if (
        dx < PLAYER_HALF_WIDTH + ent.halfWidth &&
        dz < PLAYER_HALF_LENGTH + ent.halfLength
      ) {
        this.triggerCollision();
        return;
      }

      // Near-miss check when passing closely at speed
      if (
        !ent.nearMissed &&
        ent.z > PLAYER_HALF_LENGTH + ent.halfLength &&
        ent.z < PLAYER_HALF_LENGTH + ent.halfLength + 4.5 &&
        dx < PLAYER_HALF_WIDTH + ent.halfWidth + 1.45 &&
        this.speedMs > 28
      ) {
        ent.nearMissed = true;
        this.nearMisses += 1;
        const bonus = 150 * this.level;
        this.score += bonus;
        this.nitro = Math.min(100, this.nitro + 18);
        this.sound.playNearMiss();
        this.pushToast({
          label: `NEAR MISS! +${bonus}`,
          sublabel: '+18% NITRO',
          tone: 'nitro',
        });
      }

      // Remove entities well behind camera or far ahead
      if (ent.z > 24 || ent.z < -240) {
        this.scene.remove(ent.group);
        this.entities.splice(i, 1);
      }
    }
  }

  private triggerCollision(): void {
    this.phase = 'gameover';
    this.cameraShake = 1.0;
    this.sound.updateEngine(0, false, false);
    this.sound.playCollision();

    const finalScore = Math.floor(this.score);
    const isNewHighScore = finalScore > this.highScore;
    if (isNewHighScore) {
      this.highScore = finalScore;
      this.saveHighScore(finalScore);
    }

    this.emitHud();
    this.callbacks.onGameOver({
      score: finalScore,
      distanceMeters: Math.floor(this.distanceMeters),
      highScore: this.highScore,
      isNewHighScore,
      topSpeedKmh: this.topSpeedKmh,
      nearMisses: this.nearMisses,
      level: this.level,
    });
  }

  private pushToast(toast: Omit<GameEventToast, 'id'>): void {
    this.callbacks.onToast({
      id: this.nextToastId++,
      ...toast,
    });
  }

  private emitHud(maxSpeedMs = 54 + (this.level - 1) * 4.2): void {
    const speedKmh = Math.round(this.speedMs * MS_TO_KMH);
    const maxSpeedKmh = Math.round(maxSpeedMs * 1.35 * MS_TO_KMH);
    const gear = Math.min(6, Math.max(1, Math.ceil(speedKmh / 44)));

    this.callbacks.onHudUpdate({
      speedKmh,
      maxSpeedKmh,
      nitro: Math.round(this.nitro),
      isNitroActive: this.isNitroActive,
      isBraking: this.controls.brake,
      score: Math.floor(this.score),
      distanceMeters: Math.floor(this.distanceMeters),
      highScore: Math.max(this.highScore, Math.floor(this.score)),
      level: this.level,
      nearMisses: this.nearMisses,
      topSpeedKmh: this.topSpeedKmh,
      gear,
    });
  }

  public dispose(): void {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    this.resizeObserver.disconnect();
    window.removeEventListener('resize', this.handleResize);
    this.clearEntities();
    this.roadTexture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
