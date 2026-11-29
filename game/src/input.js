// Input: the mouse and the keyboard, and the toolbar they drive. The game
// is one canvas; the toolbar lives at its bottom, the challenge picker at
// its top, and everything else is the yard. Clicking a tool arms it, then a
// click or a drag in the yard uses it; the grab tool picks a part up by its
// nearest particle and flings it on release.
import { FIELD, PART, TOOLS } from './config.js';
import { makeAnchor, makeBall, makeBomb, makeCrate, makeHeavy, makePlank, makeRope, makeSpring, makeWheel } from './parts.js';

export class Input {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.mouse = { x: 0, y: 0, down: false };
    this.drag = null; // {tool, x0, y0, x1, y1, part, particle}
    this.tool = 'plank';
    this.hoverTool = null;
    this.bind();
  }

  /** Canvas pixels to logical playfield coordinates. */
  toLogical(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * FIELD.width,
      y: ((clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  /** The toolbar's button rectangles, in logical coordinates. */
  toolRects() {
    const rects = [];
    const count = TOOLS.length;
    const w = 92;
    const gap = 8;
    const total = count * w + (count - 1) * gap;
    let x = (FIELD.width - total) / 2;
    const y = FIELD.toolbarY + 6;
    for (const tool of TOOLS) {
      rects.push({ tool, x, y, w, h: 46 });
      x += w + gap;
    }
    return rects;
  }

  toolAt(x, y) {
    for (const r of this.toolRects()) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.tool;
    }
    return null;
  }

  /** The challenge picker buttons along the top bar. */
  challengeRects() {
    const rects = [];
    let x = 16;
    const y = 10;
    for (const c of this.game.challenges) {
      const w = 118 + c.name.length * 2;
      rects.push({ id: c.id, name: c.name, x, y, w, h: 30 });
      x += w + 10;
    }
    return rects;
  }

  challengeAt(x, y) {
    for (const r of this.challengeRects()) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.id;
    }
    return null;
  }

  bind() {
    const canvas = this.canvas;
    canvas.addEventListener('mousemove', (e) => {
      const p = this.toLogical(e.clientX, e.clientY);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.hoverTool = this.toolAt(p.x, p.y)?.id ?? null;
      if (this.drag) {
        this.drag.x1 = p.x;
        this.drag.y1 = p.y;
      }
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      const p = this.toLogical(e.clientX, e.clientY);
      this.mouse.down = true;
      this.game.wakeAudio();
      if (this.game.phase === 'title') {
        this.game.start();
        return;
      }
      const tool = this.toolAt(p.x, p.y);
      if (tool) {
        this.tool = tool.id;
        this.game.audio?.click();
        return;
      }
      const challenge = this.challengeAt(p.x, p.y);
      if (challenge) {
        this.game.loadScene(challenge);
        return;
      }
      this.press(p.x, p.y);
    });
    canvas.addEventListener('mouseup', (e) => {
      if (e.button !== 0) return;
      this.mouse.down = false;
      const p = this.toLogical(e.clientX, e.clientY);
      this.release(p.x, p.y);
    });
    canvas.addEventListener('mouseleave', () => {
      this.mouse.down = false;
      this.drag = null;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.key(e));
    window.addEventListener('keyup', (e) => {
      if (e.key === ' ') this.game.togglePause(false);
    });
  }

  press(x, y) {
    const game = this.game;
    const tool = TOOLS.find((t) => t.id === this.tool) ?? TOOLS[0];
    if (tool.kind === 'spawn') {
      this.spawn(tool.id, x, y);
    } else if (tool.kind === 'erase') {
      const part = game.engine.nearestPart(x, y, 60);
      if (part) {
        game.world.removePart(part);
        game.audio?.erase();
      }
    } else if (tool.kind === 'grab') {
      const particle = game.engine.nearestParticle(x, y, 70);
      if (particle && !particle.pinned) {
        this.drag = { tool: 'grab', x0: x, y0: y, x1: x, y1: y, particle, part: particle.part };
      }
    } else {
      // Drag tools: planks, beams, ropes and springs are drawn, not placed.
      this.drag = { tool: tool.id, x0: x, y0: y, x1: x, y1: y };
    }
  }

  release(x, y) {
    const game = this.game;
    const drag = this.drag;
    this.drag = null;
    if (!drag) return;
    if (drag.tool === 'grab') {
      // Fling: the release velocity becomes the particle's velocity.
      const p = drag.particle;
      const vx = (x - drag.x0) / 0.12;
      const vy = (y - drag.y0) / 0.12;
      if (Math.hypot(vx, vy) > 60) {
        p.px = p.x - vx * (1 / 60);
        p.py = p.y - vy * (1 / 60);
      }
      return;
    }
    const len = Math.hypot(x - drag.x0, y - drag.y0);
    if (len < 12) return;
    if (drag.tool === 'plank') {
      const part = makePlank(game.engine, drag.x0, drag.y0, x, y);
      game.world.addPart(part);
    } else if (drag.tool === 'beam') {
      const part = makePlank(game.engine, drag.x0, drag.y0, x, y, { steel: true });
      game.world.addPart(part);
    } else if (drag.tool === 'rope') {
      const part = makeRope(game.engine, drag.x0, drag.y0, x, y);
      game.world.addPart(part);
    } else if (drag.tool === 'spring') {
      const part = makeSpring(game.engine, drag.x0, drag.y0, x, y);
      game.world.addPart(part);
    }
    game.audio?.place();
  }

  spawn(toolId, x, y) {
    const game = this.game;
    const engine = game.engine;
    let part = null;
    if (toolId === 'ball') part = makeBall(engine, x, y);
    else if (toolId === 'heavy') part = makeHeavy(engine, x, y);
    else if (toolId === 'crate') part = makeCrate(engine, x, y);
    else if (toolId === 'wheel') part = makeWheel(engine, x, y);
    else if (toolId === 'anchor') part = makeAnchor(engine, x, y);
    else if (toolId === 'bomb') {
      // A bomb clicked twice blows up: the second click finds the old one.
      const old = engine.nearestPart(x, y, PART.bombRadius + 26);
      if (old && old.kind === 'bomb') {
        const c = old.center();
        engine.explode(c.x, c.y);
        game.world.removePart(old);
        game.audio?.boom();
        return;
      }
      part = makeBomb(engine, x, y);
    }
    if (part) {
      game.world.addPart(part);
      game.audio?.place();
    }
  }

  key(e) {
    const game = this.game;
    if (e.repeat) return;
    const tool = TOOLS.find((t) => t.key.toLowerCase() === e.key.toLowerCase());
    if (tool) {
      this.tool = tool.id;
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      game.togglePause(true);
    } else if (e.key === 'Enter') {
      if (game.phase === 'title') game.start();
      else if (game.phase === 'over') game.loadScene(game.world.scene);
    } else if (e.key === 'c' || e.key === 'C') {
      game.clearParts();
    } else if (e.key === 'r' || e.key === 'R') {
      game.loadScene(game.world.scene);
    } else if (e.key === 'm' || e.key === 'M') {
      game.toggleMute();
    } else if (e.key === 'h' || e.key === 'H') {
      game.toggleHelp();
    } else if (e.key === 'ArrowUp' || e.key === '+' || e.key === '=') {
      game.setGravity(game.engine.gravity + 150);
    } else if (e.key === 'ArrowDown' || e.key === '-') {
      game.setGravity(game.engine.gravity - 150);
    }
  }
}
