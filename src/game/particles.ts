export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  drag: number;
  glow: boolean;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

export interface WeatherDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

const MAX_PARTICLES = 420;
const MAX_FLOATING_TEXTS = 40;
const MAX_WEATHER = 90;

export class ParticlePool {
  public readonly particles: Particle[];
  public readonly texts: FloatingText[];
  public readonly weather: WeatherDrop[];
  private pCursor = 0;
  private tCursor = 0;

  constructor() {
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      life: 0,
      maxLife: 1,
      color: '#ffffff',
      drag: 0.92,
      glow: false,
    }));

    this.texts = Array.from({ length: MAX_FLOATING_TEXTS }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -32,
      life: 0,
      maxLife: 0.8,
      text: '',
      color: '#ffffff',
    }));

    this.weather = Array.from({ length: MAX_WEATHER }, () => ({
      x: Math.random() * 1600,
      y: Math.random() * 1000,
      len: 10 + Math.random() * 14,
      speed: 420 + Math.random() * 240,
      alpha: 0.07 + Math.random() * 0.1,
    }));
  }

  public clear(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) this.particles[i].active = false;
    for (let i = 0; i < MAX_FLOATING_TEXTS; i++) this.texts[i].active = false;
  }

  public spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    drag = 0.9,
    glow = false
  ): void {
    const p = this.particles[this.pCursor];
    this.pCursor = (this.pCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color = color;
    p.drag = drag;
    p.glow = glow;
  }

  public burstBlood(x: number, y: number, dirX: number, dirY: number, count: number): void {
    const baseAngle = Math.atan2(dirY, dirX);
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 1.4;
      const spd = 70 + Math.random() * 220;
      const a = baseAngle + spread;
      const shade = i % 3 === 0 ? '#7f1d1d' : i % 2 === 0 ? '#b91c1c' : '#dc2626';
      this.spawn(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 2 + Math.random() * 3.5, 0.25 + Math.random() * 0.35, shade, 0.87, false);
    }
  }

  public burstSparks(x: number, y: number, dirX: number, dirY: number, count: number, color = '#fbbf24'): void {
    const baseAngle = Math.atan2(dirY, dirX);
    for (let i = 0; i < count; i++) {
      const a = baseAngle + (Math.random() - 0.5) * 1.8;
      const spd = 120 + Math.random() * 260;
      this.spawn(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 1.5 + Math.random() * 2, 0.16 + Math.random() * 0.22, color, 0.9, true);
    }
  }

  public burstExplosion(x: number, y: number): void {
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 340;
      const color = i % 3 === 0 ? '#fef08a' : i % 2 === 0 ? '#f97316' : '#dc2626';
      this.spawn(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 3 + Math.random() * 5, 0.28 + Math.random() * 0.4, color, 0.88, true);
    }
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 90;
      this.spawn(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 7 + Math.random() * 8, 0.5 + Math.random() * 0.5, '#374151', 0.93, false);
    }
  }

  public spawnText(x: number, y: number, text: string, color: string): void {
    const t = this.texts[this.tCursor];
    this.tCursor = (this.tCursor + 1) % MAX_FLOATING_TEXTS;
    t.active = true;
    t.x = x;
    t.y = y;
    t.vy = -34;
    t.life = 0.85;
    t.maxLife = 0.85;
    t.text = text;
    t.color = color;
  }

  public update(dt: number, viewW: number, viewH: number): void {
    const dragStep = dt * 60;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      const d = Math.pow(p.drag, dragStep);
      p.vx *= d;
      p.vy *= d;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = 0; i < MAX_FLOATING_TEXTS; i++) {
      const t = this.texts[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
    }

    for (let i = 0; i < MAX_WEATHER; i++) {
      const w = this.weather[i];
      w.x -= w.speed * 0.22 * dt;
      w.y += w.speed * dt;
      if (w.y > viewH + 20) {
        w.y = -20;
        w.x = Math.random() * (viewW + 200);
      }
      if (w.x < -40) {
        w.x = viewW + 20;
      }
    }
  }
}
