import type { CityMapData } from './map';
import type { ParticlePool } from './particles';
import { WEAPONS } from './rules';
import type {
  AcidPool,
  Decal,
  GrenadeEntity,
  Obstacle,
  Pickup,
  PlayerState,
  Projectile,
  Zombie,
} from './types';

export interface RenderFrameData {
  time: number;
  cameraX: number;
  cameraY: number;
  shakeX: number;
  shakeY: number;
  player: PlayerState;
  showPlayer: boolean;
  zombies: readonly Zombie[];
  projectiles: readonly Projectile[];
  grenades: readonly GrenadeEntity[];
  acidPools: readonly AcidPool[];
  pickups: readonly Pickup[];
  decals: readonly Decal[];
  particles: ParticlePool;
  mouseScreenX: number;
  mouseScreenY: number;
  isPlaying: boolean;
  damageVignetteAlpha: number;
}

export class CityRenderer {
  private groundCanvas: HTMLCanvasElement;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private lightSprite: HTMLCanvasElement;
  private barrelGlowSprite: HTMLCanvasElement;
  private map: CityMapData;

  constructor(map: CityMapData) {
    this.map = map;
    this.groundCanvas = document.createElement('canvas');
    this.groundCanvas.width = map.width;
    this.groundCanvas.height = map.height;
    this.bakeStaticCityGround();

    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = 480;
    this.lightCanvas.height = 270;
    const lctx = this.lightCanvas.getContext('2d');
    if (!lctx) throw new Error('2D context unavailable');
    this.lightCtx = lctx;

    this.lightSprite = document.createElement('canvas');
    this.lightSprite.width = 256;
    this.lightSprite.height = 256;
    const sctx = this.lightSprite.getContext('2d');
    if (sctx) {
      const g = sctx.createRadialGradient(128, 128, 10, 128, 128, 128);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, 256, 256);
    }

    this.barrelGlowSprite = document.createElement('canvas');
    this.barrelGlowSprite.width = 160;
    this.barrelGlowSprite.height = 160;
    const bctx = this.barrelGlowSprite.getContext('2d');
    if (bctx) {
      const g = bctx.createRadialGradient(80, 80, 4, 80, 80, 80);
      g.addColorStop(0, 'rgba(234, 88, 12, 0.28)');
      g.addColorStop(0.45, 'rgba(234, 88, 12, 0.1)');
      g.addColorStop(1, 'rgba(234, 88, 12, 0)');
      bctx.fillStyle = g;
      bctx.fillRect(0, 0, 160, 160);
    }
  }

  public setMap(map: CityMapData): void {
    this.map = map;
    if (this.groundCanvas.width !== map.width || this.groundCanvas.height !== map.height) {
      this.groundCanvas.width = map.width;
      this.groundCanvas.height = map.height;
    }
    this.bakeStaticCityGround();
  }

  private bakeStaticCityGround(): void {
    const ctx = this.groundCanvas.getContext('2d');
    if (!ctx) return;
    const { width: W, height: H, id: mapId } = this.map;

    // Base dark wet asphalt / concrete
    ctx.fillStyle = mapId === 'hospital' ? '#191d20' : '#181b1e';
    ctx.fillRect(0, 0, W, H);

    // Subtle asphalt grit & patches (deterministic pseudo-random)
    let seed = mapId === 'highway' ? 9137 : mapId === 'hospital' ? 7321 : 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let i = 0; i < 700; i++) {
      const rx = rand() * W;
      const ry = rand() * H;
      const rw = 8 + rand() * 34;
      const rh = 6 + rand() * 24;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(rx, ry, rw, rh);
    }

    // Sidewalks around building blocks
    ctx.fillStyle = '#24292e';
    for (const obs of this.map.obstacles) {
      if (obs.kind === 'building') {
        ctx.fillRect(obs.x - 28, obs.y - 28, obs.w + 56, obs.h + 56);
        ctx.strokeStyle = '#31373e';
        ctx.lineWidth = 2;
        ctx.strokeRect(obs.x - 28, obs.y - 28, obs.w + 56, obs.h + 56);
      }
    }

    if (mapId === 'highway') {
      // Multi-lane overpass shoulder lines and lane dashes
      ctx.fillStyle = '#202429';
      ctx.fillRect(0, 210, W, H - 420);

      // Solid yellow outer shoulder stripes
      ctx.fillStyle = 'rgba(202, 138, 4, 0.35)';
      ctx.fillRect(28, 226, W - 56, 6);
      ctx.fillRect(28, H - 232, W - 56, 6);

      // White dashed highway lane dividers
      ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
      for (let x = 40; x < W - 40; x += 68) {
        ctx.fillRect(x, 480, 34, 6);
        ctx.fillRect(x, 1014, 34, 6);
      }
    } else if (mapId === 'hospital') {
      // Triage courtyard paving & quarantine zones
      ctx.fillStyle = '#20262b';
      ctx.fillRect(420, 340, 1360, 1020);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.1)';
      ctx.lineWidth = 4;
      ctx.strokeRect(420, 340, 1360, 1020);

      // Helipad H marking in lower courtyard
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(1100, 960, 96, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
      ctx.fillRect(1068, 920, 12, 80);
      ctx.fillRect(1120, 920, 12, 80);
      ctx.fillRect(1068, 954, 64, 12);
    } else {
      // Central intersection plaza paving
      ctx.fillStyle = '#1f2428';
      ctx.fillRect(620, 440, 960, 720);

      // Avenue dashed yellow center lines
      ctx.fillStyle = 'rgba(202, 138, 4, 0.36)';
      for (let y = 40; y < H - 40; y += 56) {
        if (y > 410 && y < 1180) continue;
        ctx.fillRect(1096, y, 8, 28);
      }
      for (let x = 40; x < W - 40; x += 56) {
        if (x > 600 && x < 1600) continue;
        ctx.fillRect(x, 796, 28, 8);
      }

      // Faded white crosswalk stripes framing the central plaza
      ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
      for (let x = 680; x <= 1480; x += 44) {
        ctx.fillRect(x, 420, 22, 48);
        ctx.fillRect(x, 1132, 22, 48);
      }
      for (let y = 490; y <= 1080; y += 44) {
        ctx.fillRect(600, y, 48, 22);
        ctx.fillRect(1552, y, 48, 22);
      }
    }

    // Cracks in asphalt
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 48; i++) {
      let cx = rand() * W;
      let cy = rand() * H;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      const segs = 3 + Math.floor(rand() * 4);
      for (let s = 0; s < segs; s++) {
        cx += (rand() - 0.5) * 44;
        cy += (rand() - 0.5) * 44;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // Quarantine boundary hazard border
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.35)';
    ctx.lineWidth = 6;
    ctx.setLineDash([28, 18]);
    ctx.strokeRect(18, 18, W - 36, H - 36);
    ctx.setLineDash([]);
  }

  public render(ctx: CanvasRenderingContext2D, viewW: number, viewH: number, data: RenderFrameData): void {
    ctx.save();
    ctx.fillStyle = '#0b0d0e';
    ctx.fillRect(0, 0, viewW, viewH);

    const camLeft = data.cameraX - viewW * 0.5 + data.shakeX;
    const camTop = data.cameraY - viewH * 0.5 + data.shakeY;

    ctx.save();
    ctx.translate(-camLeft, -camTop);

    // 1. Pre-baked ground (cropped strictly to visible viewport)
    const srcX = Math.max(0, Math.floor(camLeft));
    const srcY = Math.max(0, Math.floor(camTop));
    const srcRight = Math.min(this.map.width, Math.ceil(camLeft + viewW));
    const srcBottom = Math.min(this.map.height, Math.ceil(camTop + viewH));
    const srcW = srcRight - srcX;
    const srcH = srcBottom - srcY;
    if (srcW > 0 && srcH > 0) {
      ctx.drawImage(this.groundCanvas, srcX, srcY, srcW, srcH, srcX, srcY, srcW, srcH);
    }

    // 2. Persistent decals (blood splatters, scorch marks)
    for (let i = 0; i < data.decals.length; i++) {
      const d = data.decals[i];
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);
      ctx.globalAlpha = d.alpha;
      if (d.kind === 'blood') {
        ctx.fillStyle = '#5c1010';
        ctx.beginPath();
        ctx.ellipse(0, 0, d.radius, d.radius * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(d.radius * 0.75, d.radius * 0.35, d.radius * 0.35, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#090a0b';
        ctx.beginPath();
        ctx.arc(0, 0, d.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Active toxic acid pools
    for (let i = 0; i < data.acidPools.length; i++) {
      const pool = data.acidPools[i];
      const fade = Math.min(1, pool.life / 1.2);
      ctx.save();
      ctx.globalAlpha = 0.58 * fade;
      const grad = ctx.createRadialGradient(pool.x, pool.y, 4, pool.x, pool.y, pool.radius);
      grad.addColorStop(0, '#84cc16');
      grad.addColorStop(0.65, '#4d7c0f');
      grad.addColorStop(1, 'rgba(77, 124, 15, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pool.x, pool.y, pool.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Pickups
    for (let i = 0; i < data.pickups.length; i++) {
      this.drawPickup(ctx, data.pickups[i], data.time);
    }

    // 5. Low obstacles (barriers, sandbags, rubble) drawn below actors
    for (let i = 0; i < this.map.obstacles.length; i++) {
      const o = this.map.obstacles[i];
      if (!o.blocksBullets) {
        this.drawObstacle(ctx, o, data.time);
      }
    }

    // 6. Burning barrels
    for (let i = 0; i < this.map.barrels.length; i++) {
      const b = this.map.barrels[i];
      const flicker = 0.85 + Math.sin(data.time * 13 + b.phase) * 0.15;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(b.x + 3, b.y + 4, b.radius + 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Fire core
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 0.68 * flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 0.36 * flicker, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Zombies (telegraphs, bodies, KO animations)
    for (let i = 0; i < data.zombies.length; i++) {
      this.drawZombie(ctx, data.zombies[i], data.time);
    }

    // 8. Player
    if (data.showPlayer) {
      this.drawPlayer(ctx, data.player);
    }

    // 9. Grenades in flight
    for (let i = 0; i < data.grenades.length; i++) {
      const g = data.grenades[i];
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.arc(g.x, g.y, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      ctx.arc(g.x, g.y - g.z, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ecfccb';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // 10. Projectiles
    for (let i = 0; i < data.projectiles.length; i++) {
      const p = data.projectiles[i];
      if (p.isAcid) {
        ctx.fillStyle = '#a3e635';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(163, 230, 53, 0.35)';
        ctx.beginPath();
        ctx.arc(p.prevX, p.prevY, p.radius * 1.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(p.prevX, p.prevY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
    }

    // 11. Tall obstacles (buildings & vehicles) casting depth
    for (let i = 0; i < this.map.obstacles.length; i++) {
      const o = this.map.obstacles[i];
      if (o.blocksBullets) {
        this.drawObstacle(ctx, o, data.time);
      }
    }

    // 12. Pooled particles
    const parts = data.particles.particles;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore(); // end world transform

    // 13. Atmospheric darkness + dynamic flashlight & fire lighting overlay
    this.renderLightingOverlay(ctx, viewW, viewH, camLeft, camTop, data);

    // 14. Floating damage / scrap texts (drawn crisp above lighting)
    ctx.save();
    ctx.translate(-camLeft, -camTop);
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    const texts = data.particles.texts;
    for (let i = 0; i < texts.length; i++) {
      const t = texts[i];
      if (!t.active) continue;
      const alpha = Math.min(1, t.life / (t.maxLife * 0.5));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#090a0b';
      ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();

    // 15. Subtle falling rain & ash weather streaks
    ctx.save();
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.25)';
    ctx.lineWidth = 1;
    const weather = data.particles.weather;
    for (let i = 0; i < weather.length; i++) {
      const w = weather[i];
      ctx.globalAlpha = w.alpha;
      ctx.beginPath();
      ctx.moveTo(w.x, w.y);
      ctx.lineTo(w.x - w.len * 0.22, w.y + w.len);
      ctx.stroke();
    }
    ctx.restore();

    // 16. Peripheral red damage vignette
    if (data.damageVignetteAlpha > 0.01) {
      const vig = ctx.createRadialGradient(
        viewW * 0.5,
        viewH * 0.5,
        viewH * 0.28,
        viewW * 0.5,
        viewH * 0.5,
        viewW * 0.72
      );
      vig.addColorStop(0, 'rgba(185, 28, 28, 0)');
      vig.addColorStop(1, `rgba(185, 28, 28, ${Math.min(0.65, data.damageVignetteAlpha)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // 17. Dynamic Tactical Reticle when playing
    if (data.isPlaying) {
      this.drawCrosshair(ctx, data.mouseScreenX, data.mouseScreenY, data.player);
    }

    ctx.restore();
  }

  private renderLightingOverlay(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    camLeft: number,
    camTop: number,
    data: RenderFrameData
  ): void {
    const lw = this.lightCanvas.width;
    const lh = this.lightCanvas.height;
    const sx = lw / Math.max(1, viewW);
    const sy = lh / Math.max(1, viewH);
    const lctx = this.lightCtx;

    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);
    lctx.fillStyle = 'rgba(8, 11, 15, 0.52)';
    lctx.fillRect(0, 0, lw, lh);

    // Cut out warm light circles using pre-baked radial sprite
    lctx.globalCompositeOperation = 'destination-out';

    const punchLight = (wx: number, wy: number, radius: number, strength: number) => {
      const lx = (wx - camLeft) * sx;
      const ly = (wy - camTop) * sy;
      const lr = radius * sx;
      if (lx + lr < 0 || lx - lr > lw || ly + lr < 0 || ly - lr > lh) return;
      lctx.globalAlpha = strength;
      lctx.drawImage(this.lightSprite, lx - lr, ly - lr, lr * 2, lr * 2);
    };

    // Burning barrels
    for (let i = 0; i < this.map.barrels.length; i++) {
      const b = this.map.barrels[i];
      const pulse = 1 + Math.sin(data.time * 10 + b.phase) * 0.06;
      punchLight(b.x, b.y, 215 * pulse, 0.94);
    }

    // Streetlamps
    for (let i = 0; i < this.map.lamps.length; i++) {
      const lamp = this.map.lamps[i];
      let strength = 0.78;
      if (lamp.broken) {
        const flick = Math.sin(data.time * lamp.flickerSpeed + lamp.phase);
        strength = flick > 0.35 ? 0.68 : 0.18;
      }
      punchLight(lamp.x, lamp.y, lamp.radius * 1.1, strength);
    }

    // Player ambient halo + tactical flashlight cone
    if (data.showPlayer) {
      punchLight(data.player.x, data.player.y, 145, 0.88);
      const px = (data.player.x - camLeft) * sx;
      const py = (data.player.y - camTop) * sy;
      const coneLen = 390 * sx;
      const halfSpread = 0.38;
      lctx.globalAlpha = 0.92;
      lctx.save();
      lctx.beginPath();
      lctx.moveTo(px, py);
      lctx.arc(px, py, coneLen, data.player.aimAngle - halfSpread, data.player.aimAngle + halfSpread);
      lctx.closePath();
      lctx.clip();
      lctx.drawImage(this.lightSprite, px - coneLen, py - coneLen, coneLen * 2, coneLen * 2);
      lctx.restore();

      if (data.player.muzzleFlashTimer > 0) {
        punchLight(
          data.player.x + Math.cos(data.player.aimAngle) * 26,
          data.player.y + Math.sin(data.player.aimAngle) * 26,
          175,
          0.95
        );
      }
    }

    lctx.globalAlpha = 1;
    ctx.drawImage(this.lightCanvas, 0, 0, viewW, viewH);

    // Subtle warm glow around burning barrels
    for (let i = 0; i < this.map.barrels.length; i++) {
      const b = this.map.barrels[i];
      const bx = b.x - camLeft;
      const by = b.y - camTop;
      if (bx < -140 || bx > viewW + 140 || by < -140 || by > viewH + 140) continue;
      ctx.drawImage(this.barrelGlowSprite, bx - 95, by - 95, 190, 190);
    }
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, o: Obstacle, time: number): void {
    ctx.save();
    if (o.kind === 'building') {
      // Drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(o.x + 8, o.y + 10, o.w, o.h);
      // Concrete roof
      ctx.fillStyle = '#14171a';
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeStyle = '#2d333b';
      ctx.lineWidth = 3;
      ctx.strokeRect(o.x, o.y, o.w, o.h);
      // Inner parapet & rooftop HVAC detail
      ctx.strokeStyle = '#1f242a';
      ctx.lineWidth = 2;
      ctx.strokeRect(o.x + 12, o.y + 12, o.w - 24, o.h - 24);
      ctx.fillStyle = '#22272e';
      ctx.fillRect(o.x + 26, o.y + 26, 46, 36);
      ctx.strokeStyle = '#30363d';
      ctx.strokeRect(o.x + 26, o.y + 26, 46, 36);
    } else if (o.kind === 'monument') {
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.fillRect(o.x + 6, o.y + 8, o.w, o.h);
      ctx.fillStyle = '#252a30';
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3;
      ctx.strokeRect(o.x, o.y, o.w, o.h);
      ctx.fillStyle = '#181c20';
      ctx.fillRect(o.x + 22, o.y + 22, o.w - 44, o.h - 44);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(o.x + o.w * 0.5 - 6, o.y + 34, 12, o.h - 68);
      ctx.fillRect(o.x + 34, o.y + o.h * 0.5 - 6, o.w - 68, 12);
    } else if (o.kind === 'truck_trailer') {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(o.x + 6, o.y + 8, o.w, o.h);
      // Trailer box
      ctx.fillStyle = o.color || '#334155';
      ctx.fillRect(o.x, o.y, o.w * 0.78, o.h);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(o.x, o.y, o.w * 0.78, o.h);
      // Ribbing lines
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1.5;
      for (let rx = o.x + 18; rx < o.x + o.w * 0.75; rx += 22) {
        ctx.beginPath();
        ctx.moveTo(rx, o.y + 4);
        ctx.lineTo(rx, o.y + o.h - 4);
        ctx.stroke();
      }
      // Cab
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(o.x + o.w * 0.8, o.y + 4, o.w * 0.2, o.h - 8);
      ctx.strokeStyle = '#0f172a';
      ctx.strokeRect(o.x + o.w * 0.8, o.y + 4, o.w * 0.2, o.h - 8);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(o.x + o.w * 0.88, o.y + 10, 10, o.h - 20);
    } else if (o.kind.startsWith('car_') || o.kind === 'van_military') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(o.x + 4, o.y + 6, o.w, o.h);

      ctx.fillStyle = o.color || '#334155';
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(o.x, o.y, o.w, o.h);

      // Windshield & cabin roof
      const horiz = o.w >= o.h;
      ctx.fillStyle = '#0f172a';
      if (horiz) {
        ctx.fillRect(o.x + o.w * 0.22, o.y + 5, o.w * 0.54, o.h - 10);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(o.x + o.w * 0.3, o.y + 8, o.w * 0.36, o.h - 16);
      } else {
        ctx.fillRect(o.x + 5, o.y + o.h * 0.22, o.w - 10, o.h * 0.54);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(o.x + 8, o.y + o.h * 0.3, o.w - 16, o.h * 0.36);
      }

      if (o.kind === 'car_police') {
        const strobe = Math.sin(time * 9) > 0;
        ctx.fillStyle = strobe ? '#ef4444' : '#3b82f6';
        ctx.fillRect(o.x + o.w * 0.45, o.y + o.h * 0.32, 8, o.h * 0.36);
      } else if (o.kind === 'car_ambulance') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(o.x + o.w * 0.34, o.y + o.h * 0.42, 16, 6);
        ctx.fillRect(o.x + o.w * 0.34 + 5, o.y + o.h * 0.42 - 5, 6, 16);
        const strobe = Math.sin(time * 8) > 0;
        ctx.fillStyle = strobe ? '#ef4444' : '#f8fafc';
        ctx.fillRect(o.x + o.w * 0.68, o.y + 6, 6, o.h - 12);
      } else if (o.kind === 'car_taxi') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(o.x + o.w * 0.46, o.y + o.h * 0.36, 7, o.h * 0.28);
      }
    } else if (o.kind === 'barrier') {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(o.x + 2, o.y + 4, o.w, o.h);
      ctx.fillStyle = '#4b5563';
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.fillStyle = '#d97706';
      for (let sx = o.x + 12; sx < o.x + o.w - 16; sx += 36) {
        ctx.fillRect(sx, o.y + 2, 14, o.h - 4);
      }
    } else if (o.kind === 'sandbags') {
      ctx.fillStyle = '#786c52';
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeStyle = '#443c2c';
      ctx.lineWidth = 2;
      ctx.strokeRect(o.x, o.y, o.w, o.h);
      for (let sy = o.y + 12; sy < o.y + o.h; sy += 16) {
        ctx.beginPath();
        ctx.moveTo(o.x, sy);
        ctx.lineTo(o.x + o.w, sy);
        ctx.stroke();
      }
    } else if (o.kind === 'rubble') {
      ctx.fillStyle = '#2b3036';
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.fillStyle = '#3c424a';
      ctx.fillRect(o.x + 8, o.y + 8, 22, 16);
      ctx.fillRect(o.x + 38, o.y + 20, 28, 20);
      ctx.fillStyle = '#1b1f23';
      ctx.fillRect(o.x + 18, o.y + 32, 18, 18);
    }
    ctx.restore();
  }

  private drawPickup(ctx: CanvasRenderingContext2D, p: Pickup, time: number): void {
    const bob = Math.sin(time * 4.5 + p.bobPhase) * 2.5;
    ctx.save();
    ctx.translate(p.x, p.y + bob);

    if (p.kind === 'scrap') {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'medkit') {
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.fillRect(-9, -8, 18, 16);
      ctx.strokeRect(-9, -8, 18, 16);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-2.5, -5.5, 5, 11);
      ctx.fillRect(-5.5, -2.5, 11, 5);
    } else if (p.kind === 'ammo') {
      ctx.fillStyle = '#4d5d42';
      ctx.strokeStyle = '#141a11';
      ctx.lineWidth = 2;
      ctx.fillRect(-10, -7, 20, 14);
      ctx.strokeRect(-10, -7, 20, 14);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(-6, -3, 3, 6);
      ctx.fillRect(-1.5, -3, 3, 6);
      ctx.fillRect(3, -3, 3, 6);
    } else if (p.kind === 'grenade') {
      ctx.fillStyle = '#65a30d';
      ctx.strokeStyle = '#1a2e05';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 1, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(-3, -8, 6, 3);
    }
    ctx.restore();
  }

  private drawZombie(ctx: CanvasRenderingContext2D, z: Zombie, time: number): void {
    ctx.save();

    // Attack telegraphs drawn under zombie
    if (z.state === 'telegraph') {
      if (z.type === 'brute') {
        // Red charger aim line + ground stomp ring
        ctx.save();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(z.x, z.y);
        ctx.lineTo(z.x + z.chargeDirX * 260, z.y + z.chargeDirY * 260);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius + 10 + Math.sin(time * 24) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (z.type === 'exploder') {
        // Pulsing blast radius ring
        const pulse = 0.5 + 0.5 * Math.sin(time * 28);
        ctx.save();
        ctx.strokeStyle = `rgba(249, 115, 22, ${0.45 + pulse * 0.45})`;
        ctx.fillStyle = `rgba(234, 88, 12, ${0.12 + pulse * 0.14})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(z.x, z.y, 115, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (z.type === 'howler') {
        // Expanding sonic scream ring
        const ringR = z.radius + ((1 - Math.max(0, z.stateTimer / 0.7)) * 180);
        ctx.save();
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.78)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(z.x, z.y, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (z.type === 'spitter') {
        ctx.save();
        ctx.strokeStyle = 'rgba(132, 204, 22, 0.75)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius + 8 + Math.sin(time * 22) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Subtle enraged aura if boosted by Howler
    if (z.enragedTimer > 0 && z.state !== 'ko') {
      ctx.save();
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.translate(z.x, z.y);

    if (z.state === 'ko') {
      const p = 1 - Math.max(0, z.koTimer / Math.max(0.01, z.koDuration));
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.scale(1 + p * 0.12, 1 - p * 0.25);
    }

    ctx.rotate(z.angle);

    // Drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.arc(2, 3, z.radius, 0, Math.PI * 2);
    ctx.fill();

    const sway = Math.sin(z.walkPhase) * 3.5;

    let bodyColor = '#4b634e';
    let shoulderColor = '#364538';
    let headColor = '#6b826d';
    if (z.type === 'runner') {
      bodyColor = '#882929';
      shoulderColor = '#5e1a1a';
      headColor = '#b44343';
    } else if (z.type === 'spitter') {
      bodyColor = '#4d7c0f';
      shoulderColor = '#365314';
      headColor = '#a3e635';
    } else if (z.type === 'brute') {
      bodyColor = '#334155';
      shoulderColor = '#1e293b';
      headColor = '#64748b';
    } else if (z.type === 'exploder') {
      bodyColor = '#c2410c';
      shoulderColor = '#7c2d12';
      headColor = '#fb923c';
    } else if (z.type === 'stalker') {
      bodyColor = '#27272a';
      shoulderColor = '#18181b';
      headColor = '#a1a1aa';
    } else if (z.type === 'howler') {
      bodyColor = '#6b21a8';
      shoulderColor = '#4c1d95';
      headColor = '#c084fc';
    }

    if (z.hitFlashTimer > 0) {
      bodyColor = '#f8fafc';
      shoulderColor = '#e2e8f0';
      headColor = '#ffffff';
    }

    // Outstretched arms
    ctx.fillStyle = headColor;
    ctx.strokeStyle = '#090a0b';
    ctx.lineWidth = 1.8;
    const reach = z.state === 'attack' ? z.radius * 1.15 : z.radius * 0.85;
    ctx.fillRect(4, -z.radius * 0.72 + sway * 0.4, reach, 5);
    ctx.strokeRect(4, -z.radius * 0.72 + sway * 0.4, reach, 5);
    ctx.fillRect(4, z.radius * 0.72 - 5 - sway * 0.4, reach, 5);
    ctx.strokeRect(4, z.radius * 0.72 - 5 - sway * 0.4, reach, 5);

    // Torso / Shoulders
    ctx.fillStyle = shoulderColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, z.radius * 0.72, z.radius * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner torso detail
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.arc(0, 0, z.radius * 0.62, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = headColor;
    ctx.beginPath();
    ctx.arc(2, sway * 0.15, z.radius * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Type-specific silhouettes & accents
    if (z.type === 'brute' && z.hitFlashTimer <= 0) {
      ctx.fillStyle = z.state === 'telegraph' || z.state === 'attack' ? '#ef4444' : '#cbd5e1';
      ctx.fillRect(z.radius * 0.28, -5, 4, 10);
    } else if (z.type === 'spitter' && z.hitFlashTimer <= 0) {
      ctx.fillStyle = '#d9f99d';
      ctx.beginPath();
      ctx.arc(z.radius * 0.35, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (z.type === 'exploder' && z.hitFlashTimer <= 0) {
      const glow = 0.7 + 0.3 * Math.sin(time * 16);
      ctx.fillStyle = `rgba(253, 224, 71, ${glow})`;
      ctx.beginPath();
      ctx.arc(-3, -5, 4.5, 0, Math.PI * 2);
      ctx.arc(-4, 5, 3.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (z.type === 'stalker' && z.hitFlashTimer <= 0) {
      ctx.fillStyle = '#e4e4e7';
      ctx.beginPath();
      ctx.arc(z.radius * 0.32, -2.5, 1.6, 0, Math.PI * 2);
      ctx.arc(z.radius * 0.32, 2.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (z.type === 'howler' && z.hitFlashTimer <= 0) {
      ctx.fillStyle = '#f0abfc';
      ctx.beginPath();
      ctx.arc(z.radius * 0.28, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Damage HP bar above damaged special zombies
    if (z.state !== 'ko' && z.hp < z.maxHp) {
      const barW = z.type === 'brute' ? 38 : z.type === 'exploder' ? 30 : 24;
      const ratio = Math.max(0, z.hp / z.maxHp);
      ctx.fillStyle = 'rgba(9, 11, 12, 0.85)';
      ctx.fillRect(z.x - barW * 0.5, z.y - z.radius - 10, barW, 4);
      ctx.fillStyle =
        z.type === 'spitter'
          ? '#84cc16'
          : z.type === 'exploder'
          ? '#f97316'
          : z.type === 'howler'
          ? '#c084fc'
          : '#ef4444';
      ctx.fillRect(z.x - barW * 0.5, z.y - z.radius - 10, barW * ratio, 4);
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, p: PlayerState): void {
    ctx.save();
    ctx.translate(p.x, p.y);

    // Subtle dash ghost ring
    if (p.dashTimer > 0) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.rotate(p.aimAngle);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(2, 3, p.radius, 0, Math.PI * 2);
    ctx.fill();

    const bob = Math.sin(p.walkDistance * 0.14) * 1.5;
    const recoil = p.recoilOffset;

    // Shoulders / Tactical Jacket
    ctx.fillStyle = p.hitFlashTimer > 0 ? '#fca5a5' : '#334155';
    ctx.strokeStyle = '#090a0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-1, bob, p.radius * 0.7, p.radius * 0.94, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Weapon barrel & arms
    const wLen =
      p.activeWeapon === 'pistol'
        ? 18
        : p.activeWeapon === 'smg'
        ? 23
        : p.activeWeapon === 'shotgun'
        ? 28
        : 32;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(6 - recoil, 2, wLen, 5);
    ctx.strokeRect(6 - recoil, 2, wLen, 5);

    // Forearm grip
    ctx.fillStyle = '#475569';
    ctx.fillRect(2, -7, 11, 5);
    ctx.fillRect(2, 3, 12, 5);

    // Helmet / Head
    ctx.fillStyle = p.hitFlashTimer > 0 ? '#ffffff' : '#64748b';
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 0.54, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Headlamp accent
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(p.radius * 0.42, -3, 3, 6);

    // Muzzle flash
    if (p.muzzleFlashTimer > 0) {
      const mx = 8 + wLen - recoil;
      const my = 4.5;
      ctx.fillStyle = WEAPONS[p.activeWeapon].tracerColor;
      ctx.beginPath();
      ctx.moveTo(mx, my - 4);
      ctx.lineTo(mx + 14, my);
      ctx.lineTo(mx, my + 4);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();

    // Gaze-routed reload ring directly above/around survivor
    if (p.isReloading) {
      const def = WEAPONS[p.activeWeapon];
      const total = def.reloadDuration / p.reloadSpeedMult;
      const prog = Math.min(1, 1 - p.reloadTimer / Math.max(0.01, total));
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 9, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawCrosshair(ctx: CanvasRenderingContext2D, mx: number, my: number, p: PlayerState): void {
    const spread = 6 + p.recoilOffset * 1.4;
    ctx.save();
    ctx.translate(mx, my);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.9)';
    ctx.lineWidth = 1.8;

    const arm = 7;
    ctx.beginPath();
    ctx.moveTo(-spread - arm, 0);
    ctx.lineTo(-spread, 0);
    ctx.moveTo(spread, 0);
    ctx.lineTo(spread + arm, 0);
    ctx.moveTo(0, -spread - arm);
    ctx.lineTo(0, -spread);
    ctx.moveTo(0, spread);
    ctx.lineTo(0, spread + arm);
    ctx.stroke();

    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
