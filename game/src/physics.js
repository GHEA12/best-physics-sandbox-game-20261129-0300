// The physics: a verlet particle engine. Every part is one or more particles
// joined by distance constraints; structures are constraint networks, so a
// tower built of crates and planks can stand, lean, sag and come apart, and a
// bridge can bow under a rolling ball. No library, just the loop below.
//
// A particle remembers where it was last step; velocity is implied by the
// difference, which makes dragging, flinging and resting contact all fall out
// of the same few lines. Constraints are relaxed several times per step, and
// collisions are resolved against the ground, the walls, static platforms,
// other particles and the capsule segments planks and beams are drawn as.
import { FIELD, PHYSICS, SOLVER_PASSES, STEP, SUBSTEPS } from './config.js';

let nextParticleId = 1;
let nextConstraintId = 1;

/** One point of mass. `pinned` particles never move: anchors and cliff tops. */
export function makeParticle(x, y, opts = {}) {
  return {
    id: nextParticleId++,
    x,
    y,
    px: x - (opts.vx ?? 0) * STEP,
    py: y - (opts.vy ?? 0) * STEP,
    radius: opts.radius ?? 6,
    mass: opts.mass ?? 1,
    pinned: opts.pinned ?? false,
    bounce: opts.bounce ?? 0.35,
    friction: opts.friction ?? 0.4,
    // Particles flagged `free` belong to no body: a lone ball, a wheel.
    free: opts.free ?? false,
    // Which part this particle belongs to, for grabbing, erasing and scoring.
    part: opts.part ?? null,
    // Last impact speed, read by the renderer for dust and thuds.
    impact: 0,
  };
}

/** A distance constraint between two particles: a stick, a rope link, a spring. */
export function makeConstraint(a, b, opts = {}) {
  return {
    id: nextConstraintId++,
    a,
    b,
    rest: opts.rest ?? Math.hypot(b.x - a.x, b.y - a.y),
    stiffness: opts.stiffness ?? 1,
    // Springs pull toward rest length but stretch; sticks hold it exactly.
    spring: opts.spring ?? false,
    // A constraint that may snap when overstretched (ropes, springs).
    breakable: opts.breakable ?? false,
    part: opts.part ?? null,
    broken: false,
  };
}

export class Engine {
  constructor() {
    this.particles = [];
    this.constraints = [];
    // Static axis-aligned platforms the world stands on: {x, y, w, h}.
    this.platforms = [];
    // Goal zones the world watches: {x, y, w, h, kind, done}.
    this.zones = [];
    this.gravity = PHYSICS.gravity;
    this.wind = 0;
    this.paused = false;
    this.time = 0;
    this.dt = STEP;
    // Events the world drains each step: {type, x, y, speed, part}.
    this.events = [];
  }

  clear() {
    this.particles.length = 0;
    this.constraints.length = 0;
    this.platforms.length = 0;
    this.zones.length = 0;
    this.events.length = 0;
    this.time = 0;
  }

  addParticle(p) {
    this.particles.push(p);
    return p;
  }

  addConstraint(c) {
    this.constraints.push(c);
    return c;
  }

  addPlatform(x, y, w, h) {
    const platform = { x, y, w, h };
    this.platforms.push(platform);
    return platform;
  }

  addZone(x, y, w, h, kind) {
    const zone = { x, y, w, h, kind, done: false };
    this.zones.push(zone);
    return zone;
  }

  /** Every particle of a part, for grabbing and erasing. */
  partParticles(part) {
    return this.particles.filter((p) => p.part === part);
  }

  /** Every constraint of a part. */
  partConstraints(part) {
    return this.constraints.filter((c) => c.part === part);
  }

  /** Remove a whole part: its particles and its constraints. */
  removePart(part) {
    this.particles = this.particles.filter((p) => p.part !== part);
    this.constraints = this.constraints.filter((c) => c.part !== part);
  }

  /** The particle nearest a point, within `maxDist`, if any. */
  nearestParticle(x, y, maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (const p of this.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) {
        best = p;
        bestDist = d;
      }
    }
    return best;
  }

  /** The part whose nearest particle is closest to a point, within `maxDist`. */
  nearestPart(x, y, maxDist) {
    const p = this.nearestParticle(x, y, maxDist);
    return p ? p.part : null;
  }

  /** A radial blast: fling every particle inside the radius away from the centre. */
  explode(x, y) {
    const { blastRadius, blastSpeed } = PHYSICS;
    this.events.push({ type: 'blast', x, y, speed: blastSpeed });
    for (const p of this.particles) {
      if (p.pinned) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d > blastRadius || d < 0.001) continue;
      const falloff = 1 - d / blastRadius;
      const speed = blastSpeed * falloff + 260;
      const nx = dx / d;
      const ny = dy / d;
      // Verlet velocity is stored as the gap to the previous position, over
      // the current substep.
      p.px = p.x - nx * speed * this.dt;
      p.py = p.y - ny * speed * this.dt;
    }
    // Overstretched constraints near the blast snap.
    for (const c of this.constraints) {
      if (c.breakable) {
        const d = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y);
        const midX = (c.a.x + c.b.x) / 2;
        const midY = (c.a.y + c.b.y) / 2;
        if (Math.hypot(midX - x, midY - y) < blastRadius && d > c.rest * 1.25) c.broken = true;
      }
    }
    this.constraints = this.constraints.filter((c) => !c.broken);
  }

  /** One fixed step of the simulation, run as SUBSTEPS smaller substeps. */
  step() {
    if (this.paused) return;
    for (let s = 0; s < SUBSTEPS; s++) this.substep(STEP / SUBSTEPS);
  }

  substep(dt) {
    this.time += dt;
    this.dt = dt;
    const g = this.gravity;
    const wind = this.wind;

    for (const p of this.particles) {
      if (p.pinned) continue;
      let vx = (p.x - p.px) * PHYSICS.airDrag;
      let vy = (p.y - p.py) * PHYSICS.airDrag;
      // Quiet damping: a SUPPORTED particle creeping slower than 60 px/s
      // loses half its velocity each substep. Resting stacks sit still
      // instead of walking over on a slow tilt, and a ball rolling to a
      // stop stops instead of creeping forever. It only applies while the
      // particle is supported from below (collide() sets that flag): a
      // part falling through the air is never damped, so it accelerates
      // as it should. (Damping every contact, not just support, was
      // tried: it softens the crates' restoring push and the tower
      // sags and falls on its own, so support-only it is.)
      if (p.supported) {
        const slow = Math.hypot(vx, vy) / dt;
        if (slow < 60) {
          vx *= 0.5;
          vy *= 0.5;
        }
      }
      p.px = p.x;
      p.py = p.y;
      p.x += vx + wind * dt * dt;
      p.y += vy + g * dt * dt;
      // Clamp wild speeds so one bad frame cannot launch the yard.
      const nx = p.x - p.px;
      const ny = p.y - p.py;
      const speed = Math.hypot(nx, ny) / dt;
      if (speed > PHYSICS.maxSpeed) {
        const s = (PHYSICS.maxSpeed * dt) / Math.hypot(nx, ny);
        p.x = p.px + nx * s;
        p.y = p.py + ny * s;
      }
    }

    // Fresh support flags for this substep's contacts.
    for (const p of this.particles) p.supported = false;

    for (let pass = 0; pass < SOLVER_PASSES; pass++) {
      this.solveConstraints();
      this.collide();
    }

    this.checkZones();
  }

  solveConstraints() {
    for (const c of this.constraints) {
      if (c.broken) continue;
      const { a, b } = c;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.0001) continue;
      if (c.breakable && dist > c.rest * PHYSICS.breakStretch) {
        c.broken = true;
        continue;
      }
      const diff = (dist - c.rest) / dist;
      // A spring only pulls part of the way each pass: it stretches and bounces.
      const k = c.spring ? c.stiffness * 0.18 : c.stiffness;
      const wa = a.pinned ? 0 : 1 / a.mass;
      const wb = b.pinned ? 0 : 1 / b.mass;
      const wsum = wa + wb;
      if (wsum === 0) continue;
      const fa = (wa / wsum) * k;
      const fb = (wb / wsum) * k;
      a.x += dx * diff * fa;
      a.y += dy * diff * fa;
      b.x -= dx * diff * fb;
      b.y -= dy * diff * fb;
    }
    if (this.constraints.some((c) => c.broken)) {
      this.constraints = this.constraints.filter((c) => !c.broken);
    }
  }

  collide() {
    const groundY = FIELD.groundY;
    for (const p of this.particles) {
      p.impact = 0;
      if (p.pinned) continue;
      // Walls and ceiling.
      if (p.x < p.radius) {
        this.pushOut(p, p.radius - p.x, 0);
        this.bounceOff(p, 1, 0);
      } else if (p.x > FIELD.width - p.radius) {
        this.pushOut(p, FIELD.width - p.radius - p.x, 0);
        this.bounceOff(p, -1, 0);
      }
      if (p.y < p.radius) {
        this.pushOut(p, 0, p.radius - p.y);
        this.bounceOff(p, 0, 1);
      }
      // The ground.
      if (p.y + p.radius > groundY) {
        this.pushOut(p, 0, groundY - p.radius - p.y);
        p.supported = true;
        this.bounceOff(p, 0, -1);
      }
      // Static platforms: push out of the shallowest side.
      for (const pl of this.platforms) {
        const cx = Math.max(pl.x, Math.min(p.x, pl.x + pl.w));
        const cy = Math.max(pl.y, Math.min(p.y, pl.y + pl.h));
        const dx = p.x - cx;
        const dy = p.y - cy;
        const d = Math.hypot(dx, dy);
        if (d >= p.radius) continue;
        if (d < 0.0001) {
          this.pushOut(p, 0, pl.y - p.radius - p.y);
          p.supported = true;
          this.bounceOff(p, 0, -1);
          continue;
        }
        const nx = dx / d;
        const ny = dy / d;
        const push = p.radius - d;
        this.pushOut(p, nx * push, ny * push);
        if (ny < -0.3) p.supported = true;
        this.bounceOff(p, nx, ny);
      }
    }

    // Particle against particle: separate overlapping circles, trading a
    // little velocity so a pile settles instead of jittering forever.
    const ps = this.particles;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (a.part === b.part && !a.free && !b.free) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 < 0.000001) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const overlap = (min - d) / 2;
        const wa = a.pinned ? 0 : 1 / a.mass;
        const wb = b.pinned ? 0 : 1 / b.mass;
        const wsum = wa + wb;
        if (wsum === 0) continue;
        const pushA = overlap * (wa / wsum) * 2;
        const pushB = overlap * (wb / wsum) * 2;
        this.pushOut(a, -nx * pushA, -ny * pushA);
        this.pushOut(b, nx * pushB, ny * pushB);
        // The upper particle of the pair rests on the lower one.
        if (ny > 0.3) a.supported = true;
        else if (ny < -0.3) b.supported = true;
        // And a proper impulse, so two balls that meet bounce instead of
        // grinding through each other: the relative velocity along the
        // normal is reflected with the pair's restitution, by shifting the
        // previous positions (which is how a verlet velocity changes).
        const rvx = (b.x - b.px) - (a.x - a.px);
        const rvy = (b.y - b.py) - (a.y - a.py);
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const speed = -vn / this.dt;
          a.impact = Math.max(a.impact, speed);
          b.impact = Math.max(b.impact, speed);
          if (speed > PHYSICS.thudSpeed) {
            this.events.push({ type: 'thud', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, speed });
          }
          const restitution = Math.min(a.bounce, b.bounce);
          const jimp = (-(1 + restitution) * vn) / wsum;
          // A verlet velocity is (x - px) per substep, so a velocity change
          // of jimp per substep shifts the previous position by jimp.
          a.px += nx * jimp * wa;
          a.py += ny * jimp * wa;
          b.px -= nx * jimp * wb;
          b.py -= ny * jimp * wb;
        }
      }
    }

    // Particles against plank and beam capsules: each stiff constraint is a
    // segment with a thickness, and other particles rest and roll on it.
    for (const c of this.constraints) {
      if (c.spring || c.broken) continue;
      const thick = c.thickness ?? 0;
      if (thick <= 0) continue;
      for (const p of this.particles) {
        if (p.pinned || p === c.a || p === c.b) continue;
        if (p.part === c.part) continue;
        const ax = c.a.x;
        const ay = c.a.y;
        const bx = c.b.x;
        const by = c.b.y;
        const abx = bx - ax;
        const aby = by - ay;
        const len2 = abx * abx + aby * aby;
        if (len2 < 0.0001) continue;
        let t = ((p.x - ax) * abx + (p.y - ay) * aby) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = ax + abx * t;
        const cy = ay + aby * t;
        const dx = p.x - cx;
        const dy = p.y - cy;
        const min = p.radius + thick;
        const d = Math.hypot(dx, dy);
        if (d >= min || d < 0.0001) continue;
        const nx = dx / d;
        const ny = dy / d;
        this.pushOut(p, nx * (min - d), ny * (min - d));
        if (ny < -0.3) p.supported = true;
        this.bounceOff(p, nx, ny);
      }
    }
  }

  /**
   * Move a particle out of a penetration by (dx, dy), shifting its previous
   * position by the same amount: the push itself must not become velocity.
   * Without this, a resting contact gains speed every solver pass — a stack
   * of crates pumps itself apart within a second, which is exactly what a
   * naive push does. The bounce is applied separately, from the velocity
   * the particle had before the push, by bounceOff.
   */
  pushOut(p, dx, dy) {
    p.x += dx;
    p.y += dy;
    p.px += dx;
    p.py += dy;
  }

  /** Reflect a particle's implied velocity off a surface normal, with bounce and friction. */
  bounceOff(p, nx, ny) {
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    const into = vx * nx + vy * ny;
    if (into >= 0) return;
    const speed = Math.hypot(vx, vy) / this.dt;
    p.impact = Math.max(p.impact, speed);
    const bounce = p.bounce;
    // Normal component reverses, scaled by bounce; tangential loses friction.
    const rx = vx - (1 + bounce) * into * nx;
    const ry = vy - (1 + bounce) * into * ny;
    const tx = -ny;
    const ty = nx;
    const tang = rx * tx + ry * ty;
    const keep = 1 - p.friction * 0.25;
    p.px = p.x - (rx - tang * tx + tang * tx * keep);
    p.py = p.y - (ry - tang * ty + tang * ty * keep);
    if (speed > PHYSICS.thudSpeed) {
      this.events.push({ type: 'thud', x: p.x, y: p.y, speed });
    }
  }

  /** A free particle inside a goal zone marks the zone done and reports it. */
  checkZones() {
    for (const zone of this.zones) {
      if (zone.done) continue;
      for (const p of this.particles) {
        if (!p.free || p.pinned) continue;
        if (p.x > zone.x && p.x < zone.x + zone.w && p.y > zone.y && p.y < zone.y + zone.h) {
          zone.done = true;
          this.events.push({ type: 'zone', kind: zone.kind, x: p.x, y: p.y, speed: 0, part: p.part });
          break;
        }
      }
    }
  }
}
