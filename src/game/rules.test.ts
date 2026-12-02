import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySupplyUpgrade,
  calculateKillScore,
  computeAccuracy,
  createInitialPlayerState,
  generateSupplyOptions,
  generateWaveConfig,
  hasLineOfSight,
  pickZombieType,
  reloadWeaponSlot,
  resolveCircleAABB,
  resolveCircleObstacles,
  screenToWorld,
  segmentIntersectsAABB,
  WEAPONS,
} from './rules';
import { createCityMap, MAP_CATALOG } from './map';
import type { MapId } from './types';

test('wave config scales total zombies, speed, HP, and 7-archetype mix across waves and difficulties', () => {
  const w1Recruit = generateWaveConfig(1, 'recruit');
  const w1Normal = generateWaveConfig(1, 'normal');
  const w1Hard = generateWaveConfig(1, 'hard');
  const w1Nightmare = generateWaveConfig(1, 'nightmare');

  assert.ok(w1Recruit.totalZombies < w1Normal.totalZombies);
  assert.ok(w1Normal.totalZombies < w1Hard.totalZombies);
  assert.ok(w1Hard.totalZombies < w1Nightmare.totalZombies);
  assert.ok(w1Recruit.hpMult < w1Normal.hpMult);
  assert.ok(w1Hard.speedMult < w1Nightmare.speedMult);

  const w2 = generateWaveConfig(2, 'normal');
  const w3 = generateWaveConfig(3, 'normal');
  const w4 = generateWaveConfig(4, 'normal');

  assert.equal(w1Normal.weights.spitter, 0);
  assert.equal(w1Normal.weights.stalker, 0);
  assert.equal(w1Normal.weights.exploder, 0);
  assert.equal(w1Normal.weights.brute, 0);
  assert.equal(w1Normal.weights.howler, 0);

  assert.ok(w2.weights.stalker > 0);
  assert.ok(w2.weights.spitter > 0);
  assert.ok(w3.weights.exploder > 0);
  assert.ok(w3.weights.brute > 0);
  assert.ok(w4.weights.howler > 0);
  assert.ok(w4.maxAttackTokens >= w1Normal.maxAttackTokens);
});

test('pickZombieType respects probability weights cleanly across all 7 types', () => {
  const weights = {
    walker: 0.25,
    runner: 0.15,
    stalker: 0.15,
    spitter: 0.15,
    exploder: 0.1,
    brute: 0.1,
    howler: 0.1,
  };
  assert.equal(pickZombieType(weights, 0.1), 'walker');
  assert.equal(pickZombieType(weights, 0.3), 'runner');
  assert.equal(pickZombieType(weights, 0.45), 'stalker');
  assert.equal(pickZombieType(weights, 0.6), 'spitter');
  assert.equal(pickZombieType(weights, 0.75), 'exploder');
  assert.equal(pickZombieType(weights, 0.85), 'brute');
  assert.equal(pickZombieType(weights, 0.95), 'howler');
});

test('scoring and accuracy math are exact and clamped', () => {
  assert.equal(calculateKillScore('walker', 1), 100);
  assert.equal(calculateKillScore('walker', 5), 200);
  assert.equal(calculateKillScore('exploder', 1), 220);
  assert.equal(calculateKillScore('howler', 1), 260);
  assert.equal(calculateKillScore('brute', 1), 380);
  assert.equal(computeAccuracy(0, 0), 0);
  assert.equal(computeAccuracy(10, 4), 40);
  assert.equal(computeAccuracy(5, 8), 100);
});

test('circle-vs-AABB collision pushes circle cleanly out of obstacle', () => {
  const res = resolveCircleAABB(105, 150, 16, 100, 100, 100, 100);
  assert.equal(res.collided, true);
  assert.ok(res.x <= 84.01);

  const noHit = resolveCircleAABB(50, 50, 16, 100, 100, 100, 100);
  assert.equal(noHit.collided, false);
});

test('all 3 maps have unobstructed playerSpawn and spawnZones within bounds', () => {
  const mapIds: MapId[] = MAP_CATALOG.map((m) => m.id);
  assert.deepEqual(mapIds, ['intersection', 'highway', 'hospital']);

  for (const id of mapIds) {
    const map = createCityMap(id);
    const res = resolveCircleObstacles(
      map.playerSpawn.x,
      map.playerSpawn.y,
      20,
      map.obstacles,
      map.width,
      map.height
    );
    assert.equal(res.hitWall, false, `Map ${id} playerSpawn overlaps obstacle or boundary`);
    assert.equal(res.x, map.playerSpawn.x);
    assert.equal(res.y, map.playerSpawn.y);

    for (const sz of map.spawnZones) {
      const zRes = resolveCircleObstacles(sz.x, sz.y, 20, map.obstacles, map.width, map.height);
      assert.equal(zRes.hitWall, false, `Map ${id} spawn zone (${sz.x}, ${sz.y}) overlaps obstacle`);
    }
  }
});

test('line of sight detects bullet-blocking buildings and ignores low barriers', () => {
  const obstacles = createCityMap('intersection').obstacles;
  assert.equal(hasLineOfSight(1100, 50, 1100, 400, obstacles), false);
  assert.equal(hasLineOfSight(1100, 480, 1100, 620, obstacles), true);
  assert.equal(segmentIntersectsAABB(0, 0, 100, 100, 40, 40, 20, 20), true);
  assert.equal(segmentIntersectsAABB(0, 0, 100, 0, 40, 40, 20, 20), false);
});

test('supply options return 6 upgrades, apply +20% damage, and wire new tactical upgrades', () => {
  const player = createInitialPlayerState(1100, 800);
  player.weapons.pistol.mag = 3;
  assert.equal(reloadWeaponSlot(player, 'pistol'), true);
  assert.equal(player.weapons.pistol.mag, WEAPONS.pistol.magSize);

  player.weapons.shotgun.mag = 2;
  player.weapons.shotgun.reserve = 10;
  assert.equal(reloadWeaponSlot(player, 'shotgun'), true);
  assert.equal(player.weapons.shotgun.mag, 6);
  assert.equal(player.weapons.shotgun.reserve, 6);

  player.scrap = 300;
  const options = generateSupplyOptions(player, 1);
  assert.equal(options.length, 6);

  const dmgOpt = options.find((o) => o.id === 'damage_up');
  assert.ok(dmgOpt);
  assert.ok(dmgOpt.subtitle.includes('+20%'));
  assert.equal(applySupplyUpgrade(player, dmgOpt), true);
  assert.equal(player.damageMult, 1.2);

  const smgOpt = options.find((o) => o.id === 'unlock_smg');
  assert.ok(smgOpt);
  assert.equal(applySupplyUpgrade(player, smgOpt), true);
  assert.equal(player.weapons.smg.unlocked, true);
  assert.equal(player.activeWeapon, 'smg');

  // Verify newly added tactical upgrades mutate multipliers accurately
  assert.equal(
    applySupplyUpgrade(player, { id: 'fire_rate_up', title: '', subtitle: '', cost: 20 }),
    true
  );
  assert.equal(player.fireRateMult, 1.15);

  assert.equal(
    applySupplyUpgrade(player, { id: 'stamina_up', title: '', subtitle: '', cost: 20 }),
    true
  );
  assert.equal(player.maxStamina, 4);
  assert.equal(player.staminaRegenMult, 1.25);

  assert.equal(
    applySupplyUpgrade(player, { id: 'scrap_magnet', title: '', subtitle: '', cost: 20 }),
    true
  );
  assert.equal(player.pickupRadiusMult, 1.4);
  assert.equal(player.scrapMult, 1.15);
});

test('screenToWorld maps viewport coordinates accurately with camera offset', () => {
  const world = screenToWorld(720, 450, { left: 0, top: 0, width: 1440, height: 900 }, 1100, 800);
  assert.equal(world.x, 1100);
  assert.equal(world.y, 800);

  const offsetWorld = screenToWorld(820, 550, { left: 0, top: 0, width: 1440, height: 900 }, 1100, 800);
  assert.equal(offsetWorld.x, 1200);
  assert.equal(offsetWorld.y, 900);
});

