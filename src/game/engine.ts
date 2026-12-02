import { SoundEngine } from './audio';
import { createCityMap, type CityMapData } from './map';
import { ParticlePool } from './particles';
import { CityRenderer } from './renderer';
import {
  applySupplyUpgrade,
  calculateKillScore,
  computeAccuracy,
  createInitialPlayerState,
  DASH_COST,
  DASH_DURATION,
  DASH_SPEED,
  generateSupplyOptions,
  generateWaveConfig,
  hasLineOfSight,
  pickZombieType,
  PLAYER_BASE_SPEED,
  reloadWeaponSlot,
  resolveCircleObstacles,
  screenToWorld,
  segmentIntersectsAABB,
  WEAPON_ORDER,
  WEAPONS,
} from './rules';
import type {
  AcidPool,
  Decal,
  Difficulty,
  GameState,
  GrenadeEntity,
  HudSnapshot,
  MapId,
  MinimapBlip,
  Pickup,
  PlayerState,
  PlayPhase,
  Projectile,
  RunSnapshot,
  SupplyOption,
  WaveConfig,
  WeaponId,
  Zombie,
  ZombieType,
} from './types';

const BEST_SCORE_STORAGE_KEY = 'zona_cero_best_score_v1';

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameOver: (run: RunSnapshot) => void;
}

export class ZombieSurvivalEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private map: CityMapData;
  private renderer: CityRenderer;
  private particles: ParticlePool;
  public sound: SoundEngine;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private simTime = 0;
  private viewW = 1280;
  private viewH = 720;
  private resizeObserver: ResizeObserver | null = null;

  private state: GameState = 'title';
  private phase: PlayPhase = 'wave';
  private difficulty: Difficulty = 'normal';
  private mapId: MapId = 'intersection';

  private player: PlayerState;
  private zombies: Zombie[] = [];
  private projectiles: Projectile[] = [];
  private grenades: GrenadeEntity[] = [];
  private acidPools: AcidPool[] = [];
  private pickups: Pickup[] = [];
  private decals: Decal[] = [];
  private supplyOptions: SupplyOption[] = [];

  private nextId = 1;
  private waveConfig: WaveConfig;
  private zombiesToSpawn = 0;
  private spawnTimer = 0;
  private intermissionTimer = 0;
  private announcement: string | null = null;
  private announcementTimer = 0;

  private score = 0;
  private bestScore = 0;
  private combo = 1;
  private comboTimer = 0;
  private kills = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private timeSurvived = 0;

  private hitstopTimer = 0;
  private trauma = 0;
  private damageVignette = 0;
  private pendingGameOverTimer = -1;

  private cameraX = 1100;
  private cameraY = 800;

  private heldKeys = new Set<string>();
  private justPressed = new Set<string>();
  private mouseDown = false;
  private mouseScreenX = 640;
  private mouseScreenY = 360;
  private lastHudPushTime = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;

    this.callbacks = callbacks;
    this.map = createCityMap(this.mapId);
    this.renderer = new CityRenderer(this.map);
    this.particles = new ParticlePool();
    this.sound = new SoundEngine();

    this.bestScore = this.loadBestScore();
    this.player = createInitialPlayerState(this.map.playerSpawn.x, this.map.playerSpawn.y);
    this.cameraX = this.map.playerSpawn.x;
    this.cameraY = this.map.playerSpawn.y;
    this.waveConfig = generateWaveConfig(1, this.difficulty);

    this.seedAmbientTitleZombies();
    this.setupListeners();
    this.syncViewportSize();
    this.syncBodyAttributes();
    this.pushHudSnapshot(true);
  }

  private loadBestScore(): number {
    try {
      const val = Number(localStorage.getItem(BEST_SCORE_STORAGE_KEY) || '0');
      return Number.isFinite(val) ? val : 0;
    } catch {
      return 0;
    }
  }

  private saveBestScore(val: number): void {
    try {
      localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(val));
    } catch {
      // ignore storage failure
    }
  }

  private syncBodyAttributes(): void {
    document.body.dataset.state = this.state;
    document.body.dataset.phase = this.phase;
    document.body.dataset.wave = String(this.waveConfig.wave);
    document.body.dataset.map = this.mapId;
    document.body.dataset.difficulty = this.difficulty;
  }

  private setupListeners(): void {
    this.resizeObserver = new ResizeObserver(() => this.syncViewportSize());
    this.resizeObserver.observe(this.canvas);

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);

    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: true });
  }

  private syncViewportSize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(320, Math.round(rect.width || window.innerWidth));
    this.viewH = Math.max(240, Math.round(rect.height || window.innerHeight));
    const targetW = Math.round(this.viewW * dpr);
    const targetH = Math.round(this.viewH * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.state === 'paused' || this.state === 'gameover') {
      this.renderFrame();
    }
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;

    if (this.state === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startNewGame();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.state === 'playing') {
        e.preventDefault();
        this.pauseGame();
        return;
      } else if (this.state === 'paused') {
        e.preventDefault();
        this.resumeGame();
        return;
      }
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.state === 'playing') {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        e.preventDefault();
      }
      if (!this.heldKeys.has(code)) {
        this.justPressed.add(code);
      }
      this.heldKeys.add(code);

      if (code === 'Digit1') this.selectWeapon('pistol');
      else if (code === 'Digit2') this.selectWeapon('shotgun');
      else if (code === 'Digit3') this.selectWeapon('smg');
      else if (code === 'Digit4') this.selectWeapon('rifle');
      else if (code === 'KeyR') {
        if (this.phase === 'wave') {
          this.startReload();
        }
      } else if (code === 'KeyG') {
        this.throwGrenade();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.heldKeys.clear();
    this.justPressed.clear();
    this.mouseDown = false;
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.heldKeys.clear();
      this.justPressed.clear();
      this.mouseDown = false;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;

    if (this.state !== 'playing') return;
    if (e.button === 2) {
      this.throwGrenade();
      return;
    }
    if (e.button === 0) {
      this.mouseDown = true;
      this.justPressed.add('MouseLeft');
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDown = false;
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.state === 'playing') {
      e.preventDefault();
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.state !== 'playing') return;
    const unlocked = WEAPON_ORDER.filter((id) => this.player.weapons[id].unlocked);
    if (unlocked.length <= 1) return;
    const idx = unlocked.indexOf(this.player.activeWeapon);
    const nextIdx = (idx + (e.deltaY > 0 ? 1 : -1) + unlocked.length) % unlocked.length;
    this.selectWeapon(unlocked[nextIdx]);
  };

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      const rawDt = Math.max(0, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;
      const dt = Math.min(rawDt, 0.05);
      this.tick(dt);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    this.sound.dispose();
  }

  public setDifficulty(diff: Difficulty): void {
    this.difficulty = diff;
    this.syncBodyAttributes();
    this.pushHudSnapshot(true);
  }

  public setMap(mapId: MapId): void {
    if (this.mapId === mapId) return;
    this.mapId = mapId;
    this.map = createCityMap(mapId);
    this.renderer.setMap(this.map);
    this.player = createInitialPlayerState(this.map.playerSpawn.x, this.map.playerSpawn.y);
    this.cameraX = this.map.playerSpawn.x;
    this.cameraY = this.map.playerSpawn.y;
    if (this.state === 'title') {
      this.zombies = [];
      this.particles.clear();
      this.seedAmbientTitleZombies();
    }
    this.syncBodyAttributes();
    this.pushHudSnapshot(true);
  }

  public toggleMute(): void {
    this.sound.muted = !this.sound.muted;
    this.pushHudSnapshot(true);
  }

  public startNewGame(difficultyOverride?: Difficulty, mapOverride?: MapId): void {
    if (difficultyOverride) {
      this.difficulty = difficultyOverride;
    }
    if (mapOverride && mapOverride !== this.mapId) {
      this.mapId = mapOverride;
      this.map = createCityMap(mapOverride);
      this.renderer.setMap(this.map);
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.heldKeys.clear();
    this.justPressed.clear();
    this.mouseDown = false;

    this.player = createInitialPlayerState(this.map.playerSpawn.x, this.map.playerSpawn.y);
    this.zombies = [];
    this.projectiles = [];
    this.grenades = [];
    this.acidPools = [];
    this.pickups = [];
    this.decals = [];
    this.supplyOptions = [];
    this.particles.clear();

    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.kills = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.timeSurvived = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.damageVignette = 0;
    this.pendingGameOverTimer = -1;

    this.cameraX = this.player.x;
    this.cameraY = this.player.y;

    this.state = 'playing';
    this.beginWave(1);
    this.syncBodyAttributes();
    this.pushHudSnapshot(true);
  }

  public pauseGame(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.heldKeys.clear();
    this.justPressed.clear();
    this.mouseDown = false;
    this.syncBodyAttributes();
    this.renderFrame();
    this.pushHudSnapshot(true);
  }

  public resumeGame(): void {
    if (this.state !== 'paused') return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.heldKeys.clear();
    this.justPressed.clear();
    this.mouseDown = false;
    this.state = 'playing';
    this.syncBodyAttributes();
    this.pushHudSnapshot(true);
  }

  public returnToTitle(): void {
    this.state = 'title';
    this.phase = 'wave';
    this.heldKeys.clear();
    this.justPressed.clear();
    this.mouseDown = false;
    this.zombies = [];
    this.projectiles = [];
    this.grenades = [];
    this.acidPools = [];
    this.pickups = [];
    this.supplyOptions = [];
    this.seedAmbientTitleZombies();
    this.syncBodyAttributes();
    this.pushHudSnapshot(true);
  }

  public selectWeapon(id: WeaponId): void {
    if (!this.player.weapons[id].unlocked) return;
    if (this.player.activeWeapon === id) return;
    this.player.activeWeapon = id;
    this.player.isReloading = false;
    this.player.reloadTimer = 0;
    this.pushHudSnapshot(true);
  }

  public buySupplyOption(index: number): void {
    if (this.state !== 'playing' || this.phase !== 'intermission') return;
    const opt = this.supplyOptions[index];
    if (!opt) return;
    if (applySupplyUpgrade(this.player, opt)) {
      this.sound.playPickup();
      this.pushHudSnapshot(true);
    }
  }

  public proceedToNextWave(): void {
    if (this.state !== 'playing' || this.phase !== 'intermission') return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.beginWave(this.waveConfig.wave + 1);
  }

  private beginWave(waveNum: number): void {
    this.waveConfig = generateWaveConfig(waveNum, this.difficulty);
    this.zombiesToSpawn = this.waveConfig.totalZombies;
    this.spawnTimer = 0.65;
    this.phase = 'wave';
    this.supplyOptions = [];
    this.announcement = `OLEADA ${waveNum}`;
    this.announcementTimer = 2.4;
    this.sound.playWaveStart();
    this.syncBodyAttributes();
    this.pushHudSnapshot(true);
  }

  private seedAmbientTitleZombies(): void {
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.35;
      const dist = 230 + (i % 2) * 140;
      const rawX = this.map.playerSpawn.x + Math.cos(angle) * dist;
      const rawY = this.map.playerSpawn.y + Math.sin(angle) * dist;
      const safe = resolveCircleObstacles(
        rawX,
        rawY,
        16,
        this.map.obstacles,
        this.map.width,
        this.map.height
      );
      const types: ZombieType[] = ['walker', 'runner', 'stalker', 'walker', 'exploder', 'walker', 'howler', 'walker'];
      const z = this.createZombie(types[i % types.length], safe.x, safe.y, 1, 1, 1);
      this.zombies.push(z);
    }
  }

  private createZombie(
    type: ZombieType,
    x: number,
    y: number,
    hpMult: number,
    speedMult: number,
    dmgMult: number
  ): Zombie {
    const base = {
      walker: { hp: 58, speed: 92, radius: 15, damage: 14 },
      runner: { hp: 36, speed: 158, radius: 13, damage: 11 },
      stalker: { hp: 46, speed: 148, radius: 14, damage: 15 },
      spitter: { hp: 52, speed: 84, radius: 16, damage: 16 },
      exploder: { hp: 68, speed: 105, radius: 18, damage: 34 },
      brute: { hp: 230, speed: 68, radius: 24, damage: 28 },
      howler: { hp: 85, speed: 78, radius: 17, damage: 12 },
    }[type];

    const maxHp = Math.round(base.hp * hpMult);
    const initialState =
      type === 'runner' || type === 'stalker'
        ? 'flank'
        : type === 'spitter' || type === 'howler'
        ? 'kite'
        : 'seek';

    return {
      id: this.nextId++,
      type,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: base.radius,
      angle: Math.random() * Math.PI * 2,
      hp: maxHp,
      maxHp,
      speed: base.speed * speedMult,
      damage: Math.round(base.damage * dmgMult),
      state: initialState,
      stateTimer: 0,
      attackCooldown: 0.4 + Math.random() * 0.6,
      hitFlashTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      flankSign: Math.random() < 0.5 ? -1 : 1,
      chargeDirX: 1,
      chargeDirY: 0,
      koTimer: 0,
      koDuration: 0.34,
      hasToken: false,
      scored: false,
      enragedTimer: 0,
    };
  }

  private tick(dt: number): void {
    this.simTime += dt;

    if (this.state === 'title') {
      // Live world camera flyover pan around active map center
      this.cameraX = this.map.playerSpawn.x + Math.cos(this.simTime * 0.22) * 190;
      this.cameraY = this.map.playerSpawn.y + Math.sin(this.simTime * 0.17) * 120;
      this.updateAmbientTitleZombies(dt);
      this.updateBarrelEmbers();
      this.particles.update(dt, this.viewW, this.viewH);
      this.renderFrame();
      return;
    }

    if (this.state === 'paused' || this.state === 'gameover') {
      return;
    }

    // Playing state: visual decay runs in real dt even during hitstop
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.damageVignette = Math.max(0, this.damageVignette - dt * 1.5);
    this.player.hitFlashTimer = Math.max(0, this.player.hitFlashTimer - dt);
    this.player.muzzleFlashTimer = Math.max(0, this.player.muzzleFlashTimer - dt);
    this.player.recoilOffset = Math.max(0, this.player.recoilOffset - dt * 28);
    this.player.ghostHp += (this.player.hp - this.player.ghostHp) * Math.min(1, dt * 4.5);

    if (this.announcementTimer > 0) {
      this.announcementTimer -= dt;
      if (this.announcementTimer <= 0) {
        this.announcement = null;
      }
    }

    // Pending Game Over dramatic beat
    if (this.pendingGameOverTimer > 0) {
      this.pendingGameOverTimer -= dt;
      this.particles.update(dt, this.viewW, this.viewH);
      this.renderFrame();
      if (this.pendingGameOverTimer <= 0) {
        this.finalizeGameOver();
      }
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.particles.update(dt, this.viewW, this.viewH);
      this.renderFrame();
      return;
    }

    this.timeSurvived += dt;
    this.updateBarrelEmbers();
    this.updatePlayer(dt);
    this.updateCamera(dt);
    this.updateProjectiles(dt);
    this.updateGrenades(dt);
    this.updateAcidPools(dt);
    this.updatePickups(dt);

    if (this.phase === 'wave') {
      this.updateSpawner(dt);
      this.updateZombies(dt);
      this.checkWaveClear();
    } else {
      // Intermission timer counts down softly unless user already finished
      this.intermissionTimer = Math.max(0, this.intermissionTimer - dt);
    }

    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    this.particles.update(dt, this.viewW, this.viewH);
    this.justPressed.clear();
    this.renderFrame();

    if (this.simTime - this.lastHudPushTime >= 0.2) {
      this.pushHudSnapshot(false);
    }
  }

  private updateAmbientTitleZombies(dt: number): void {
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      z.angle += Math.sin(this.simTime * 0.7 + i) * dt * 0.55;
      const spd = 28;
      const nx = z.x + Math.cos(z.angle) * spd * dt;
      const ny = z.y + Math.sin(z.angle) * spd * dt;
      const col = resolveCircleObstacles(
        nx,
        ny,
        z.radius,
        this.map.obstacles,
        this.map.width,
        this.map.height
      );
      if (col.hitWall) {
        z.angle += Math.PI * 0.75;
      } else {
        z.x = col.x;
        z.y = col.y;
      }
      z.walkPhase += spd * dt * 0.14;
    }
  }

  private updateBarrelEmbers(): void {
    if (Math.random() < 0.35) {
      const b = this.map.barrels[Math.floor(Math.random() * this.map.barrels.length)];
      this.particles.spawn(
        b.x + (Math.random() - 0.5) * 10,
        b.y + (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 26,
        -22 - Math.random() * 40,
        1.5 + Math.random() * 1.8,
        0.55 + Math.random() * 0.45,
        Math.random() > 0.4 ? '#fb923c' : '#fde047',
        0.97,
        true
      );
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const rect = this.canvas.getBoundingClientRect();
    const aimWorld = screenToWorld(
      rect.left + this.mouseScreenX,
      rect.top + this.mouseScreenY,
      rect,
      this.cameraX,
      this.cameraY
    );
    p.aimAngle = Math.atan2(aimWorld.y - p.y, aimWorld.x - p.x);

    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.grenadeCooldown = Math.max(0, p.grenadeCooldown - dt);
    p.stamina = Math.min(p.maxStamina, p.stamina + dt * 0.52 * p.staminaRegenMult);

    // Reload tick
    if (p.isReloading) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.isReloading = false;
        reloadWeaponSlot(p, p.activeWeapon);
        this.pushHudSnapshot(true);
      }
    }

    // Movement input
    let ix = 0;
    let iy = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) iy -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) iy += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) ix -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) ix += 1;

    const ilen = Math.hypot(ix, iy);
    if (ilen > 0) {
      ix /= ilen;
      iy /= ilen;
    }

    // Dash edge trigger (Space / ShiftLeft)
    if (
      (this.justPressed.has('Space') || this.justPressed.has('ShiftLeft')) &&
      p.dashTimer <= 0 &&
      p.dashCooldown <= 0 &&
      p.stamina >= DASH_COST
    ) {
      p.stamina -= DASH_COST;
      p.dashTimer = DASH_DURATION;
      p.dashCooldown = 0.25;
      p.invulnTimer = Math.max(p.invulnTimer, DASH_DURATION + 0.06);
      if (ilen > 0) {
        p.dashDirX = ix;
        p.dashDirY = iy;
      } else {
        p.dashDirX = Math.cos(p.aimAngle);
        p.dashDirY = Math.sin(p.aimAngle);
      }
      this.sound.playDash();
      this.particles.burstSparks(p.x, p.y, -p.dashDirX, -p.dashDirY, 7, '#94a3b8');
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDirX * DASH_SPEED;
      p.vy = p.dashDirY * DASH_SPEED;
    } else {
      const spd = PLAYER_BASE_SPEED * p.moveSpeedMult;
      p.vx = ix * spd;
      p.vy = iy * spd;
    }

    const nextX = p.x + p.vx * dt;
    const nextY = p.y + p.vy * dt;
    const resolved = resolveCircleObstacles(
      nextX,
      nextY,
      p.radius,
      this.map.obstacles,
      this.map.width,
      this.map.height
    );
    const movedDist = Math.hypot(resolved.x - p.x, resolved.y - p.y);
    p.walkDistance += movedDist;
    p.x = resolved.x;
    p.y = resolved.y;

    // Shooting
    if (this.phase === 'wave' && (this.mouseDown || this.justPressed.has('MouseLeft'))) {
      this.tryFireWeapon();
    }
  }

  private startReload(): void {
    const p = this.player;
    if (p.isReloading) return;
    const def = WEAPONS[p.activeWeapon];
    const slot = p.weapons[p.activeWeapon];
    if (slot.mag >= def.magSize) return;
    if (!def.unlimitedReserve && slot.reserve <= 0) return;
    p.isReloading = true;
    p.reloadTimer = def.reloadDuration / p.reloadSpeedMult;
    this.sound.playReload();
    this.pushHudSnapshot(true);
  }

  private tryFireWeapon(): void {
    const p = this.player;
    if (p.isReloading || p.fireCooldown > 0) return;
    const def = WEAPONS[p.activeWeapon];
    const slot = p.weapons[p.activeWeapon];

    if (slot.mag <= 0) {
      if (def.unlimitedReserve || slot.reserve > 0) {
        this.startReload();
      } else if (this.justPressed.has('MouseLeft')) {
        this.sound.playEmptyClick();
        this.particles.spawnText(p.x, p.y - 26, 'Sin munición', '#f87171');
        // Auto-fallback to pistol if out of reserve ammo
        if (p.activeWeapon !== 'pistol') {
          this.selectWeapon('pistol');
        }
      }
      return;
    }

    slot.mag -= 1;
    p.fireCooldown = def.fireInterval / p.fireRateMult;
    p.muzzleFlashTimer = 0.055;
    p.recoilOffset = p.activeWeapon === 'shotgun' ? 6.5 : 3.5;

    const muzzleX = p.x + Math.cos(p.aimAngle) * 24;
    const muzzleY = p.y + Math.sin(p.aimAngle) * 24;

    for (let i = 0; i < def.pellets; i++) {
      const a = p.aimAngle + (Math.random() - 0.5) * def.spreadRad;
      const vx = Math.cos(a) * def.projectileSpeed;
      const vy = Math.sin(a) * def.projectileSpeed;
      const maxLife = def.range / def.projectileSpeed;
      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        x: muzzleX,
        y: muzzleY,
        prevX: muzzleX,
        prevY: muzzleY,
        vx,
        vy,
        damage: Math.round(def.damage * p.damageMult),
        knockback: def.knockback,
        radius: 3,
        life: maxLife,
        maxLife,
        color: def.tracerColor,
      });
      this.shotsFired += 1;
    }

    this.sound.playShoot(p.activeWeapon);
    this.trauma = Math.min(1, this.trauma + (p.activeWeapon === 'shotgun' ? 0.24 : 0.08));

    // Eject brass shell casing particle
    const ejectA = p.aimAngle + Math.PI * 0.55 + (Math.random() - 0.5) * 0.4;
    this.particles.spawn(
      p.x + Math.cos(p.aimAngle) * 8,
      p.y + Math.sin(p.aimAngle) * 8,
      Math.cos(ejectA) * (65 + Math.random() * 45),
      Math.sin(ejectA) * (65 + Math.random() * 45),
      2,
      0.38,
      '#eab308',
      0.86,
      false
    );

    if (slot.mag === 0 && (def.unlimitedReserve || slot.reserve > 0)) {
      this.startReload();
    }
  }

  private throwGrenade(): void {
    const p = this.player;
    if (this.phase !== 'wave') return;
    if (p.grenades <= 0 || p.grenadeCooldown > 0) return;

    const rect = this.canvas.getBoundingClientRect();
    const target = screenToWorld(
      rect.left + this.mouseScreenX,
      rect.top + this.mouseScreenY,
      rect,
      this.cameraX,
      this.cameraY
    );
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const dist = Math.min(340, Math.max(80, Math.hypot(dx, dy)));
    const angle = Math.atan2(dy, dx);
    const fuse = 0.72;

    p.grenades -= 1;
    p.grenadeCooldown = 0.5;
    this.grenades.push({
      x: p.x,
      y: p.y,
      vx: Math.cos(angle) * (dist / fuse),
      vy: Math.sin(angle) * (dist / fuse),
      z: 10,
      vz: 150,
      fuse,
    });
    this.sound.playDash();
    this.pushHudSnapshot(true);
  }

  private updateCamera(dt: number): void {
    const p = this.player;
    const lookAheadX = Math.cos(p.aimAngle) * 65;
    const lookAheadY = Math.sin(p.aimAngle) * 65;
    const targetX = p.x + lookAheadX;
    const targetY = p.y + lookAheadY;
    const lerp = 1 - Math.exp(-8.5 * dt);
    this.cameraX += (targetX - this.cameraX) * lerp;
    this.cameraY += (targetY - this.cameraY) * lerp;

    const halfW = this.viewW * 0.5;
    const halfH = this.viewH * 0.5;
    if (this.map.width > this.viewW) {
      this.cameraX = Math.max(halfW, Math.min(this.map.width - halfW, this.cameraX));
    } else {
      this.cameraX = this.map.width * 0.5;
    }
    if (this.map.height > this.viewH) {
      this.cameraY = Math.max(halfH, Math.min(this.map.height - halfH, this.cameraY));
    } else {
      this.cameraY = this.map.height * 0.5;
    }
  }

  private updateSpawner(dt: number): void {
    if (this.zombiesToSpawn <= 0) return;
    const activeAlive = this.zombies.filter((z) => z.state !== 'ko').length;
    if (activeAlive >= this.waveConfig.maxConcurrent) return;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = this.waveConfig.spawnInterval * (0.85 + Math.random() * 0.3);
      this.spawnNextZombie();
    }
  }

  private spawnNextZombie(): void {
    if (this.zombiesToSpawn <= 0) return;
    // Choose spawn zone at least 360px away from player
    const candidates = this.map.spawnZones.filter(
      (s) => Math.hypot(s.x - this.player.x, s.y - this.player.y) > 360
    );
    const pool = candidates.length > 0 ? candidates : this.map.spawnZones;
    const spot = pool[Math.floor(Math.random() * pool.length)];

    const type = pickZombieType(this.waveConfig.weights, Math.random());
    const z = this.createZombie(
      type,
      spot.x + (Math.random() - 0.5) * 28,
      spot.y + (Math.random() - 0.5) * 28,
      this.waveConfig.hpMult,
      this.waveConfig.speedMult,
      this.waveConfig.damageMult
    );
    this.zombies.push(z);
    this.zombiesToSpawn -= 1;
  }

  private countActiveAttackTokens(): number {
    let count = 0;
    for (let i = 0; i < this.zombies.length; i++) {
      if (this.zombies[i].hasToken) count++;
    }
    return count;
  }

  private updateZombies(dt: number): void {
    const p = this.player;
    const maxTokens = this.waveConfig.maxAttackTokens;

    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      z.hitFlashTimer = Math.max(0, z.hitFlashTimer - dt);
      z.attackCooldown = Math.max(0, z.attackCooldown - dt);
      z.enragedTimer = Math.max(0, z.enragedTimer - dt);

      if (z.state === 'ko') {
        z.koTimer -= dt;
        z.x += z.vx * dt;
        z.y += z.vy * dt;
        z.vx *= 0.86;
        z.vy *= 0.86;
        if (z.koTimer <= 0) {
          this.zombies.splice(i, 1);
        }
        continue;
      }

      const dx = p.x - z.x;
      const dy = p.y - z.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const dirX = dx / dist;
      const dirY = dy / dist;
      const effectiveSpeed = z.speed * (z.enragedTimer > 0 ? 1.35 : 1);

      if (z.state === 'telegraph') {
        z.stateTimer -= dt;
        z.vx *= 0.82;
        z.vy *= 0.82;
        if (z.stateTimer <= 0) {
          if (z.type === 'exploder') {
            this.triggerExploderBlast(z, false);
            continue;
          }
          z.state = 'attack';
          if (z.type === 'brute') {
            z.stateTimer = 0.65;
            z.vx = z.chargeDirX * 360;
            z.vy = z.chargeDirY * 360;
          } else if (z.type === 'spitter') {
            z.stateTimer = 0.15;
            this.fireAcidSpit(z, dirX, dirY);
          } else if (z.type === 'howler') {
            z.stateTimer = 0.25;
            this.triggerHowlerRally(z);
          } else {
            z.stateTimer = 0.22;
            z.vx = dirX * (effectiveSpeed * 2.2);
            z.vy = dirY * (effectiveSpeed * 2.2);
          }
        }
      } else if (z.state === 'attack') {
        z.stateTimer -= dt;
        if (z.type !== 'spitter' && z.type !== 'howler' && dist <= z.radius + p.radius + 8) {
          this.damagePlayer(z.damage, dirX, dirY);
          z.state = 'recover';
          z.stateTimer = 0.45;
          z.attackCooldown = 0.9;
          z.hasToken = false;
        } else if (z.stateTimer <= 0) {
          z.state = 'recover';
          z.stateTimer = z.type === 'brute' ? 0.8 : z.type === 'howler' ? 0.5 : 0.35;
          z.attackCooldown =
            z.type === 'spitter'
              ? 2.4
              : z.type === 'brute'
              ? 2.6
              : z.type === 'howler'
              ? 5.2
              : 0.95;
          z.hasToken = false;
        }
      } else if (z.state === 'recover') {
        z.stateTimer -= dt;
        z.vx *= 0.85;
        z.vy *= 0.85;
        if (z.stateTimer <= 0) {
          z.state =
            z.type === 'runner' || z.type === 'stalker'
              ? 'flank'
              : z.type === 'spitter' || z.type === 'howler'
              ? 'kite'
              : 'seek';
        }
      } else {
        z.angle = Math.atan2(dy, dx);
        if (z.type === 'spitter') {
          if (dist < 190) {
            z.vx = -dirX * effectiveSpeed * 0.95;
            z.vy = -dirY * effectiveSpeed * 0.95;
          } else if (dist > 340) {
            z.vx = dirX * effectiveSpeed;
            z.vy = dirY * effectiveSpeed;
          } else {
            z.vx = -dirY * z.flankSign * effectiveSpeed * 0.75;
            z.vy = dirX * z.flankSign * effectiveSpeed * 0.75;
          }

          if (
            dist <= 420 &&
            z.attackCooldown <= 0 &&
            this.countActiveAttackTokens() < maxTokens &&
            hasLineOfSight(z.x, z.y, p.x, p.y, this.map.obstacles)
          ) {
            z.hasToken = true;
            z.state = 'telegraph';
            z.stateTimer = 0.55;
            this.sound.playTelegraph(false);
          }
        } else if (z.type === 'howler') {
          if (dist < 240) {
            z.vx = -dirX * effectiveSpeed * 0.9;
            z.vy = -dirY * effectiveSpeed * 0.9;
          } else if (dist > 400) {
            z.vx = dirX * effectiveSpeed;
            z.vy = dirY * effectiveSpeed;
          } else {
            z.vx = -dirY * z.flankSign * effectiveSpeed * 0.65;
            z.vy = dirX * z.flankSign * effectiveSpeed * 0.65;
          }

          if (
            dist <= 460 &&
            z.attackCooldown <= 0 &&
            this.countActiveAttackTokens() < maxTokens
          ) {
            z.hasToken = true;
            z.state = 'telegraph';
            z.stateTimer = 0.72;
            this.sound.playTelegraph(true);
          }
        } else if (z.type === 'runner' || z.type === 'stalker') {
          const perpX = -dirY * z.flankSign;
          const perpY = dirX * z.flankSign;
          const isStalker = z.type === 'stalker';
          const flankBlend = isStalker
            ? dist > 135
              ? 0.85
              : 0.14
            : dist > 160
            ? 0.52
            : 0.1;
          const moveX = dirX + perpX * flankBlend;
          const moveY = dirY + perpY * flankBlend;
          const mLen = Math.max(0.01, Math.hypot(moveX, moveY));
          z.vx = (moveX / mLen) * effectiveSpeed;
          z.vy = (moveY / mLen) * effectiveSpeed;

          if (dist <= 78 && z.attackCooldown <= 0 && this.countActiveAttackTokens() < maxTokens) {
            z.hasToken = true;
            z.state = 'telegraph';
            z.stateTimer = isStalker ? 0.22 : 0.25;
          }
        } else if (z.type === 'exploder') {
          z.vx = dirX * effectiveSpeed;
          z.vy = dirY * effectiveSpeed;
          if (dist <= 82) {
            z.state = 'telegraph';
            z.stateTimer = 0.55;
            this.sound.playTelegraph(false);
          }
        } else if (z.type === 'brute') {
          z.vx = dirX * effectiveSpeed;
          z.vy = dirY * effectiveSpeed;
          if (
            dist >= 110 &&
            dist <= 320 &&
            z.attackCooldown <= 0 &&
            this.countActiveAttackTokens() < maxTokens &&
            hasLineOfSight(z.x, z.y, p.x, p.y, this.map.obstacles)
          ) {
            z.hasToken = true;
            z.state = 'telegraph';
            z.stateTimer = 0.65;
            z.chargeDirX = dirX;
            z.chargeDirY = dirY;
            z.angle = Math.atan2(dirY, dirX);
            this.sound.playTelegraph(true);
          } else if (dist < 46 && z.attackCooldown <= 0) {
            this.damagePlayer(z.damage, dirX, dirY);
            z.attackCooldown = 1.1;
          }
        } else {
          // Walker: slight shambling weave
          const weave = Math.sin(this.simTime * 2.5 + z.id) * 0.22;
          z.vx = (dirX - dirY * weave) * effectiveSpeed;
          z.vy = (dirY + dirX * weave) * effectiveSpeed;

          if (dist <= 60 && z.attackCooldown <= 0 && this.countActiveAttackTokens() < maxTokens) {
            z.hasToken = true;
            z.state = 'telegraph';
            z.stateTimer = 0.28;
          }
        }
      }

      // Soft zombie-vs-zombie separation so hordes fan out cleanly
      for (let j = i - 1; j >= 0; j--) {
        const other = this.zombies[j];
        if (other.state === 'ko') continue;
        const sdx = z.x - other.x;
        const sdy = z.y - other.y;
        const minD = z.radius + other.radius;
        const dSq = sdx * sdx + sdy * sdy;
        if (dSq > 0.01 && dSq < minD * minD) {
          const d = Math.sqrt(dSq);
          const push = (minD - d) * 0.5;
          const nx = sdx / d;
          const ny = sdy / d;
          z.x += nx * push;
          z.y += ny * push;
          other.x -= nx * push;
          other.y -= ny * push;
        }
      }

      const prevX = z.x;
      const prevY = z.y;
      const col = resolveCircleObstacles(
        z.x + z.vx * dt,
        z.y + z.vy * dt,
        z.radius,
        this.map.obstacles,
        this.map.width,
        this.map.height
      );
      z.x = col.x;
      z.y = col.y;
      z.walkPhase += Math.hypot(z.x - prevX, z.y - prevY) * 0.22;

      if (col.hitWall && z.state === 'attack' && z.type === 'brute') {
        // Brute slams into wall and gets briefly stunned
        this.trauma = Math.min(1, this.trauma + 0.3);
        this.particles.burstSparks(z.x, z.y, -z.chargeDirX, -z.chargeDirY, 10, '#cbd5e1');
        z.state = 'recover';
        z.stateTimer = 0.95;
        z.hasToken = false;
      }
    }
  }

  private triggerHowlerRally(howler: Zombie): void {
    this.particles.spawnText(howler.x, howler.y - 26, '¡AULLIDO!', '#e879f9');
    this.particles.burstSparks(howler.x, howler.y, 0, -1, 12, '#c084fc');
    for (let i = 0; i < this.zombies.length; i++) {
      const other = this.zombies[i];
      if (other.state === 'ko' || other.id === howler.id) continue;
      if (Math.hypot(other.x - howler.x, other.y - howler.y) <= 320) {
        other.enragedTimer = 3.5;
      }
    }
  }

  private triggerExploderBlast(z: Zombie, killedByPlayer: boolean): void {
    z.scored = true;
    z.state = 'ko';
    z.koTimer = z.koDuration;
    z.hasToken = false;

    this.sound.playExplosion();
    this.particles.burstExplosion(z.x, z.y);
    this.trauma = Math.min(1, this.trauma + 0.45);
    this.addDecal({ x: z.x, y: z.y, radius: 36, angle: 0, kind: 'scorch', alpha: 0.6 });

    const p = this.player;
    const pDx = p.x - z.x;
    const pDy = p.y - z.y;
    const pDist = Math.hypot(pDx, pDy);
    const playerBlastRadius = killedByPlayer ? 82 : 118;
    if (pDist <= playerBlastRadius) {
      const falloff = 1 - (pDist / playerBlastRadius) * 0.45;
      const nx = pDist > 0.1 ? pDx / pDist : 1;
      const ny = pDist > 0.1 ? pDy / pDist : 0;
      this.damagePlayer(Math.round(z.damage * falloff), nx, ny);
    }

    // Chain-damage nearby zombies
    const zombieBlastRadius = 115;
    for (let i = 0; i < this.zombies.length; i++) {
      const other = this.zombies[i];
      if (other.id === z.id || other.state === 'ko') continue;
      const oDx = other.x - z.x;
      const oDy = other.y - z.y;
      const oDist = Math.hypot(oDx, oDy);
      if (oDist <= zombieBlastRadius) {
        const nx = oDist > 0.1 ? oDx / oDist : 1;
        const ny = oDist > 0.1 ? oDy / oDist : 0;
        const dmg = Math.round(75 * (1 - (oDist / zombieBlastRadius) * 0.5));
        this.damageZombie(other, dmg, nx, ny, 240);
      }
    }
  }

  private fireAcidSpit(z: Zombie, dirX: number, dirY: number): void {
    const spd = 370;
    this.projectiles.push({
      id: this.nextId++,
      fromPlayer: false,
      x: z.x + dirX * 18,
      y: z.y + dirY * 18,
      prevX: z.x,
      prevY: z.y,
      vx: dirX * spd,
      vy: dirY * spd,
      damage: z.damage,
      knockback: 70,
      radius: 6,
      life: 1.25,
      maxLife: 1.25,
      color: '#a3e635',
      isAcid: true,
    });
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.life <= 0) {
        if (pr.isAcid) this.spawnAcidPool(pr.x, pr.y);
        this.projectiles.splice(i, 1);
        continue;
      }

      pr.prevX = pr.x;
      pr.prevY = pr.y;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      // Check building/vehicle collision
      let hitWall = false;
      for (let oIdx = 0; oIdx < this.map.obstacles.length; oIdx++) {
        const obs = this.map.obstacles[oIdx];
        if (!obs.blocksBullets) continue;
        if (segmentIntersectsAABB(pr.prevX, pr.prevY, pr.x, pr.y, obs.x, obs.y, obs.w, obs.h)) {
          hitWall = true;
          break;
        }
      }

      if (hitWall) {
        this.particles.burstSparks(pr.x, pr.y, -pr.vx, -pr.vy, 4, pr.isAcid ? '#84cc16' : '#fcd34d');
        if (pr.isAcid) this.spawnAcidPool(pr.prevX, pr.prevY);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.fromPlayer) {
        let hitZombie = false;
        for (let zIdx = 0; zIdx < this.zombies.length; zIdx++) {
          const z = this.zombies[zIdx];
          if (z.state === 'ko') continue;
          const dist = Math.hypot(pr.x - z.x, pr.y - z.y);
          if (dist <= z.radius + pr.radius + 4) {
            this.shotsHit += 1;
            const len = Math.max(1, Math.hypot(pr.vx, pr.vy));
            this.damageZombie(z, pr.damage, pr.vx / len, pr.vy / len, pr.knockback);
            hitZombie = true;
            break;
          }
        }
        if (hitZombie) {
          this.projectiles.splice(i, 1);
        }
      } else {
        // Enemy acid projectile vs player
        const p = this.player;
        if (Math.hypot(pr.x - p.x, pr.y - p.y) <= p.radius + pr.radius) {
          const len = Math.max(1, Math.hypot(pr.vx, pr.vy));
          this.damagePlayer(pr.damage, pr.vx / len, pr.vy / len);
          this.spawnAcidPool(pr.x, pr.y);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private spawnAcidPool(x: number, y: number): void {
    this.acidPools.push({ x, y, radius: 42, life: 4.5, maxLife: 4.5 });
    if (this.acidPools.length > 14) {
      this.acidPools.shift();
    }
  }

  private updateGrenades(dt: number): void {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.vz -= 420 * dt;
      g.z = Math.max(0, g.z + g.vz * dt);
      if (g.z === 0) {
        g.vx *= 0.6;
        g.vy *= 0.6;
      }

      if (g.fuse <= 0) {
        this.detonateGrenade(g.x, g.y);
        this.grenades.splice(i, 1);
      }
    }
  }

  private detonateGrenade(gx: number, gy: number): void {
    this.sound.playExplosion();
    this.particles.burstExplosion(gx, gy);
    this.trauma = Math.min(1, this.trauma + 0.65);
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
    this.addDecal({ x: gx, y: gy, radius: 46, angle: 0, kind: 'scorch', alpha: 0.65 });

    const blastRadius = 175;
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.state === 'ko') continue;
      const dx = z.x - gx;
      const dy = z.y - gy;
      const d = Math.hypot(dx, dy);
      if (d <= blastRadius) {
        const falloff = 1 - (d / blastRadius) * 0.55;
        const dmg = Math.round(180 * this.player.damageMult * falloff);
        const nx = d > 0.1 ? dx / d : 1;
        const ny = d > 0.1 ? dy / d : 0;
        this.damageZombie(z, dmg, nx, ny, 380 * falloff);
      }
    }
  }

  private updateAcidPools(dt: number): void {
    const p = this.player;
    for (let i = this.acidPools.length - 1; i >= 0; i--) {
      const pool = this.acidPools[i];
      pool.life -= dt;
      if (pool.life <= 0) {
        this.acidPools.splice(i, 1);
        continue;
      }
      if (p.invulnTimer <= 0 && Math.hypot(p.x - pool.x, p.y - pool.y) <= pool.radius) {
        this.damagePlayer(8, 0, 0, 0.45);
      }
    }
  }

  private damageZombie(z: Zombie, dmg: number, dirX: number, dirY: number, knockback: number): void {
    z.hp -= dmg;
    z.hitFlashTimer = 0.055;
    z.x += dirX * knockback * 0.045;
    z.y += dirY * knockback * 0.045;
    this.particles.burstBlood(z.x, z.y, dirX, dirY, z.hp <= 0 ? 15 : 5);

    if (z.hp <= 0 && !z.scored) {
      if (z.type === 'exploder') {
        this.triggerExploderBlast(z, true);
      } else {
        z.scored = true;
        z.state = 'ko';
        z.koTimer = z.koDuration;
        z.hasToken = false;
        z.vx = dirX * Math.max(140, knockback * 0.85);
        z.vy = dirY * Math.max(140, knockback * 0.85);

        this.sound.playHit(true);
        this.hitstopTimer = Math.max(this.hitstopTimer, z.type === 'brute' ? 0.06 : 0.032);
        this.trauma = Math.min(1, this.trauma + (z.type === 'brute' ? 0.32 : 0.09));

        this.addDecal({
          x: z.x,
          y: z.y,
          radius: 12 + Math.random() * 10,
          angle: Math.random() * Math.PI * 2,
          kind: 'blood',
          alpha: 0.72,
        });
      }

      this.kills += 1;
      const gained = calculateKillScore(z.type, this.combo);
      this.score += gained;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        this.saveBestScore(this.bestScore);
      }
      this.combo = Math.min(8, this.combo + 1);
      this.comboTimer = 3.2;

      const scrapMap: Record<ZombieType, number> = {
        walker: 4,
        runner: 5,
        stalker: 6,
        spitter: 7,
        exploder: 9,
        howler: 11,
        brute: 14,
      };
      this.spawnPickup('scrap', z.x, z.y, scrapMap[z.type]);
      const roll = Math.random();
      if (roll < 0.1) {
        this.spawnPickup('medkit', z.x + 12, z.y - 8, 25);
      } else if (roll < 0.22) {
        this.spawnPickup('ammo', z.x - 10, z.y + 10, 1);
      } else if (roll < 0.26) {
        this.spawnPickup('grenade', z.x + 8, z.y + 12, 1);
      }

      this.particles.spawnText(z.x, z.y - 16, `+${gained}`, '#fde68a');
    } else {
      this.sound.playHit(false);
    }
  }

  private damagePlayer(amount: number, dirX: number, dirY: number, customInvuln = 0.65): void {
    const p = this.player;
    if (p.invulnTimer > 0 || p.hp <= 0) return;

    p.hp = Math.max(0, p.hp - amount);
    p.invulnTimer = customInvuln;
    p.hitFlashTimer = 0.09;
    p.x += dirX * 14;
    p.y += dirY * 14;
    const clamped = resolveCircleObstacles(
      p.x,
      p.y,
      p.radius,
      this.map.obstacles,
      this.map.width,
      this.map.height
    );
    p.x = clamped.x;
    p.y = clamped.y;

    this.sound.playPlayerHurt();
    this.trauma = Math.min(1, this.trauma + 0.42);
    this.damageVignette = 0.65;
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
    this.particles.burstBlood(p.x, p.y, dirX, dirY, 10);
    this.pushHudSnapshot(true);

    if (p.hp <= 0) {
      this.pendingGameOverTimer = 0.55;
      this.sound.playGameOver();
    }
  }

  private spawnPickup(kind: Pickup['kind'], x: number, y: number, amount: number): void {
    this.pickups.push({
      id: this.nextId++,
      kind,
      x,
      y,
      amount,
      life: 24,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }
      const dx = p.x - pk.x;
      const dy = p.y - pk.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 110 * p.pickupRadiusMult && dist > 1) {
        // Magnetic pull
        const pull = 240 * dt;
        pk.x += (dx / dist) * pull;
        pk.y += (dy / dist) * pull;
      }
      if (dist <= p.radius + 16) {
        this.collectPickup(pk);
        this.pickups.splice(i, 1);
      }
    }
  }

  private collectPickup(pk: Pickup): void {
    const p = this.player;
    this.sound.playPickup();
    if (pk.kind === 'scrap') {
      const gainedScrap = Math.max(1, Math.round(pk.amount * p.scrapMult));
      p.scrap += gainedScrap;
      this.particles.spawnText(pk.x, pk.y - 12, `+${gainedScrap} Chatarra`, '#fbbf24');
    } else if (pk.kind === 'medkit') {
      const healed = Math.min(p.maxHp - p.hp, pk.amount);
      p.hp = Math.min(p.maxHp, p.hp + pk.amount);
      this.particles.spawnText(pk.x, pk.y - 12, healed > 0 ? `+${healed} PS` : 'Salud Llena', '#4ade80');
    } else if (pk.kind === 'ammo') {
      p.weapons.shotgun.reserve += 6;
      if (p.weapons.smg.unlocked) p.weapons.smg.reserve += 32;
      if (p.weapons.rifle.unlocked) p.weapons.rifle.reserve += 20;
      this.particles.spawnText(pk.x, pk.y - 12, '+Munición', '#eab308');
    } else if (pk.kind === 'grenade') {
      p.grenades = Math.min(p.maxGrenades, p.grenades + 1);
      this.particles.spawnText(pk.x, pk.y - 12, '+1 Granada', '#a3e635');
    }
    this.pushHudSnapshot(true);
  }

  private checkWaveClear(): void {
    if (this.zombiesToSpawn > 0) return;
    const alive = this.zombies.some((z) => z.state !== 'ko');
    if (alive) return;

    this.phase = 'intermission';
    this.intermissionTimer = 30;
    this.supplyOptions = generateSupplyOptions(this.player, this.waveConfig.wave);
    this.announcement = `OLEADA ${this.waveConfig.wave} SUPERADA`;
    this.announcementTimer = 2.6;
    this.sound.playWaveStart();
    this.syncBodyAttributes();
    this.pushHudSnapshot(true);
  }

  private finalizeGameOver(): void {
    this.state = 'gameover';
    this.heldKeys.clear();
    this.justPressed.clear();
    this.mouseDown = false;
    this.syncBodyAttributes();
    this.renderFrame();
    this.pushHudSnapshot(true);

    this.callbacks.onGameOver({
      wave: this.waveConfig.wave,
      kills: this.kills,
      score: this.score,
      bestScore: this.bestScore,
      accuracy: computeAccuracy(this.shotsFired, this.shotsHit),
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      timeSurvived: Math.round(this.timeSurvived),
      difficulty: this.difficulty,
      mapId: this.mapId,
    });
  }

  private addDecal(decal: Decal): void {
    this.decals.push(decal);
    if (this.decals.length > 90) {
      this.decals.shift();
    }
  }

  private renderFrame(): void {
    const shakeMag = this.trauma * this.trauma * 14;
    const shakeX = (Math.random() * 2 - 1) * shakeMag;
    const shakeY = (Math.random() * 2 - 1) * shakeMag;

    this.renderer.render(this.ctx, this.viewW, this.viewH, {
      time: this.simTime,
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      shakeX,
      shakeY,
      player: this.player,
      showPlayer: this.state !== 'title',
      zombies: this.zombies,
      projectiles: this.projectiles,
      grenades: this.grenades,
      acidPools: this.acidPools,
      pickups: this.pickups,
      decals: this.decals,
      particles: this.particles,
      mouseScreenX: this.mouseScreenX,
      mouseScreenY: this.mouseScreenY,
      isPlaying: this.state === 'playing' && this.phase === 'wave',
      damageVignetteAlpha: this.damageVignette,
    });
  }

  private pushHudSnapshot(force: boolean): void {
    if (!force && this.simTime - this.lastHudPushTime < 0.08) return;
    this.lastHudPushTime = this.simTime;

    const p = this.player;
    const def = WEAPONS[p.activeWeapon];
    const totalReload = def.reloadDuration / p.reloadSpeedMult;
    const reloadProgress = p.isReloading ? Math.min(1, 1 - p.reloadTimer / Math.max(0.01, totalReload)) : 0;

    const aliveCount = this.zombies.filter((z) => z.state !== 'ko').length;
    const blips: MinimapBlip[] = [];
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.state === 'ko') continue;
      blips.push({ x: z.x, y: z.y, kind: z.type === 'brute' ? 'brute' : 'zombie' });
    }
    for (let i = 0; i < this.pickups.length; i++) {
      const pk = this.pickups[i];
      if (pk.kind !== 'scrap') {
        blips.push({ x: pk.x, y: pk.y, kind: 'pickup' });
      }
    }

    this.callbacks.onHudUpdate({
      state: this.state,
      phase: this.phase,
      difficulty: this.difficulty,
      mapId: this.mapId,
      wave: this.waveConfig.wave,
      zombiesRemaining: this.zombiesToSpawn + aliveCount,
      zombiesTotalInWave: this.waveConfig.totalZombies,
      intermissionTimer: Math.ceil(this.intermissionTimer),
      hp: Math.round(p.hp),
      maxHp: Math.round(p.maxHp),
      ghostHp: Math.round(p.ghostHp),
      stamina: p.stamina,
      maxStamina: p.maxStamina,
      scrap: Math.round(p.scrap),
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      combo: this.combo,
      comboTimer: this.comboTimer,
      kills: this.kills,
      activeWeapon: p.activeWeapon,
      weapons: {
        pistol: { ...p.weapons.pistol },
        shotgun: { ...p.weapons.shotgun },
        smg: { ...p.weapons.smg },
        rifle: { ...p.weapons.rifle },
      },
      isReloading: p.isReloading,
      reloadProgress,
      grenades: p.grenades,
      maxGrenades: p.maxGrenades,
      muted: this.sound.muted,
      supplyOptions: this.supplyOptions.map((o) => ({ ...o })),
      announcement: this.announcement,
      playerX: p.x,
      playerY: p.y,
      playerAngle: p.aimAngle,
      blips,
    });
  }
}
