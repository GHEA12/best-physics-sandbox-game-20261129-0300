// Part factories: each build-toolbar tool becomes a little assembly of
// particles and constraints in the engine. A part is the unit the player
// grabs, erases and scores with; the engine only ever sees its particles.
import { PART } from './config.js';
import { makeConstraint, makeParticle } from './physics.js';

let nextPartId = 1;

function basePart(kind, label) {
  return { id: nextPartId++, kind, label, born: 0, golden: false, scored: false };
}

/** A bouncy ball: one free particle with a springy bounce. */
export function makeBall(engine, x, y, opts = {}) {
  const part = basePart('ball', opts.label ?? 'Ball');
  const radius = opts.radius ?? PART.ballRadius;
  const p = makeParticle(x, y, {
    radius,
    mass: opts.mass ?? 1,
    bounce: opts.bounce ?? 0.72,
    friction: 0.25,
    free: true,
    part,
  });
  engine.addParticle(p);
  part.particles = [p];
  part.constraints = [];
  part.center = () => p;
  return part;
}

/** A heavy wrecking ball: big, dense, barely bounces, knocks things over. */
export function makeHeavy(engine, x, y) {
  const part = makeBall(engine, x, y, {
    radius: PART.heavyRadius,
    mass: 6,
    bounce: 0.15,
    label: 'Wrecker',
  });
  part.kind = 'heavy';
  return part;
}

/** A wheel: a free particle that rolls, with a little less bounce than a ball. */
export function makeWheel(engine, x, y) {
  const part = makeBall(engine, x, y, {
    radius: PART.wheelRadius,
    mass: 2,
    bounce: 0.4,
    label: 'Wheel',
  });
  part.kind = 'wheel';
  // Wheels keep their spin visually; the renderer reads the roll angle.
  part.roll = 0;
  return part;
}

/**
 * A crate: four corner particles in a square, held by four edges and two
 * diagonals, so it keeps its shape until a hard hit stretches it apart.
 */
export function makeCrate(engine, x, y, opts = {}) {
  const part = basePart('crate', opts.label ?? 'Crate');
  part.golden = opts.golden ?? false;
  const half = (opts.size ?? PART.crateSize) / 2;
  const corners = [
    makeParticle(x - half, y - half, { radius: 5, mass: 1.4, bounce: 0.2, friction: 0.6, part }),
    makeParticle(x + half, y - half, { radius: 5, mass: 1.4, bounce: 0.2, friction: 0.6, part }),
    makeParticle(x + half, y + half, { radius: 5, mass: 1.4, bounce: 0.2, friction: 0.6, part }),
    makeParticle(x - half, y + half, { radius: 5, mass: 1.4, bounce: 0.2, friction: 0.6, part }),
  ];
  for (const p of corners) engine.addParticle(p);
  const edges = [
    [0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3],
  ];
  // The four outer edges are capsules other parts rest on, so one crate can
  // sit on another's top edge; the diagonals are internal and stay thin.
  // The capsule's thickness equals the corner radius: at rest, two stacked
  // crates' corners sit exactly one interaction apart, so the corner
  // collision never fires on a standing stack (it has no velocity reset,
  // and a stack that keeps separating its corners pumps itself apart).
  const constraints = edges.map(([a, b], i) => {
    const c = makeConstraint(corners[a], corners[b], { stiffness: 1, part });
    if (i < 4) c.thickness = 5;
    engine.addConstraint(c);
    return c;
  });
  part.particles = corners;
  part.constraints = constraints;
  part.center = () => ({
    x: (corners[0].x + corners[2].x) / 2,
    y: (corners[0].y + corners[2].y) / 2,
  });
  return part;
}

/**
 * A plank or a beam: two particles joined by one stiff stick, drawn thick.
 * Dragging lays it between the press point and the release point; a beam is
 * the same shape in steel, heavier and stiffer.
 */
export function makePlank(engine, x1, y1, x2, y2, opts = {}) {
  const steel = opts.steel ?? false;
  const part = basePart(steel ? 'beam' : 'plank', steel ? 'Beam' : 'Plank');
  const len = Math.hypot(x2 - x1, y2 - y1);
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const half = Math.min(Math.max(len / 2, 8), 200);
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const dx = Math.cos(angle) * half;
  const dy = Math.sin(angle) * half;
  const a = makeParticle(cx - dx, cy - dy, {
    radius: 7, mass: steel ? 2.2 : 1.2, bounce: 0.25, friction: 0.55, part,
  });
  const b = makeParticle(cx + dx, cy + dy, {
    radius: 7, mass: steel ? 2.2 : 1.2, bounce: 0.25, friction: 0.55, part,
  });
  engine.addParticle(a);
  engine.addParticle(b);
  const c = makeConstraint(a, b, { stiffness: 1, part });
  // The stick is also a capsule other parts rest on: its collision
  // half-thickness, a little less than the drawn half-thickness so a ball
  // resting on a plank does not visibly float above it.
  c.thickness = 5;
  engine.addConstraint(c);
  part.particles = [a, b];
  part.constraints = [c];
  part.steel = steel;
  part.center = () => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  part.angle = () => Math.atan2(b.y - a.y, b.x - a.x);
  part.length = () => Math.hypot(b.x - a.x, b.y - a.y);
  return part;
}

/**
 * A rope: a chain of small particles between two points. The first point
 * pins to whatever the player dragged from (an anchor, a plank end, the sky);
 * the rope sags, swings and can snap under a hard pull.
 */
export function makeRope(engine, x1, y1, x2, y2) {
  const part = basePart('rope', 'Rope');
  const links = PART.ropeLinks;
  const particles = [];
  for (let i = 0; i <= links; i++) {
    const t = i / links;
    const p = makeParticle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, {
      radius: 4, mass: 0.4, bounce: 0.1, friction: 0.3, part,
    });
    engine.addParticle(p);
    particles.push(p);
  }
  const constraints = [];
  for (let i = 0; i < links; i++) {
    const c = makeConstraint(particles[i], particles[i + 1], {
      rest: PART.ropeLinkLen, stiffness: 1, breakable: true, part,
    });
    engine.addConstraint(c);
    constraints.push(c);
  }
  part.particles = particles;
  part.constraints = constraints;
  part.center = () => particles[Math.floor(links / 2)];
  return part;
}

/**
 * A spring: an elastic constraint between two points, drawn as a coil. Each
 * end pins to the nearest particle it finds (or a fresh pinned anchor when
 * the player drags from empty air), so springs can join two structures.
 */
export function makeSpring(engine, x1, y1, x2, y2) {
  const part = basePart('spring', 'Spring');
  const a = engine.nearestParticle(x1, y1, 26) ?? makeParticle(x1, y1, { radius: 5, pinned: true, part });
  const b = engine.nearestParticle(x2, y2, 26) ?? makeParticle(x2, y2, { radius: 5, pinned: true, part });
  if (!engine.particles.includes(a)) engine.addParticle(a);
  if (!engine.particles.includes(b)) engine.addParticle(b);
  const c = makeConstraint(a, b, {
    rest: PART.springRest, stiffness: 0.9, spring: true, breakable: true, part,
  });
  engine.addConstraint(c);
  part.particles = [a, b];
  part.constraints = [c];
  part.center = () => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  return part;
}

/** An anchor: a single pinned particle other parts can hang from. */
export function makeAnchor(engine, x, y) {
  const part = basePart('anchor', 'Anchor');
  const p = makeParticle(x, y, { radius: PART.anchorRadius, pinned: true, part });
  engine.addParticle(p);
  part.particles = [p];
  part.constraints = [];
  part.center = () => p;
  return part;
}

/** A bomb: a small heavy ball that detonates when clicked again or on a hard hit. */
export function makeBomb(engine, x, y) {
  const part = basePart('bomb', 'Bomb');
  const p = makeParticle(x, y, {
    radius: PART.bombRadius, mass: 1.5, bounce: 0.3, friction: 0.4, free: true, part,
  });
  engine.addParticle(p);
  part.particles = [p];
  part.constraints = [];
  part.fuse = 0;
  part.center = () => p;
  return part;
}
