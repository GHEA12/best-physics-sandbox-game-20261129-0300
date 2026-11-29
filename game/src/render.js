// The renderer: every frame is drawn on one canvas, sky to toolbar, from the
// engine's particles and the world's state. Parts are drawn from their
// particles, so a plank that bends in the simulation bends on screen, a crate
// that tips tips, and a rope that sags sags. The toolbar, the top bar and the
// title card are drawn here too, so the screenshots show the whole game.
import { CHALLENGES, FIELD, PALETTE, TOOLS } from './config.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scale = 1;
    this.ox = 0;
    this.oy = 0;
    this.dust = [];
    this.flashes = [];
    this.resize();
  }

  resize() {
    const canvas = this.canvas;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    this.scale = Math.min(w / FIELD.width, h / FIELD.height) * dpr;
    this.ox = (canvas.width - FIELD.width * this.scale) / 2;
    this.oy = (canvas.height - FIELD.height * this.scale) / 2;
  }

  /** A puff of dust where a part hit the ground hard. */
  puff(x, y) {
    this.dust.push({ x, y, r: 4, life: 0.5, max: 0.5 });
    if (this.dust.length > 60) this.dust.shift();
  }

  /** A short explosion flash. */
  flash(x, y) {
    this.flashes.push({ x, y, r: 20, life: 0.35, max: 0.35 });
  }

  draw(game) {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.scale, 0, 0, this.scale, this.ox, this.oy);
    this.drawSky(game);
    this.drawZones(game);
    this.drawPlatforms(game);
    this.drawParts(game);
    this.drawEffects(game);
    this.drawGround(game);
    this.drawDragPreview(game);
    this.drawTopBar(game);
    this.drawToolbar(game);
    this.drawMessage(game);
    if (game.phase === 'title') this.drawTitle(game);
    if (game.showHelp) this.drawHelp(game);
  }

  drawSky(game) {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.6, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Drifting clouds, placed by the seed so staged shots match.
    ctx.fillStyle = PALETTE.cloud;
    const clouds = game.clouds;
    for (const c of clouds) {
      const x = ((c.x + game.elapsed * c.speed) % (FIELD.width + 240)) - 120;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(x, c.y, c.w, c.h, 0, 0, Math.PI * 2);
      ctx.ellipse(x + c.w * 0.5, c.y + 4, c.w * 0.6, c.h * 0.8, 0, 0, Math.PI * 2);
      ctx.ellipse(x - c.w * 0.5, c.y + 5, c.w * 0.55, c.h * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Far hills and near hills, two soft ridges behind the yard.
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    ctx.quadraticCurveTo(220, 520, 480, FIELD.groundY);
    ctx.quadraticCurveTo(760, 540, 1020, FIELD.groundY);
    ctx.quadraticCurveTo(1180, 560, FIELD.width, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    ctx.quadraticCurveTo(320, 580, 640, FIELD.groundY);
    ctx.quadraticCurveTo(960, 590, FIELD.width, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
  }

  drawGround(game) {
    const ctx = this.ctx;
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
    // Grass tufts along the ground line.
    ctx.strokeStyle = '#4a8a3c';
    ctx.lineWidth = 2;
    const random = game.groundTufts;
    for (const t of random) {
      ctx.beginPath();
      ctx.moveTo(t.x, FIELD.groundY + 2);
      ctx.lineTo(t.x - 3, FIELD.groundY - 6);
      ctx.moveTo(t.x + 3, FIELD.groundY + 2);
      ctx.lineTo(t.x + 6, FIELD.groundY - 5);
      ctx.stroke();
    }
  }

  drawPlatforms(game) {
    const ctx = this.ctx;
    for (const pl of game.engine.platforms) {
      ctx.fillStyle = '#5d6b7a';
      ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
      ctx.fillStyle = '#74849a';
      ctx.fillRect(pl.x, pl.y, pl.w, 6);
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.fillRect(pl.x, pl.y + pl.h - 5, pl.w, 5);
      // Rivets along the edge.
      ctx.fillStyle = '#8b9bb0';
      for (let x = pl.x + 12; x < pl.x + pl.w - 6; x += 28) {
        ctx.beginPath();
        ctx.arc(x, pl.y + 12, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawZones(game) {
    const ctx = this.ctx;
    for (const zone of game.engine.zones) {
      if (zone.kind === 'bridge') {
        // The goal flag on the far cliff.
        const fx = game.world.flagX ?? zone.x + zone.w / 2;
        const fy = FIELD.groundY - 190;
        ctx.strokeStyle = '#3a3f4a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx, fy - 110);
        ctx.stroke();
        ctx.fillStyle = zone.done ? PALETTE.goal : PALETTE.flag;
        ctx.beginPath();
        ctx.moveTo(fx, fy - 110);
        ctx.lineTo(fx + 52, fy - 96);
        ctx.lineTo(fx, fy - 80);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(47,191,113,0.18)';
        ctx.fillRect(zone.x, zone.y, zone.w, zone.h);
        ctx.strokeStyle = zone.done ? PALETTE.goal : 'rgba(47,191,113,0.6)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.strokeRect(zone.x, zone.y, zone.w, zone.h);
        ctx.setLineDash([]);
      } else if (zone.kind === 'bucket') {
        const bx = game.world.bucketX ?? zone.x + zone.w / 2;
        ctx.fillStyle = 'rgba(57,192,216,0.25)';
        ctx.fillRect(zone.x, zone.y, zone.w, zone.h);
        ctx.fillStyle = '#39c0d8';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`BUCKET ${game.world.ballsInBucket}/${game.world.ballsNeeded}`, bx, zone.y - 10);
      }
    }
  }

  drawParts(game) {
    const ctx = this.ctx;
    for (const part of game.world.parts) {
      if (part.kind === 'ball' || part.kind === 'heavy' || part.kind === 'wheel' || part.kind === 'bomb') {
        this.drawRoundPart(game, part);
      } else if (part.kind === 'crate') {
        this.drawCrate(game, part);
      } else if (part.kind === 'plank' || part.kind === 'beam') {
        this.drawPlank(game, part);
      } else if (part.kind === 'rope') {
        this.drawRope(game, part);
      } else if (part.kind === 'spring') {
        this.drawSpring(game, part);
      } else if (part.kind === 'anchor') {
        this.drawAnchor(game, part);
      }
    }
  }

  drawRoundPart(game, part) {
    const ctx = this.ctx;
    const p = part.center();
    const r = p.radius;
    // Motion trail for fast parts.
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    const speed = Math.hypot(vx, vy) * 60;
    if (speed > 900) {
      ctx.strokeStyle = PALETTE.trail;
      ctx.lineWidth = r * 0.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - vx * 2.2, p.y - vy * 2.2);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    let fill = PALETTE.ball;
    if (part.kind === 'heavy') fill = PALETTE.heavy;
    if (part.kind === 'wheel') fill = PALETTE.wheel;
    if (part.kind === 'bomb') fill = PALETTE.bomb;
    if (part.kind === 'ball' && part.label === 'Ball') fill = PALETTE.bouncy;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Shading: a light cap and a darker belly.
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(p.x - r * 0.3, p.y - r * 0.35, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    if (part.kind === 'wheel') {
      ctx.fillStyle = PALETTE.wheelHub;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.wheelHub;
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const a = (part.roll ?? 0) + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * r * 0.9, p.y + Math.sin(a) * r * 0.9);
        ctx.stroke();
      }
    }
    if (part.kind === 'bomb') {
      ctx.strokeStyle = PALETTE.fuse;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r);
      ctx.quadraticCurveTo(p.x + 8, p.y - r - 12, p.x + 14, p.y - r - 6);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(p.x + 14, p.y - r - 6, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (part.kind === 'heavy') {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('5t', p.x, p.y + 5);
    }
  }

  drawCrate(game, part) {
    const ctx = this.ctx;
    const ps = part.particles;
    const [a, b, c, d] = ps;
    // The drawn box is pushed a few pixels out past the corner particles, so
    // two crates resting on each other's edges look stacked, not floating.
    const ctr = part.center();
    const grow = (p) => {
      const dx = p.x - ctr.x;
      const dy = p.y - ctr.y;
      const len = Math.hypot(dx, dy) || 1;
      return { x: p.x + (dx / len) * 5, y: p.y + (dy / len) * 5 };
    };
    const [ga, gb, gc, gd] = [grow(a), grow(b), grow(c), grow(d)];
    ctx.fillStyle = part.golden ? '#e8b23a' : PALETTE.crate;
    ctx.beginPath();
    ctx.moveTo(ga.x, ga.y);
    ctx.lineTo(gb.x, gb.y);
    ctx.lineTo(gc.x, gc.y);
    ctx.lineTo(gd.x, gd.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = part.golden ? '#8a6a12' : PALETTE.crateDark;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Cross planks, so a crate reads as built wood even mid-tumble.
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ga.x, ga.y);
    ctx.lineTo(gc.x, gc.y);
    ctx.moveTo(gb.x, gb.y);
    ctx.lineTo(gd.x, gd.y);
    ctx.stroke();
    if (part.golden) {
      ctx.fillStyle = '#fff3c4';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', ctr.x, ctr.y + 7);
    }
  }

  drawPlank(game, part) {
    const ctx = this.ctx;
    const [a, b] = part.particles;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const half = part.steel ? 7 : 8;
    ctx.save();
    ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
    ctx.rotate(angle);
    ctx.fillStyle = part.steel ? PALETTE.steel : PALETTE.wood;
    ctx.fillRect(-len / 2, -half, len, half * 2);
    ctx.strokeStyle = part.steel ? PALETTE.steelDark : PALETTE.woodDark;
    ctx.lineWidth = 2;
    ctx.strokeRect(-len / 2, -half, len, half * 2);
    // Grain lines along a plank, rivets along a beam.
    ctx.strokeStyle = part.steel ? PALETTE.steelLight : PALETTE.woodLight;
    ctx.lineWidth = 1.5;
    if (part.steel) {
      for (let x = -len / 2 + 12; x < len / 2 - 4; x += 26) {
        ctx.beginPath();
        ctx.arc(x, 0, 2, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(-len / 2 + 4, -half * 0.4);
      ctx.lineTo(len / 2 - 4, -half * 0.4);
      ctx.moveTo(-len / 2 + 4, half * 0.4);
      ctx.lineTo(len / 2 - 4, half * 0.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawRope(game, part) {
    const ctx = this.ctx;
    ctx.strokeStyle = PALETTE.rope;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const ps = part.particles;
    ctx.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < ps.length; i++) ctx.lineTo(ps[i].x, ps[i].y);
    ctx.stroke();
    ctx.fillStyle = '#8a7a52';
    for (const p of ps) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawSpring(game, part) {
    const ctx = this.ctx;
    const [a, b] = part.particles;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const nx = -dy / (len || 1);
    const ny = dx / (len || 1);
    const ux = dx / (len || 1);
    const uy = dy / (len || 1);
    const coils = 8;
    ctx.strokeStyle = PALETTE.spring;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    for (let i = 1; i < coils; i++) {
      const t = i / coils;
      const off = i % 2 === 0 ? 10 : -10;
      ctx.lineTo(a.x + ux * len * t + nx * off, a.y + uy * len * t + ny * off);
    }
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    for (const p of [a, b]) {
      ctx.fillStyle = PALETTE.anchor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawAnchor(game, part) {
    const ctx = this.ctx;
    const p = part.center();
    ctx.fillStyle = PALETTE.anchor;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2d3340';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#d8dee9';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawEffects(game) {
    const ctx = this.ctx;
    // Dust puffs from hard landings, fading out.
    for (const d of this.dust) {
      const t = d.life / d.max;
      ctx.fillStyle = `rgba(214,196,160,${0.7 * t})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r + (1 - t) * 14, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const f of this.flashes) {
      const t = f.life / f.max;
      ctx.fillStyle = `rgba(255,190,80,${0.75 * t})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r + (1 - t) * 130, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255,240,180,${0.9 * t})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, (f.r + (1 - t) * 130) * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawDragPreview(game) {
    const ctx = this.ctx;
    const drag = game.input.drag;
    if (!drag || drag.tool === 'grab') return;
    const { x0, y0, x1, y1 } = drag;
    const len = Math.hypot(x1 - x0, y1 - y0);
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.setLineDash([8, 6]);
    if (drag.tool === 'plank' || drag.tool === 'beam') {
      ctx.strokeStyle = drag.tool === 'beam' ? PALETTE.steelLight : PALETTE.woodLight;
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    } else if (drag.tool === 'rope') {
      ctx.strokeStyle = PALETTE.rope;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      const sag = Math.min(60, len * 0.25);
      ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1);
      ctx.stroke();
    } else if (drag.tool === 'spring') {
      ctx.strokeStyle = PALETTE.spring;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(len)} px`, x1 + 10, y1 - 8);
    ctx.restore();
  }

  drawTopBar(game) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(16,19,26,0.82)';
    ctx.fillRect(0, 0, FIELD.width, 48);
    // Challenge picker.
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    for (const r of game.input.challengeRects()) {
      const active = game.world.scene === r.id;
      ctx.fillStyle = active ? PALETTE.accent : 'rgba(255,255,255,0.10)';
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.fillStyle = active ? '#20242e' : PALETTE.text;
      ctx.fillText(r.name, r.x + 10, r.y + 20);
    }
    // Score, parts and gravity, right aligned.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 15px system-ui, sans-serif';
    const x = FIELD.width - 16;
    ctx.fillText(`Score ${game.world.score}`, x, 20);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`Best ${game.world.best}   Parts ${game.world.partCount}   Gravity ${Math.round(game.engine.gravity)}`, x, 38);
    // Stars for a finished challenge.
    if (game.world.stars > 0) {
      ctx.fillStyle = PALETTE.star;
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('★'.repeat(game.world.stars), x - 260, 22);
    }
    // Goal line under the bar, on a dark pill so it reads against the sky.
    ctx.textAlign = 'left';
    ctx.font = '13px system-ui, sans-serif';
    const goalW = ctx.measureText(game.world.goalText).width + 24;
    ctx.fillStyle = 'rgba(16,19,26,0.72)';
    ctx.beginPath();
    ctx.roundRect(16, 54, goalW, 24, 7);
    ctx.fill();
    ctx.fillStyle = '#e8ecf2';
    ctx.fillText(game.world.goalText, 28, 70);
  }

  drawToolbar(game) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(16,19,26,0.88)';
    ctx.fillRect(0, FIELD.toolbarY, FIELD.width, FIELD.height - FIELD.toolbarY);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, FIELD.toolbarY, FIELD.width, 2);
    for (const r of game.input.toolRects()) {
      const active = game.input.tool === r.tool.id;
      const hover = game.input.hoverTool === r.tool.id;
      ctx.fillStyle = active ? r.tool.color : hover ? '#2c3342' : PALETTE.panel;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, 46, 8);
      ctx.fill();
      ctx.strokeStyle = active ? '#ffffff' : PALETTE.panelEdge;
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(r.tool.label, r.x + r.w / 2, r.y + 19);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(`[${r.tool.key}]`, r.x + r.w / 2, r.y + 36);
    }
    // Hint line: what the armed tool does, and the pause state.
    const tool = TOOLS.find((t) => t.id === game.input.tool) ?? TOOLS[0];
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const hint = game.engine.paused ? 'Paused — Space to resume' : tool.hint;
    ctx.fillText(hint, 16, FIELD.height - 6);
    ctx.textAlign = 'right';
    ctx.fillText('Space pause · C clear · R reset · H help · M mute', FIELD.width - 16, FIELD.height - 6);
  }

  drawMessage(game) {
    const msg = game.world.message;
    if (!msg || game.phase === 'title') return;
    const ctx = this.ctx;
    ctx.font = 'bold 17px system-ui, sans-serif';
    const w = ctx.measureText(msg.text).width + 36;
    const x = (FIELD.width - w) / 2;
    const y = 84;
    ctx.fillStyle = msg.kind === 'good' ? 'rgba(31,122,63,0.92)' : 'rgba(32,36,46,0.92)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 34, 9);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(msg.text, FIELD.width / 2, y + 22);
  }

  drawTitle(game) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,14,22,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('TUMBLEWORKS', FIELD.width / 2, 240);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('a physics sandbox — build it, break it, build it better', FIELD.width / 2, 282);
    ctx.fillStyle = '#e8ecf2';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Drag planks and beams, drop balls and crates, hang ropes,', FIELD.width / 2, 340);
    ctx.fillText('plant a bomb — then watch gravity do the rest.', FIELD.width / 2, 364);
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.roundRect(FIELD.width / 2 - 130, 400, 260, 52, 10);
    ctx.fill();
    ctx.fillStyle = '#20242e';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Click to start building', FIELD.width / 2, 433);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('1–0 pick a tool · Space pauses · C clears · H shows help', FIELD.width / 2, 480);
  }

  drawHelp(game) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,14,22,0.78)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const lines = [
      ['Tools', '1 Ball · 2 Wrecker · 3 Crate · 4 Plank · 5 Beam · 6 Wheel'],
      ['', '7 Rope · 8 Spring · 9 Anchor · 0 Bomb · G Grab · X Erase'],
      ['Build', 'Click to drop a part. Drag to lay a plank, beam, rope or spring.'],
      ['Play', 'Grab a part and fling it. Click a bomb again to blow it up.'],
      ['Sim', 'Space pauses. Up / Down change gravity. C clears, R resets.'],
      ['Goal', 'Each challenge pays points. The best score is kept per browser.'],
    ];
    ctx.textAlign = 'left';
    let y = 220;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('How to play', 390, y);
    y += 44;
    for (const [head, body] of lines) {
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText(head, 390, y);
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillStyle = '#e8ecf2';
      ctx.fillText(body, 480, y);
      y += 30;
    }
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Press H or click anywhere to close.', 390, y + 16);
  }
}
