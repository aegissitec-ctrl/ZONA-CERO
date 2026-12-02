import type {
  Difficulty,
  Obstacle,
  PlayerState,
  SupplyOption,
  SupplyUpgradeId,
  WaveConfig,
  WeaponDef,
  WeaponId,
  ZombieType,
} from './types';

export const WORLD_WIDTH = 2200;
export const WORLD_HEIGHT = 1600;
export const PLAYER_BASE_SPEED = 245;
export const DASH_SPEED = 640;
export const DASH_DURATION = 0.19;
export const DASH_COST = 1;

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pistol: {
    id: 'pistol',
    key: '1',
    name: 'Pistola 9mm',
    role: 'Precisa · Munición infinita',
    damage: 28,
    fireInterval: 0.22,
    magSize: 12,
    reloadDuration: 1.05,
    pellets: 1,
    spreadRad: 0.035,
    projectileSpeed: 980,
    range: 760,
    knockback: 115,
    tracerColor: '#fbbf24',
    unlimitedReserve: true,
    unlockCost: 0,
  },
  shotgun: {
    id: 'shotgun',
    key: '2',
    name: 'Escopeta M870',
    role: 'Perdigones · Control cercano',
    damage: 19,
    fireInterval: 0.72,
    magSize: 6,
    reloadDuration: 1.45,
    pellets: 7,
    spreadRad: 0.24,
    projectileSpeed: 880,
    range: 460,
    knockback: 230,
    tracerColor: '#f97316',
    unlimitedReserve: false,
    unlockCost: 0,
  },
  smg: {
    id: 'smg',
    key: '3',
    name: 'Subfusil MP5',
    role: 'Ráfaga rápida · Movilidad',
    damage: 18,
    fireInterval: 0.085,
    magSize: 32,
    reloadDuration: 1.25,
    pellets: 1,
    spreadRad: 0.085,
    projectileSpeed: 960,
    range: 640,
    knockback: 65,
    tracerColor: '#fde047',
    unlimitedReserve: false,
    unlockCost: 45,
  },
  rifle: {
    id: 'rifle',
    key: '4',
    name: 'Fusil Táctico',
    role: 'Alto calibre · Perforación',
    damage: 62,
    fireInterval: 0.28,
    magSize: 20,
    reloadDuration: 1.5,
    pellets: 1,
    spreadRad: 0.02,
    projectileSpeed: 1280,
    range: 980,
    knockback: 190,
    tracerColor: '#fb923c',
    unlimitedReserve: false,
    unlockCost: 85,
  },
};

export const WEAPON_ORDER: WeaponId[] = ['pistol', 'shotgun', 'smg', 'rifle'];

export function createInitialPlayerState(spawnX: number, spawnY: number): PlayerState {
  return {
    x: spawnX,
    y: spawnY,
    vx: 0,
    vy: 0,
    radius: 16,
    aimAngle: 0,
    hp: 100,
    maxHp: 100,
    ghostHp: 100,
    stamina: 3,
    maxStamina: 3,
    staminaRegenMult: 1,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 1,
    dashDirY: 0,
    invulnTimer: 0,
    hitFlashTimer: 0,
    walkDistance: 0,
    activeWeapon: 'pistol',
    weapons: {
      pistol: { id: 'pistol', unlocked: true, mag: 12, reserve: 999 },
      shotgun: { id: 'shotgun', unlocked: true, mag: 6, reserve: 18 },
      smg: { id: 'smg', unlocked: false, mag: 32, reserve: 96 },
      rifle: { id: 'rifle', unlocked: false, mag: 20, reserve: 60 },
    },
    fireCooldown: 0,
    reloadTimer: 0,
    isReloading: false,
    grenades: 2,
    maxGrenades: 4,
    grenadeCooldown: 0,
    scrap: 0,
    damageMult: 1,
    fireRateMult: 1,
    reloadSpeedMult: 1,
    moveSpeedMult: 1,
    pickupRadiusMult: 1,
    scrapMult: 1,
    muzzleFlashTimer: 0,
    recoilOffset: 0,
  };
}

const DIFFICULTY_TUNING: Record<
  Difficulty,
  { count: number; speed: number; hp: number; damage: number; spawnDiv: number }
> = {
  recruit: { count: 0.78, speed: 0.88, hp: 0.82, damage: 0.75, spawnDiv: 0.88 },
  normal: { count: 1.0, speed: 1.0, hp: 1.0, damage: 1.0, spawnDiv: 1.0 },
  hard: { count: 1.18, speed: 1.1, hp: 1.15, damage: 1.18, spawnDiv: 1.1 },
  nightmare: { count: 1.38, speed: 1.2, hp: 1.32, damage: 1.35, spawnDiv: 1.22 },
};

/**
 * Generates multi-knob wave parameters scaling spawn count, cadence,
 * speed/HP, concurrent cap, attack tokens, and 7-archetype zombie mix.
 */
export function generateWaveConfig(wave: number, difficulty: Difficulty): WaveConfig {
  const safeWave = Math.max(1, Math.floor(wave));
  const tune = DIFFICULTY_TUNING[difficulty];

  const totalZombies = Math.round((8 + safeWave * 5 + Math.pow(safeWave, 1.35) * 1.4) * tune.count);
  const spawnInterval = Math.max(0.28, (1.45 - safeWave * 0.11) / tune.spawnDiv);
  const speedMult = Math.min(1.65, (1 + (safeWave - 1) * 0.055) * tune.speed);
  const hpMult = (1 + (safeWave - 1) * 0.16) * tune.hp;
  const damageMult = (1 + (safeWave - 1) * 0.08) * tune.damage;
  const maxConcurrent = Math.min(38, Math.round((10 + safeWave * 2.6) * tune.count));
  const maxAttackTokens = Math.min(6, 2 + Math.floor((safeWave - 1) / 2));

  const walkerW = Math.max(0.22, 0.8 - (safeWave - 1) * 0.085);
  const runnerW = safeWave === 1 ? 0.2 : Math.min(0.32, 0.18 + (safeWave - 1) * 0.03);
  const stalkerW = safeWave < 2 ? 0 : Math.min(0.2, 0.09 + (safeWave - 2) * 0.028);
  const spitterW = safeWave < 2 ? 0 : Math.min(0.18, 0.08 + (safeWave - 2) * 0.025);
  const exploderW = safeWave < 3 ? 0 : Math.min(0.15, 0.06 + (safeWave - 3) * 0.022);
  const bruteW = safeWave < 3 ? 0 : Math.min(0.14, 0.05 + (safeWave - 3) * 0.02);
  const howlerW = safeWave < 4 ? 0 : Math.min(0.12, 0.05 + (safeWave - 4) * 0.018);

  const sum = walkerW + runnerW + stalkerW + spitterW + exploderW + bruteW + howlerW;

  return {
    wave: safeWave,
    totalZombies,
    spawnInterval,
    speedMult,
    hpMult,
    damageMult,
    maxConcurrent,
    maxAttackTokens,
    weights: {
      walker: walkerW / sum,
      runner: runnerW / sum,
      stalker: stalkerW / sum,
      spitter: spitterW / sum,
      exploder: exploderW / sum,
      brute: bruteW / sum,
      howler: howlerW / sum,
    },
  };
}

export function pickZombieType(weights: Record<ZombieType, number>, roll: number): ZombieType {
  const r = Math.min(0.999999, Math.max(0, roll));
  const order: ZombieType[] = ['walker', 'runner', 'stalker', 'spitter', 'exploder', 'brute', 'howler'];
  let acc = 0;
  for (let i = 0; i < order.length; i++) {
    acc += weights[order[i]];
    if (r < acc) return order[i];
  }
  return 'walker';
}

export function calculateKillScore(type: ZombieType, combo: number): number {
  const base: Record<ZombieType, number> = {
    walker: 100,
    runner: 140,
    stalker: 175,
    spitter: 190,
    exploder: 220,
    brute: 380,
    howler: 260,
  };
  const mult = Math.max(1, Math.min(8, combo));
  return Math.round(base[type] * (1 + (mult - 1) * 0.25));
}

export function computeAccuracy(shotsFired: number, shotsHit: number): number {
  if (shotsFired <= 0) return 0;
  return Math.min(100, Math.round((shotsHit / shotsFired) * 100));
}

export function reloadWeaponSlot(player: PlayerState, weaponId: WeaponId): boolean {
  const def = WEAPONS[weaponId];
  const slot = player.weapons[weaponId];
  if (!slot.unlocked || slot.mag >= def.magSize) return false;
  if (!def.unlimitedReserve && slot.reserve <= 0) return false;

  const needed = def.magSize - slot.mag;
  if (def.unlimitedReserve) {
    slot.mag = def.magSize;
  } else {
    const taken = Math.min(needed, slot.reserve);
    slot.mag += taken;
    slot.reserve -= taken;
  }
  return true;
}

export function resolveCircleAABB(
  cx: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): { x: number; y: number; collided: boolean } {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= radius * radius) {
    return { x: cx, y: cy, collided: false };
  }

  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    const overlap = radius - dist;
    return {
      x: cx + (dx / dist) * overlap,
      y: cy + (dy / dist) * overlap,
      collided: true,
    };
  }

  // Center is inside rectangle: push out via nearest edge
  const leftDist = cx - rx;
  const rightDist = rx + rw - cx;
  const topDist = cy - ry;
  const bottomDist = ry + rh - cy;
  const minDist = Math.min(leftDist, rightDist, topDist, bottomDist);

  if (minDist === leftDist) return { x: rx - radius, y: cy, collided: true };
  if (minDist === rightDist) return { x: rx + rw + radius, y: cy, collided: true };
  if (minDist === topDist) return { x: cx, y: ry - radius, collided: true };
  return { x: cx, y: ry + rh + radius, collided: true };
}

export function resolveCircleObstacles(
  x: number,
  y: number,
  radius: number,
  obstacles: readonly Obstacle[],
  worldW = WORLD_WIDTH,
  worldH = WORLD_HEIGHT
): { x: number; y: number; hitWall: boolean } {
  let nx = x;
  let ny = y;
  let hitWall = false;

  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    const res = resolveCircleAABB(nx, ny, radius, o.x, o.y, o.w, o.h);
    if (res.collided) {
      nx = res.x;
      ny = res.y;
      hitWall = true;
    }
  }

  const margin = radius + 24;
  if (nx < margin) {
    nx = margin;
    hitWall = true;
  } else if (nx > worldW - margin) {
    nx = worldW - margin;
    hitWall = true;
  }
  if (ny < margin) {
    ny = margin;
    hitWall = true;
  } else if (ny > worldH - margin) {
    ny = worldH - margin;
    hitWall = true;
  }

  return { x: nx, y: ny, hitWall };
}

export function segmentIntersectsAABB(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = 0;
  let t1 = 1;

  const checks: [number, number][] = [
    [-dx, x1 - rx],
    [dx, rx + rw - x1],
    [-dy, y1 - ry],
    [dy, ry + rh - y1],
  ];

  for (let i = 0; i < 4; i++) {
    const p = checks[i][0];
    const q = checks[i][1];
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }

  return t0 <= t1;
}

export function hasLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  obstacles: readonly Obstacle[]
): boolean {
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (!o.blocksBullets) continue;
    if (segmentIntersectsAABB(x1, y1, x2, y2, o.x, o.y, o.w, o.h)) {
      return false;
    }
  }
  return true;
}

export function screenToWorld(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  cameraX: number,
  cameraY: number
): { x: number; y: number } {
  const localX = clientX - rect.left;
  const localY = clientY - rect.top;
  return {
    x: cameraX - rect.width * 0.5 + localX,
    y: cameraY - rect.height * 0.5 + localY,
  };
}

export function generateSupplyOptions(player: PlayerState, waveCompleted: number): SupplyOption[] {
  const options: SupplyOption[] = [];

  // 1. Always 1 free emergency supply adapted to health/ammo state
  if (player.hp < player.maxHp * 0.78) {
    options.push({
      id: 'medkit_full',
      title: 'Botiquín de Campaña',
      subtitle: 'Restaura +45 PS al instante',
      cost: 0,
      freeEmergency: true,
    });
  } else {
    options.push({
      id: 'ammo_pack',
      title: 'Caja de Suministros',
      subtitle: 'Recarga munición y +1 granada',
      cost: 0,
      freeEmergency: true,
    });
  }

  // 2. Weapon unlocks when still locked
  if (!player.weapons.smg.unlocked) {
    options.push({
      id: 'unlock_smg',
      title: 'Subfusil MP5 [3]',
      subtitle: 'Ráfaga rápida y 96 balas',
      cost: WEAPONS.smg.unlockCost,
    });
  } else if (!player.weapons.rifle.unlocked && waveCompleted >= 1) {
    options.push({
      id: 'unlock_rifle',
      title: 'Fusil Táctico [4]',
      subtitle: 'Alto calibre y 60 balas',
      cost: WEAPONS.rifle.unlockCost,
    });
  }

  // 3. Always include the +20% damage upgrade
  options.push({
    id: 'damage_up',
    title: 'Munición Punta Hueca',
    subtitle: '+20% daño con todas las armas',
    cost: 40,
  });

  // 4. Expanded tactical upgrades pool
  const pool: SupplyOption[] = [
    {
      id: 'fire_rate_up',
      title: 'Gatillo Ligero',
      subtitle: '+15% cadencia de disparo',
      cost: 45,
    },
    {
      id: 'reload_up',
      title: 'Cargadores Rápidos',
      subtitle: '+22% velocidad de recarga',
      cost: 35,
    },
    {
      id: 'max_hp_up',
      title: 'Chaleco Antibalas',
      subtitle: '+25 PS máximos y curación +25',
      cost: 50,
    },
    {
      id: 'speed_up',
      title: 'Botas Tácticas',
      subtitle: '+12% velocidad de movimiento',
      cost: 35,
    },
    {
      id: 'stamina_up',
      title: 'Adrenalina Pura',
      subtitle: '+1 carga de esquiva y +25% recarga',
      cost: 45,
    },
    {
      id: 'scrap_magnet',
      title: 'Imán de Chatarra',
      subtitle: '+40% alcance de recogida y +15% chatarra',
      cost: 30,
    },
    {
      id: 'grenade_pack',
      title: 'Cinturón de Granadas',
      subtitle: '+2 granadas de fragmentación',
      cost: 30,
    },
  ];

  // Rotate pool deterministically by wave so every round feels fresh
  const offset = waveCompleted % pool.length;
  const rotated = [...pool.slice(offset), ...pool.slice(0, offset)];

  for (const item of rotated) {
    if (options.length >= 6) break;
    if (options.some((o) => o.id === item.id)) continue;
    options.push(item);
  }

  return options.slice(0, 6);
}

export function applySupplyUpgrade(player: PlayerState, option: SupplyOption): boolean {
  if (option.purchased) return false;
  if (player.scrap < option.cost) return false;

  player.scrap -= option.cost;
  option.purchased = true;

  const id: SupplyUpgradeId = option.id;
  switch (id) {
    case 'medkit_full':
      player.hp = Math.min(player.maxHp, player.hp + 45);
      break;
    case 'ammo_pack':
      player.weapons.shotgun.reserve += 12;
      if (player.weapons.smg.unlocked) player.weapons.smg.reserve += 64;
      if (player.weapons.rifle.unlocked) player.weapons.rifle.reserve += 40;
      player.grenades = Math.min(player.maxGrenades, player.grenades + 1);
      break;
    case 'damage_up':
      player.damageMult = Number((player.damageMult + 0.2).toFixed(2));
      break;
    case 'fire_rate_up':
      player.fireRateMult = Number((player.fireRateMult + 0.15).toFixed(2));
      break;
    case 'reload_up':
      player.reloadSpeedMult = Number((player.reloadSpeedMult + 0.22).toFixed(2));
      break;
    case 'max_hp_up':
      player.maxHp += 25;
      player.hp = Math.min(player.maxHp, player.hp + 25);
      break;
    case 'speed_up':
      player.moveSpeedMult = Number((player.moveSpeedMult + 0.12).toFixed(2));
      break;
    case 'stamina_up':
      player.maxStamina = Math.min(6, player.maxStamina + 1);
      player.stamina = player.maxStamina;
      player.staminaRegenMult = Number((player.staminaRegenMult + 0.25).toFixed(2));
      break;
    case 'scrap_magnet':
      player.pickupRadiusMult = Number((player.pickupRadiusMult + 0.4).toFixed(2));
      player.scrapMult = Number((player.scrapMult + 0.15).toFixed(2));
      break;
    case 'unlock_smg':
      player.weapons.smg.unlocked = true;
      player.weapons.smg.mag = WEAPONS.smg.magSize;
      player.weapons.smg.reserve = 96;
      player.activeWeapon = 'smg';
      player.isReloading = false;
      break;
    case 'unlock_rifle':
      player.weapons.rifle.unlocked = true;
      player.weapons.rifle.mag = WEAPONS.rifle.magSize;
      player.weapons.rifle.reserve = 60;
      player.activeWeapon = 'rifle';
      player.isReloading = false;
      break;
    case 'grenade_pack':
      player.grenades = Math.min(player.maxGrenades, player.grenades + 2);
      break;
  }
  return true;
}
