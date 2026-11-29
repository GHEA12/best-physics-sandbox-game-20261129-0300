// Tumbleworks: the wiring. The game owns the engine, the world, the input
// and the renderer, runs the simulation on a fixed step, and drains the
// engine's events into dust, sound and score. A `?shot=` query stages a
// fixed scene for the screenshots and raises `window.__shotReady` once the
// staged simulation has settled into its pose.
import { BEST_KEY, CHALLENGES, FIELD, STEP } from './config.js';
import { AudioFX } from './audio.js';
import { Input } from './input.js';
import { Engine } from './physics.js';
import { Renderer } from './render.js';
import { stageShot } from './shots.js';
import { World } from './world.js';
import { makeRandom } from './random.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.engine = new Engine();
    this.world = new World(this.engine);
    this.audio = new AudioFX();
    this.renderer = new Renderer(canvas);
    this.input = new Input(canvas, this);
    this.challenges = CHALLENGES;
    this.phase = 'title';
    this.showHelp = false;
    this.elapsed = 0;
    this.accumulator = 0;
    this.last = performance.now();
    this.best = Number(localStorage.getItem(BEST_KEY) ?? 0) || 0;
    this.world.best = this.best;
    // Seeded decoration: clouds and grass tufts, so every load looks alike.
    const random = makeRandom(seed);
    this.clouds = Array.from({ length: 6 }, () => ({
      x: random() * FIELD.width,
      y: 40 + random() * 180,
      w: 50 + random() * 70,
      h: 16 + random() * 12,
      speed: 6 + random() * 10,
    }));
    this.groundTufts = Array.from({ length: 70 }, () => ({ x: random() * FIELD.width }));
    this.world.loadScene('free', seed);
    this.loop = this.loop.bind(this);
    window.addEventListener('resize', () => this.renderer.resize());
    requestAnimationFrame(this.loop);
  }

  /** Start from the title card into the yard. */
  start() {
    this.phase = 'play';
    this.audio.ensure();
    this.world.say('Build something — drag a plank, drop a ball.', 'info', 5);
  }

  loadScene(id) {
    this.world.loadScene(id, seed);
    this.phase = 'play';
    this.audio.ensure();
  }

  clearParts() {
    this.world.loadScene(this.world.scene, seed);
    this.audio.erase();
  }

  togglePause(fromKey) {
    if (fromKey && this.phase === 'title') return;
    this.engine.paused = !this.engine.paused;
  }

  toggleMute() {
    this.audio.muted = !this.audio.muted;
    this.world.say(this.audio.muted ? 'Sound off.' : 'Sound on.', 'info', 2);
  }

  toggleHelp() {
    this.showHelp = !this.showHelp;
  }

  setGravity(value) {
    this.engine.gravity = Math.max(0, Math.min(3000, Math.round(value)));
  }

  wakeAudio() {
    this.audio.ensure();
  }

  /** The grabbed part follows the pointer while the mouse is down. */
  followGrab() {
    const drag = this.input.drag;
    if (!drag || drag.tool !== 'grab' || !drag.particle) return;
    const p = drag.particle;
    const mx = this.input.mouse.x;
    const my = this.input.mouse.y;
    // Move the particle to the pointer, keeping its implied velocity, so a
    // fling on release carries the hand's speed.
    p.px = p.x;
    p.py = p.y;
    p.x = mx;
    p.y = my;
  }

  loop(now) {
    requestAnimationFrame(this.loop);
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.25) dt = 0.25;
    this.elapsed += dt;
    if (this.phase !== 'title' || shotName) {
      this.followGrab();
      this.accumulator += dt;
      let steps = 0;
      while (this.accumulator >= STEP && steps < 5) {
        this.engine.step();
        this.world.update(STEP);
        this.accumulator -= STEP;
        steps++;
      }
      if (steps === 5) this.accumulator = 0;
    }
    this.drainEvents();
    // Wheels roll: their drawn angle follows their travel.
    for (const part of this.world.parts) {
      if (part.kind === 'wheel') {
        const p = part.center();
        part.roll = (part.roll ?? 0) + ((p.x - p.px) / p.radius) * 0.9;
      }
    }
    if (this.world.score > this.best) {
      this.best = this.world.score;
      this.world.best = this.best;
      localStorage.setItem(BEST_KEY, String(this.best));
    }
    this.renderer.draw(this);
  }

  /** Turn engine events into dust, flashes and sound, once per frame. */
  drainEvents() {
    const engine = this.engine;
    for (const e of engine.events) {
      if (e.type === 'thud') {
        this.audio.thud(e.speed);
        if (e.speed > 700) this.renderer.puff(e.x, e.y);
      } else if (e.type === 'blast') {
        this.renderer.flash(e.x, e.y);
      } else if (e.type === 'zone') {
        this.audio.win();
      }
    }
    // Dust and flashes age out here, after the draw read them.
    for (const d of this.renderer.dust) d.life -= 1 / 60;
    this.renderer.dust = this.renderer.dust.filter((d) => d.life > 0);
    for (const f of this.renderer.flashes) f.life -= 1 / 60;
    this.renderer.flashes = this.renderer.flashes.filter((f) => f.life > 0);
    // Every event has now been seen once: drop them so a thud never replays.
    engine.events.length = 0;
  }
}

const canvas = document.getElementById('game');
const game = new Game(canvas);
// Exposed for playtesting and debugging from the browser console.
window.__game = game;

if (shotName) {
  // Staged screenshots: build the scene, run the simulation a fixed number
  // of steps so parts are mid-motion, then signal the screenshot tool.
  stageShot(shotName, game, seed);
  let frames = 0;
  const watch = () => {
    frames++;
    if (frames > 3) {
      window.__shotReady = true;
      return;
    }
    requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);
}
