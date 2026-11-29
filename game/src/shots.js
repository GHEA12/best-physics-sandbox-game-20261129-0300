// Staged scenes for the screenshots: each one puts the yard, the parts and
// the HUD in a fixed, readable state and runs the simulation a set number of
// steps, so the shot catches parts genuinely mid-motion. The shots are real
// renders of the game's own code — the same draw calls the live game uses —
// with the scene built by hand so every shot shows the sandbox at its best.
import { FIELD } from './config.js';
import { makeAnchor, makeBall, makeBomb, makeCrate, makeHeavy, makePlank, makeWheel } from './parts.js';
import { makeConstraint } from './physics.js';

/** Run the engine a fixed number of steps without the render loop's help. */
function settle(game, steps) {
  for (let i = 0; i < steps; i++) {
    game.engine.step();
    game.world.update(1 / 60);
  }
}

export function stageShot(name, game, seed) {
  void seed;
  const engine = game.engine;
  const world = game.world;
  game.phase = 'play';
  game.showHelp = false;
  game.input.tool = 'plank';
  world.best = 1240;
  world.score = 480;

  if (name === 'build') {
    // Free play, mid-build: a crate tower with a plank roof on it, a ramp
    // leaning against it, a ball arcing through the air above, the toolbar
    // lit on the plank tool. The tower stands clear of the starter piles
    // (x 273-383 and 953-1063), so nothing it touches can knock it, and
    // the ramp's top end rests on the tower's second row, not in mid-air.
    world.loadScene('free', seed);
    world.score = 480;
    const c1 = makeCrate(engine, 560, FIELD.groundY - 27);
    const c2 = makeCrate(engine, 616, FIELD.groundY - 27);
    const c3 = makeCrate(engine, 588, FIELD.groundY - 81);
    const c4 = makeCrate(engine, 588, FIELD.groundY - 135, { golden: true });
    // The roof plank sits wholly on the golden crate, so it cannot tip the
    // stack; the ramp leans against the stack's second row from the ground.
    const p1 = makePlank(engine, 569, FIELD.groundY - 169, 609, FIELD.groundY - 169);
    const p2 = makePlank(engine, 480, FIELD.groundY - 8, 558, FIELD.groundY - 100);
    const ball = makeBall(engine, 700, 300, { radius: 18 });
    ball.particles[0].px = 700 - 320 * (1 / 60);
    ball.particles[0].py = 300 + 260 * (1 / 60);
    const wheel = makeWheel(engine, 850, FIELD.groundY - 20);
    wheel.particles[0].px = 850 - 200 * (1 / 60);
    world.parts.push(c1, c2, c3, c4, p1, p2, ball, wheel);
    game.input.tool = 'plank';
    world.say('Tower rising — 4 crates stacked, plank roof on.', 'info', 30);
    settle(game, 20);
  } else if (name === 'collapse') {
    // The tower coming down: a wrecking ball has just smashed into it and a
    // bomb is going off beside it, crates and planks flying.
    world.loadScene('tower', seed);
    world.score = 730;
    const wrecker = makeHeavy(engine, 420, FIELD.groundY - 240);
    wrecker.particles[0].px = 420 - 520 * (1 / 60);
    wrecker.particles[0].py = FIELD.groundY - 240 - 60 * (1 / 60);
    world.parts.push(wrecker);
    settle(game, 34);
    const bomb = makeBomb(engine, 760, FIELD.groundY - 60);
    world.parts.push(bomb);
    engine.explode(760, FIELD.groundY - 60);
    game.renderer.flash(760, FIELD.groundY - 60);
    world.removePart(bomb);
    world.say('Tower toppled! The golden crate is down. +250', 'good', 30);
    settle(game, 14);
    game.input.tool = 'bomb';
  } else if (name === 'bridge') {
    // The bridge challenge, mid-crossing: two planks span the gap, their
    // middle joint pinned together and resting on a peg, the ball rolling
    // across them toward the flag on the far cliff. The peg's centre sits
    // one anchor radius below the planks' collision bottom edge, so the
    // joint genuinely rests on it instead of sagging into the gap, and the
    // plank ends sit 60px onto each cliff so they cannot slide off.
    world.loadScene('bridge', seed);
    world.score = 610;
    const peg = makeAnchor(engine, 640, FIELD.groundY - 183);
    const p1 = makePlank(engine, 360, FIELD.groundY - 190 - 6, 640, FIELD.groundY - 190 - 6);
    const p2 = makePlank(engine, 640, FIELD.groundY - 190 - 6, 920, FIELD.groundY - 190 - 6);
    // Pin the middle joint together so the planks cannot slide apart: a
    // rest length of zero means "stay together", which a verlet constraint
    // holds without overshooting. The joint is also tied to the peg below
    // it at its resting distance, so the hinge cannot sag: a peg particle
    // alone cannot hold a plank up (a pinned particle never pushes a
    // capsule back), so the tie has to be a constraint, not a collision.
    const joint = makeConstraint(p1.particles[1], p2.particles[0], { rest: 0, stiffness: 1 });
    engine.addConstraint(joint);
    const tieA = makeConstraint(peg.particles[0], p1.particles[1], { rest: 13, stiffness: 1 });
    const tieB = makeConstraint(peg.particles[0], p2.particles[0], { rest: 13, stiffness: 1 });
    engine.addConstraint(tieA);
    engine.addConstraint(tieB);
    world.parts.push(peg, p1, p2);
    settle(game, 30);
    const ball = world.bridgeBall;
    const bp = ball.particles[0];
    bp.x = 500;
    bp.y = FIELD.groundY - 190 - 34;
    bp.px = 500 - 260 * (1 / 60);
    bp.py = FIELD.groundY - 190 - 34;
    game.input.tool = 'plank';
    world.say('The ball is rolling across your bridge!', 'info', 30);
    settle(game, 14);
  } else if (name === 'title') {
    // The title card over the free-play yard, the starter pile in view.
    world.loadScene('free', seed);
    world.score = 0;
    game.phase = 'title';
    settle(game, 10);
  } else {
    world.loadScene('free', seed);
    settle(game, 20);
  }
}
