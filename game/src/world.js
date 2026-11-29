// The world: the yard, the four scenes and the scoring. A scene is the
// ground, its platforms and goal zones, plus the parts it starts with; the
// challenges watch the engine's events and hand out points and stars.
import { CHALLENGES, FIELD, PART, SCORE } from './config.js';
import { makeAnchor, makeBall, makeCrate, makePlank, makeWheel } from './parts.js';
import { makeRandom, range } from './random.js';

export class World {
  constructor(engine) {
    this.engine = engine;
    this.scene = 'free';
    this.score = 0;
    this.best = 0;
    this.stars = 0;
    this.message = null;
    this.messageUntil = 0;
    this.parts = [];
    this.challengeDone = false;
    this.ballsInBucket = 0;
    this.ballsNeeded = 3;
    this.goldenStartY = 0;
    this.bridgeBall = null;
    this.elapsed = 0;
    this.placed = 0;
    this.toppled = 0;
    this.random = makeRandom(7);
  }

  /** Say something on the HUD for a few seconds. */
  say(text, kind = 'info', seconds = 4) {
    this.message = { text, kind };
    this.messageUntil = this.elapsed + seconds;
  }

  /** Build a scene from scratch: ground, platforms, zones and starter parts. */
  loadScene(id, seed = 7) {
    const engine = this.engine;
    engine.clear();
    this.parts = [];
    this.scene = id;
    this.score = 0;
    this.stars = 0;
    this.challengeDone = false;
    this.ballsInBucket = 0;
    this.toppled = 0;
    this.elapsed = 0;
    this.random = makeRandom(seed);
    const challenge = CHALLENGES.find((c) => c.id === id) ?? CHALLENGES[0];
    this.say(`${challenge.name} — ${challenge.goal}`, 'info', 5);

    if (id === 'tower') this.buildTowerScene();
    else if (id === 'bridge') this.buildBridgeScene();
    else if (id === 'drop') this.buildDropScene();
    else this.buildFreeScene();
  }

  /** The yard all scenes share: a flat ground the engine already enforces. */
  buildFreeScene() {
    const engine = this.engine;
    const random = this.random;
    // A starter pile: three crates, a plank leaning on them, a ball beside.
    // Neighbouring crates sit 56 apart: their corner particles (radius 5)
    // must never spawn overlapped, or the pile blows itself apart.
    const c1 = makeCrate(engine, 300, FIELD.groundY - 27);
    const c2 = makeCrate(engine, 356, FIELD.groundY - 27);
    const c3 = makeCrate(engine, 328, FIELD.groundY - 81);
    // The plank leans on the pile from the ground: a plank balanced across
    // a crate's top edge is a seesaw that walks the pile over with it.
    const p1 = makePlank(engine, 210, FIELD.groundY - 8, 285, FIELD.groundY - 55);
    const b1 = makeBall(engine, 420, FIELD.groundY - 16);
    const w1 = makeWheel(engine, 900, FIELD.groundY - 20);
    const c4 = makeCrate(engine, 980, FIELD.groundY - 27);
    const c5 = makeCrate(engine, 1036, FIELD.groundY - 27);
    const c6 = makeCrate(engine, 1008, FIELD.groundY - 81);
    this.parts.push(c1, c2, c3, p1, b1, w1, c4, c5, c6);
    // A few clouds of dust-free decoration: small balls scattered on the grass.
    for (let i = 0; i < 3; i++) {
      this.parts.push(makeBall(engine, range(random, 500, 700), FIELD.groundY - 16, { radius: 12 }));
    }
  }

  buildTowerScene() {
    const engine = this.engine;
    const cx = 640;
    // A stone platform to build the tower on, so it reads as a target.
    engine.addPlatform(cx - 170, FIELD.groundY - 24, 340, 24);
    // A pyramid, four crates wide at the base: every crate above the base
    // spans the gap between two below, which is the stacking that stands
    // still in this engine (a straight column walks itself over).
    const y0 = FIELD.groundY - 24 - 27;
    for (const x of [556, 612, 668, 724]) this.parts.push(makeCrate(engine, x, y0));
    for (const x of [584, 640, 696]) this.parts.push(makeCrate(engine, x, y0 - 54));
    for (const x of [612, 668]) this.parts.push(makeCrate(engine, x, y0 - 108));
    this.parts.push(makeCrate(engine, cx, y0 - 162));
    const golden = makeCrate(engine, cx, y0 - 216, { golden: true, label: 'Golden crate' });
    this.parts.push(golden);
    this.goldenCrate = golden;
    this.goldenStartY = golden.center().y;
    // A couple of balls on the side, ready to throw.
    this.parts.push(makeBall(engine, 180, FIELD.groundY - 16));
    this.parts.push(makeBall(engine, 230, FIELD.groundY - 16));
    this.parts.push(makeBall(engine, 1090, FIELD.groundY - 16));
  }

  buildBridgeScene() {
    const engine = this.engine;
    // Two cliffs with a gap between them; the right cliff holds the flag.
    engine.addPlatform(0, FIELD.groundY - 190, 420, 190);
    engine.addPlatform(860, FIELD.groundY - 190, 420, 190);
    const flagX = 1080;
    engine.addZone(flagX - 40, FIELD.groundY - 190 - 120, 80, 120, 'bridge');
    this.flagX = flagX;
    // The ball waits on the left cliff, clear of the starter plank, and the
    // player builds the way across.
    const ball = makeBall(engine, 240, FIELD.groundY - 190 - 16);
    this.parts.push(ball);
    this.bridgeBall = ball;
    // A starter plank resting flat on the left cliff, to hint at the build.
    this.parts.push(makePlank(engine, 300, FIELD.groundY - 190 - 8, 410, FIELD.groundY - 190 - 8));
    this.parts.push(makeCrate(engine, 150, FIELD.groundY - 190 - 27));
  }

  buildDropScene() {
    const engine = this.engine;
    // A bucket on the ground: two walls and a floor, open at the top.
    const bx = 880;
    engine.addPlatform(bx - 70, FIELD.groundY - 90, 18, 90);
    engine.addPlatform(bx + 52, FIELD.groundY - 90, 18, 90);
    engine.addPlatform(bx - 70, FIELD.groundY - 12, 140, 12);
    engine.addZone(bx - 52, FIELD.groundY - 88, 104, 86, 'bucket');
    this.bucketX = bx;
    // Three balls parked on a high shelf on the left, waiting to be guided.
    engine.addPlatform(120, 190, 260, 18);
    for (let i = 0; i < 3; i++) {
      this.parts.push(makeBall(engine, 180 + i * 60, 190 - 16));
    }
    // A plank ramp already leaning, to suggest the idea.
    this.parts.push(makePlank(engine, 380, 200, 520, 330));
    this.parts.push(makeAnchor(engine, 640, 150));
  }

  /** Add a part the player built, and count it toward the build score. */
  addPart(part) {
    part.born = this.elapsed;
    this.parts.push(part);
    this.placed++;
    this.score += SCORE.partPlaced;
  }

  /** Remove a part the player erased. */
  removePart(part) {
    this.engine.removePart(part);
    this.parts = this.parts.filter((p) => p !== part);
  }

  /** Drain the engine's events and turn them into score, stars and messages. */
  update(dt) {
    this.elapsed += dt;
    if (this.message && this.elapsed > this.messageUntil) this.message = null;
    const events = this.engine.events;
    const kept = [];
    for (const e of events) {
      if (e.type === 'zone') this.onZone(e);
      else if (e.type === 'blast') this.onBlast(e);
      else kept.push(e); // Thuds stay for the main loop's sound and dust.
    }
    events.length = 0;
    events.push(...kept);
    if (this.scene === 'tower') this.checkTower();
    if (this.scene === 'bridge') this.checkBridge();
  }

  onZone(e) {
    if (e.kind === 'bridge' && !this.challengeDone) {
      this.challengeDone = true;
      this.score += SCORE.bridgeCross;
      this.stars = 3;
      this.say(`Bridge crossed! The ball reached the flag. +${SCORE.bridgeCross}`, 'good', 6);
    } else if (e.kind === 'bucket') {
      this.ballsInBucket++;
      this.score += SCORE.ballInBucket;
      if (this.ballsInBucket >= this.ballsNeeded) {
        this.challengeDone = true;
        this.stars = 3;
        this.say(`Drop Zone complete! All ${this.ballsNeeded} balls in the bucket.`, 'good', 6);
      } else {
        this.say(`Ball ${this.ballsInBucket} of ${this.ballsNeeded} in the bucket! +${SCORE.ballInBucket}`, 'good', 4);
      }
    }
  }

  onBlast() {
    // A blast that scatters a tower counts as a collapse in progress.
    if (this.scene === 'tower' && !this.challengeDone) this.toppled++;
  }

  /** The tower challenge: the golden crate has to leave its perch. A drop
   * of one storey, or being shoved well aside, counts: the crate stands
   * perfectly still on its own, so any such move is the player's doing. */
  checkTower() {
    if (this.challengeDone || !this.goldenCrate) return;
    const c = this.goldenCrate.center();
    const fell = c.y > this.goldenStartY + 40 || Math.abs(c.x - 640) > 100;
    if (fell) {
      this.challengeDone = true;
      this.stars = 3;
      this.score += SCORE.crateOff;
      this.say(`Tower toppled! The golden crate is down. +${SCORE.crateOff}`, 'good', 6);
    }
  }

  /** The bridge challenge: the ball only counts once it stops on the far cliff. */
  checkBridge() {
    if (this.challengeDone || !this.bridgeBall) return;
    const zone = this.engine.zones.find((z) => z.kind === 'bridge');
    if (zone && zone.done) return; // onZone already scored it.
    const c = this.bridgeBall.center();
    if (c.x > 900 && c.y > FIELD.groundY - 190 - 40) {
      // The ball is past the gap but the zone did not catch it: nudge the
      // zone check by hand so a ball resting on the flag still counts.
      this.challengeDone = true;
      this.stars = 3;
      this.score += SCORE.bridgeCross;
      this.say(`Bridge crossed! The ball reached the flag. +${SCORE.bridgeCross}`, 'good', 6);
    }
  }

  /** How many parts are standing in the yard right now. */
  get partCount() {
    return this.parts.length;
  }

  /** The challenge's current goal line, for the HUD. */
  get goalText() {
    const challenge = CHALLENGES.find((c) => c.id === this.scene) ?? CHALLENGES[0];
    if (this.scene === 'drop') return `${challenge.goal} (${this.ballsInBucket}/${this.ballsNeeded})`;
    if (this.challengeDone) return 'Challenge complete! Try another, or keep building.';
    return challenge.goal;
  }
}
