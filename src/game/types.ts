export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type PlayPhase = 'wave' | 'intermission';

export type Difficulty = 'recruit' | 'normal' | 'hard' | 'nightmare';

export type MapId = 'intersection' | 'highway' | 'hospital';

export type WeaponId = 'pistol' | 'shotgun' | 'smg' | 'rifle';

export type ZombieType =
  | 'walker'
  | 'runner'
  | 'spitter'
  | 'brute'
  | 'exploder'
  | 'stalker'
  | 'howler';

export interface WeaponDef {
  id: WeaponId;
  key: '1' | '2' | '3' | '4';
  name: string;
  role: string;
  damage: number;
  fireInterval: number;
  magSize: number;
  reloadDuration: number;
  pellets: number;
  spreadRad: number;
  projectileSpeed: number;
  range: number;
  knockback: number;
  tracerColor: string;
  unlimitedReserve: boolean;
  unlockCost: number;
}

export interface WeaponSlotState {
  id: WeaponId;
  unlocked: boolean;
  mag: number;
  reserve: number;
}

export type ObstacleKind =
  | 'building'
  | 'car_sedan'
  | 'car_taxi'
  | 'car_police'
  | 'car_ambulance'
  | 'van_military'
  | 'truck_trailer'
  | 'barrier'
  | 'sandbags'
  | 'rubble'
  | 'monument';

export interface Obstacle {
  id: string;
  kind: ObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  blocksBullets: boolean;
  rotation?: number;
  color?: string;
}

export interface BurnBarrel {
  x: number;
  y: number;
  radius: number;
  phase: number;
}

export interface StreetLamp {
  x: number;
  y: number;
  radius: number;
  flickerSpeed: number;
  phase: number;
  broken: boolean;
}

export interface Decal {
  x: number;
  y: number;
  radius: number;
  angle: number;
  kind: 'blood' | 'scorch' | 'acid';
  alpha: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  stamina: number;
  maxStamina: number;
  staminaRegenMult: number;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirY: number;
  invulnTimer: number;
  hitFlashTimer: number;
  walkDistance: number;
  activeWeapon: WeaponId;
  weapons: Record<WeaponId, WeaponSlotState>;
  fireCooldown: number;
  reloadTimer: number;
  isReloading: boolean;
  grenades: number;
  maxGrenades: number;
  grenadeCooldown: number;
  scrap: number;
  damageMult: number;
  fireRateMult: number;
  reloadSpeedMult: number;
  moveSpeedMult: number;
  pickupRadiusMult: number;
  scrapMult: number;
  muzzleFlashTimer: number;
  recoilOffset: number;
}

export type ZombieAIState = 'seek' | 'flank' | 'kite' | 'telegraph' | 'attack' | 'recover' | 'ko';

export interface Zombie {
  id: number;
  type: ZombieType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  state: ZombieAIState;
  stateTimer: number;
  attackCooldown: number;
  hitFlashTimer: number;
  walkPhase: number;
  flankSign: number;
  chargeDirX: number;
  chargeDirY: number;
  koTimer: number;
  koDuration: number;
  hasToken: boolean;
  scored: boolean;
  enragedTimer: number;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  damage: number;
  knockback: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  isAcid?: boolean;
}

export interface GrenadeEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  fuse: number;
}

export interface AcidPool {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export type PickupKind = 'scrap' | 'medkit' | 'ammo' | 'grenade';

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  amount: number;
  life: number;
  bobPhase: number;
}

export interface WaveConfig {
  wave: number;
  totalZombies: number;
  spawnInterval: number;
  speedMult: number;
  hpMult: number;
  damageMult: number;
  maxConcurrent: number;
  maxAttackTokens: number;
  weights: Record<ZombieType, number>;
}

export type SupplyUpgradeId =
  | 'medkit_full'
  | 'ammo_pack'
  | 'damage_up'
  | 'fire_rate_up'
  | 'reload_up'
  | 'max_hp_up'
  | 'speed_up'
  | 'stamina_up'
  | 'scrap_magnet'
  | 'unlock_smg'
  | 'unlock_rifle'
  | 'grenade_pack';

export interface SupplyOption {
  id: SupplyUpgradeId;
  title: string;
  subtitle: string;
  cost: number;
  freeEmergency?: boolean;
  purchased?: boolean;
}

export interface MinimapBlip {
  x: number;
  y: number;
  kind: 'zombie' | 'brute' | 'pickup';
}

export interface HudSnapshot {
  state: GameState;
  phase: PlayPhase;
  difficulty: Difficulty;
  mapId: MapId;
  wave: number;
  zombiesRemaining: number;
  zombiesTotalInWave: number;
  intermissionTimer: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  stamina: number;
  maxStamina: number;
  scrap: number;
  score: number;
  bestScore: number;
  combo: number;
  comboTimer: number;
  kills: number;
  activeWeapon: WeaponId;
  weapons: Record<WeaponId, WeaponSlotState>;
  isReloading: boolean;
  reloadProgress: number;
  grenades: number;
  maxGrenades: number;
  muted: boolean;
  supplyOptions: SupplyOption[];
  announcement: string | null;
  playerX: number;
  playerY: number;
  playerAngle: number;
  blips: MinimapBlip[];
}

export interface RunSnapshot {
  wave: number;
  kills: number;
  score: number;
  bestScore: number;
  accuracy: number;
  shotsFired: number;
  shotsHit: number;
  timeSurvived: number;
  difficulty: Difficulty;
  mapId: MapId;
}
