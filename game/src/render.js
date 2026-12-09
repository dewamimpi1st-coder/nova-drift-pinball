// Nova Drift Pinball: the renderer. Everything on screen is drawn on one
// canvas in a fixed 1280x800 logical space, scaled to the window. The table
// sits on the left; the right side is the score panel with the rules and the
// controls, so a screenshot reads as a complete game at a glance.

import { FIELD, TABLE, PALETTE, FONT } from './config.js';
import { makeRandom } from './physics.js';
import { flipperTip } from './flippers.js';

const TABLE_X = TABLE.x;
const TABLE_Y = TABLE.y;
const PANEL_X = 640;

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const rand = makeRandom(20261208);
  const stars = [];
  for (let i = 0; i < 130; i++) {
    stars.push({
      x: rand() * FIELD.width,
      y: rand() * FIELD.height,
      r: 0.5 + rand() * 1.6,
      tw: rand() * Math.PI * 2,
    });
  }
  return { ctx: ctx, canvas: canvas, stars: stars, time: 0 };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function glowCircle(ctx, x, y, r, color, alpha) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawBackground(renderer, novaMode) {
  const ctx = renderer.ctx;
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  if (novaMode) {
    grad.addColorStop(0, '#160a2e');
    grad.addColorStop(0.55, '#0d1230');
    grad.addColorStop(1, '#070a18');
  } else {
    grad.addColorStop(0, '#0a0e24');
    grad.addColorStop(0.55, '#0d1230');
    grad.addColorStop(1, '#070a18');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Aurora bands drifting across the top of the screen.
  const t = renderer.time;
  ctx.save();
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    const y0 = 60 + i * 46;
    ctx.moveTo(0, y0);
    for (let x = 0; x <= FIELD.width; x += 40) {
      const y = y0 + Math.sin(x * 0.006 + t * 0.5 + i * 2.1) * 22;
      ctx.lineTo(x, y);
    }
    for (let x = FIELD.width; x >= 0; x -= 40) {
      const y = y0 + 26 + Math.sin(x * 0.006 + t * 0.5 + i * 2.1) * 22;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = i === 0 ? '#39d5ff' : i === 1 ? '#7C5CFF' : '#ff4fd8';
    ctx.fill();
  }
  ctx.restore();
  // Stars, twinkling.
  for (let i = 0; i < renderer.stars.length; i++) {
    const star = renderer.stars[i];
    const a = 0.35 + 0.35 * Math.sin(t * 1.7 + star.tw);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfe6ff';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTableShell(renderer, table, novaMode) {
  const ctx = renderer.ctx;
  const x = TABLE_X;
  const y = TABLE_Y;
  const w = TABLE.width;
  const h = TABLE.height;
  // Table body.
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#141a3d');
  grad.addColorStop(1, '#0b0f28');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x, y + 282);
  ctx.arc(x + 282, y + 282, 282, Math.PI, Math.PI * 2);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
  // Neon rim.
  ctx.save();
  ctx.strokeStyle = novaMode ? PALETTE.railHot : PALETTE.rail;
  ctx.lineWidth = 4;
  ctx.shadowColor = novaMode ? PALETTE.railHot : PALETTE.rail;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(x, y + 282);
  ctx.arc(x + 282, y + 282, 282, Math.PI, Math.PI * 2);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  // Plunger lane divider.
  ctx.save();
  ctx.strokeStyle = '#3a4470';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x + 530, y + 200);
  ctx.lineTo(x + 530, y + 700);
  ctx.lineTo(x + 548, y + 736);
  ctx.lineTo(x + 564, y + 764);
  ctx.stroke();
  ctx.restore();
  // Lower wall guides.
  ctx.save();
  ctx.strokeStyle = '#2c3560';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < table.walls.length; i++) {
    const wall = table.walls[i];
    ctx.moveTo(x + wall.ax, y + wall.ay);
    ctx.lineTo(x + wall.bx, y + wall.by);
  }
  ctx.stroke();
  ctx.restore();
  // Table title across the top arc.
  ctx.save();
  ctx.fillStyle = 'rgba(238,242,255,0.16)';
  ctx.font = '700 34px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('N O V A   D R I F T', x + 282, y + 66);
  ctx.restore();
}

function drawLanes(renderer, table) {
  const ctx = renderer.ctx;
  for (let i = 0; i < table.lanes.length; i++) {
    const lane = table.lanes[i];
    const cx = TABLE_X + lane.x;
    const cy = TABLE_Y + lane.y;
    if (lane.lit) {
      glowCircle(ctx, cx, cy, lane.r, PALETTE.gold, 0.85);
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, lane.r, 0, Math.PI * 2);
    ctx.fillStyle = lane.lit ? '#3a2c00' : '#12172f';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = lane.lit ? PALETTE.gold : '#39406e';
    ctx.stroke();
    ctx.fillStyle = lane.lit ? PALETTE.gold : '#8b93b8';
    ctx.font = '700 20px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lane.letter, cx, cy + 1);
    ctx.restore();
  }
}

function drawBumpers(renderer, table) {
  const ctx = renderer.ctx;
  for (let i = 0; i < table.bumpers.length; i++) {
    const bumper = table.bumpers[i];
    const cx = TABLE_X + bumper.x;
    const cy = TABLE_Y + bumper.y;
    if (bumper.flash > 0.05) {
      glowCircle(ctx, cx, cy, bumper.r, bumper.color, 0.5 + bumper.flash * 0.5);
    }
    ctx.save();
    const grad = ctx.createRadialGradient(cx - 6, cy - 8, 2, cx, cy, bumper.r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, bumper.color);
    grad.addColorStop(1, '#1a1030');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, bumper.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '700 15px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bumper.label, cx, cy);
    ctx.restore();
  }
}

function drawTargets(renderer, table) {
  const ctx = renderer.ctx;
  for (let i = 0; i < table.targets.length; i++) {
    const target = table.targets[i];
    const x = TABLE_X + target.x;
    const y = TABLE_Y + target.y;
    ctx.save();
    if (target.down) {
      ctx.fillStyle = '#1a2044';
      ctx.fillRect(x, y + target.h - 8, target.w, 8);
      ctx.strokeStyle = '#2c3560';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y + target.h - 8, target.w, 8);
    } else {
      const grad = ctx.createLinearGradient(x, y, x, y + target.h);
      grad.addColorStop(0, '#ffe9a8');
      grad.addColorStop(1, '#ff9f1c');
      ctx.fillStyle = grad;
      roundRect(ctx, x, y, target.w, target.h, 5);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#7a4d00';
      ctx.stroke();
      ctx.fillStyle = '#7a4d00';
      ctx.font = '700 13px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('' + (i + 1), x + target.w / 2, y + target.h / 2 + 1);
    }
    ctx.restore();
  }
  // Bank label.
  ctx.save();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 13px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('DROP', TABLE_X + 79, TABLE_Y + 372);
  ctx.fillText('TARGETS', TABLE_X + 79, TABLE_Y + 388);
  ctx.restore();
}

function drawSpinner(renderer, table) {
  const ctx = renderer.ctx;
  const spinner = table.spinner;
  const cx = TABLE_X + spinner.x;
  const cy = TABLE_Y + spinner.y;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(spinner.angle);
  ctx.fillStyle = '#e8ecff';
  roundRect(ctx, -3, -spinner.len, 6, spinner.len * 2, 3);
  ctx.fill();
  ctx.fillStyle = PALETTE.red;
  ctx.beginPath();
  ctx.arc(0, -spinner.len + 6, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, spinner.len - 6, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 12px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('SPINNER', cx, cy + spinner.len + 18);
  ctx.restore();
}

function drawKickout(renderer, table) {
  const ctx = renderer.ctx;
  const kickout = table.kickout;
  const cx = TABLE_X + kickout.x;
  const cy = TABLE_Y + kickout.y;
  ctx.save();
  if (kickout.flash > 0.05) {
    glowCircle(ctx, cx, cy, kickout.r, PALETTE.green, kickout.flash);
  }
  ctx.beginPath();
  ctx.arc(cx, cy, kickout.r, 0, Math.PI * 2);
  ctx.fillStyle = '#05070f';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.green;
  ctx.shadowColor = PALETTE.green;
  ctx.shadowBlur = 12;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.green;
  ctx.font = '700 11px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NOVA', cx, cy - 5);
  ctx.fillText('HOLE', cx, cy + 8);
  ctx.restore();
}

function drawRamp(renderer, table, novaMode) {
  const ctx = renderer.ctx;
  const path = table.ramp;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(TABLE_X + path[0].x, TABLE_Y + path[0].y);
  for (let i = 1; i < path.length; i++) {
    ctx.lineTo(TABLE_X + path[i].x, TABLE_Y + path[i].y);
  }
  ctx.lineWidth = 16;
  ctx.strokeStyle = 'rgba(124,92,255,0.28)';
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = table.rampFlash > 0.05 ? '#e6dcff' : '#7C5CFF';
  ctx.shadowColor = '#7C5CFF';
  ctx.shadowBlur = table.rampFlash > 0.05 ? 16 : 6;
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#b7a6ff';
  ctx.font = '700 13px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('RAMP 1000', TABLE_X + 482, TABLE_Y + 100);
  ctx.restore();
  void novaMode;
}

function drawSlings(renderer, table) {
  const ctx = renderer.ctx;
  for (let i = 0; i < table.slings.length; i++) {
    const sling = table.slings[i];
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(TABLE_X + sling.points[0].x, TABLE_Y + sling.points[0].y);
    ctx.lineTo(TABLE_X + sling.points[1].x, TABLE_Y + sling.points[1].y);
    ctx.lineTo(TABLE_X + sling.points[2].x, TABLE_Y + sling.points[2].y);
    ctx.closePath();
    ctx.fillStyle = sling.flash > 0.05 ? '#ff8fb0' : '#2a2150';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = sling.flash > 0.05 ? '#ff4fd8' : '#4a3a8c';
    ctx.shadowColor = '#ff4fd8';
    ctx.shadowBlur = sling.flash > 0.05 ? 14 : 0;
    ctx.stroke();
    ctx.restore();
  }
}

function drawFlippers(renderer, flippers) {
  const ctx = renderer.ctx;
  const sides = ['left', 'right'];
  for (let i = 0; i < sides.length; i++) {
    const flipper = flippers[sides[i]];
    const tip = flipperTip(flipper);
    const x1 = TABLE_X + flipper.x;
    const y1 = TABLE_Y + flipper.y;
    const x2 = TABLE_X + tip.x;
    const y2 = TABLE_Y + tip.y;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 15;
    ctx.strokeStyle = '#7a4d00';
    ctx.beginPath();
    ctx.moveTo(x1, y1 + 2);
    ctx.lineTo(x2, y2 + 2);
    ctx.stroke();
    ctx.lineWidth = 12;
    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, '#ffe9a8');
    grad.addColorStop(1, PALETTE.flipper);
    ctx.strokeStyle = grad;
    ctx.shadowColor = PALETTE.gold;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(x1, y1, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3c4';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#7a4d00';
    ctx.stroke();
    ctx.restore();
  }
}

function drawBalls(renderer, balls, novaMode) {
  const ctx = renderer.ctx;
  for (let i = 0; i < balls.length; i++) {
    const ball = balls[i];
    if (ball.stuck) {
      continue;
    }
    const cx = TABLE_X + ball.x;
    const cy = TABLE_Y + ball.y;
    // Trail.
    if (ball.trail && ball.trail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let j = 1; j < ball.trail.length; j++) {
        const a = j / ball.trail.length;
        ctx.strokeStyle = 'rgba(159,216,255,' + (a * 0.5).toFixed(2) + ')';
        ctx.lineWidth = 2 + a * 5;
        ctx.beginPath();
        ctx.moveTo(TABLE_X + ball.trail[j - 1].x, TABLE_Y + ball.trail[j - 1].y);
        ctx.lineTo(TABLE_X + ball.trail[j].x, TABLE_Y + ball.trail[j].y);
        ctx.stroke();
      }
      ctx.restore();
    }
    glowCircle(ctx, cx, cy, ball.r, novaMode ? '#ff9ff0' : PALETTE.ballGlow, 0.7);
    ctx.save();
    const grad = ctx.createRadialGradient(cx - 3, cy - 4, 1, cx, cy, ball.r + 1);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.6, '#dfe9ff');
    grad.addColorStop(1, '#7d92c4');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(20,30,60,0.6)';
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(renderer, particles) {
  const ctx = renderer.ctx;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(TABLE_X + p.x, TABLE_Y + p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPopups(renderer, popups) {
  const ctx = renderer.ctx;
  for (let i = 0; i < popups.length; i++) {
    const popup = popups[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, popup.life / popup.maxLife);
    ctx.fillStyle = popup.color || PALETTE.gold;
    ctx.font = '700 ' + popup.size + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.shadowColor = popup.color || PALETTE.gold;
    ctx.shadowBlur = 12;
    ctx.fillText(popup.text, TABLE_X + popup.x, TABLE_Y + popup.y);
    ctx.restore();
  }
}

function drawPlunger(renderer, power, phase) {
  const ctx = renderer.ctx;
  const x = TABLE_X + 547;
  const y0 = TABLE_Y + 560;
  const y1 = TABLE_Y + 740;
  ctx.save();
  ctx.fillStyle = '#1a2044';
  roundRect(ctx, x - 11, y0, 22, y1 - y0, 8);
  ctx.fill();
  ctx.strokeStyle = '#39406e';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Power bar.
  const h = (y1 - y0) * power;
  const grad = ctx.createLinearGradient(0, y1, 0, y0);
  grad.addColorStop(0, '#3dff9e');
  grad.addColorStop(0.6, '#ffc93c');
  grad.addColorStop(1, '#ff5a6e');
  ctx.fillStyle = grad;
  roundRect(ctx, x - 7, y1 - h, 14, h, 6);
  ctx.fill();
  // Spring handle.
  const hy = y1 - 14 - power * 120;
  ctx.fillStyle = '#c8d2f0';
  roundRect(ctx, x - 12, hy, 24, 16, 5);
  ctx.fill();
  ctx.strokeStyle = '#5a648c';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (phase === 'ready') {
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 14px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('HOLD SPACE', x, y0 - 14);
    ctx.fillText('TO LAUNCH', x, y0 + 4);
  }
  ctx.restore();
}

function drawDrainWarning(renderer, score) {
  if (score.ballSaveTimer <= 0) {
    return;
  }
  const ctx = renderer.ctx;
  ctx.save();
  ctx.fillStyle = PALETTE.green;
  ctx.font = '700 16px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('BALL SAVE ' + Math.ceil(score.ballSaveTimer) + 's', TABLE_X + 282, TABLE_Y + 688);
  ctx.restore();
}

function drawPanel(renderer, game) {
  const ctx = renderer.ctx;
  const score = game.score;
  const x = PANEL_X;
  const w = FIELD.width - PANEL_X - 24;
  // Panel body.
  ctx.save();
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, 18, w, 764, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  let y = 62;
  ctx.save();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 15px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('SCORE', x + 28, y);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 54px ' + FONT;
  ctx.fillText(String(score.points).replace(/\B(?=(\d{3})+(?!\d))/g, ','), x + 28, y + 58);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 15px ' + FONT;
  ctx.fillText('BEST  ' + String(score.best).replace(/\B(?=(\d{3})+(?!\d))/g, ','), x + 28, y + 92);
  y += 128;
  // Multiplier and balls.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 15px ' + FONT;
  ctx.fillText('MULTIPLIER', x + 28, y);
  ctx.fillStyle = score.multiplier > 1 ? PALETTE.gold : PALETTE.text;
  ctx.font = '700 34px ' + FONT;
  ctx.fillText('x' + score.multiplier, x + 28, y + 38);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 15px ' + FONT;
  ctx.fillText('BALLS LEFT', x + 230, y);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 34px ' + FONT;
  ctx.fillText('' + Math.max(0, score.ballsLeft), x + 230, y + 38);
  y += 66;
  // NOVA letters.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 15px ' + FONT;
  ctx.fillText('NOVA LANES', x + 28, y);
  y += 12;
  for (let i = 0; i < game.table.lanes.length; i++) {
    const lane = game.table.lanes[i];
    const lx = x + 44 + i * 56;
    ctx.save();
    ctx.beginPath();
    ctx.arc(lx, y + 22, 20, 0, Math.PI * 2);
    ctx.fillStyle = lane.lit ? '#3a2c00' : '#12172f';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = lane.lit ? PALETTE.gold : '#39406e';
    if (lane.lit) {
      ctx.shadowColor = PALETTE.gold;
      ctx.shadowBlur = 12;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = lane.lit ? PALETTE.gold : '#8b93b8';
    ctx.font = '700 22px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lane.letter, lx, y + 23);
    ctx.restore();
  }
  y += 62;
  // Locks.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 15px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('NOVA HOLE LOCKS', x + 28, y);
  y += 12;
  for (let i = 0; i < 3; i++) {
    const lx = x + 44 + i * 56;
    ctx.save();
    ctx.beginPath();
    ctx.arc(lx, y + 22, 20, 0, Math.PI * 2);
    ctx.fillStyle = i < score.locks ? '#062b18' : '#12172f';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = i < score.locks ? PALETTE.green : '#39406e';
    if (i < score.locks) {
      ctx.shadowColor = PALETTE.green;
      ctx.shadowBlur = 12;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = i < score.locks ? PALETTE.green : '#8b93b8';
    ctx.font = '700 20px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('●', lx, y + 23);
    ctx.restore();
  }
  y += 62;
  // Mode banner.
  ctx.save();
  const novaOn = score.novaTimer > 0;
  const multiOn = score.multiball;
  ctx.fillStyle = novaOn ? '#3a2c00' : multiOn ? '#2b0a2e' : '#12172f';
  roundRect(ctx, x + 28, y, w - 56, 64, 10);
  ctx.fill();
  ctx.strokeStyle = novaOn ? PALETTE.gold : multiOn ? PALETTE.railHot : '#39406e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = novaOn ? PALETTE.gold : multiOn ? PALETTE.railHot : PALETTE.text;
  ctx.font = '700 20px ' + FONT;
  ctx.textAlign = 'center';
  const banner = novaOn
    ? 'NOVA MODE x2 — ' + Math.ceil(score.novaTimer) + 's'
    : multiOn
      ? 'MULTIBALL — ' + score.multiballBalls + ' BALLS'
      : 'LIGHT N-O-V-A FOR NOVA MODE';
  ctx.fillText(banner, x + w / 2, y + 27);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 14px ' + FONT;
  const sub = novaOn
    ? 'Every point doubled'
    : multiOn
      ? 'Jackpot at the Nova Hole: 10,000+'
      : 'Lock 3 balls in the Nova Hole for multiball';
  ctx.fillText(sub, x + w / 2, y + 50);
  ctx.restore();
  y += 92;
  // How to score.
  ctx.save();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 15px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('HOW TO SCORE', x + 28, y);
  ctx.fillStyle = '#c6cdea';
  ctx.font = '500 15px ' + FONT;
  const lines = [
    'Bumpers 100  ·  Slings 50  ·  Targets 250',
    'Rollover lane 500  ·  Spinner 100 / spin',
    'Ramp 1000  ·  Orbit 750  ·  Nova Hole 1,500',
    'Drop bank 2,500  ·  Skillshot 5,000',
    'Ramp + orbit raise the multiplier to x5',
  ];
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], x + 28, y + 26 + i * 24);
  }
  y += 26 + lines.length * 24 + 14;
  // Controls.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 15px ' + FONT;
  ctx.fillText('CONTROLS', x + 28, y);
  ctx.fillStyle = '#c6cdea';
  ctx.font = '500 15px ' + FONT;
  const controls = [
    'Z / ←  left flipper      / / →  right flipper',
    'SPACE hold + release  launch the ball',
    'Mouse: click a side to flip, hold the lane to launch',
    'A / D  nudge (3 quick nudges = TILT)',
    'P  pause    M  sound    R  restart',
  ];
  for (let i = 0; i < controls.length; i++) {
    ctx.fillText(controls[i], x + 28, y + 26 + i * 24);
  }
  ctx.restore();
}

function drawOverlay(renderer, game) {
  const ctx = renderer.ctx;
  const phase = game.phase;
  if (phase !== 'title' && phase !== 'gameover' && !game.paused && !game.tilted) {
    return;
  }
  ctx.save();
  ctx.fillStyle = 'rgba(5,7,15,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  if (phase === 'title') {
    ctx.fillStyle = '#39d5ff';
    ctx.font = '700 26px ' + FONT;
    ctx.fillText('A NEON TABLE UNDER THE NORTHERN LIGHTS', FIELD.width / 2, 218);
    ctx.save();
    ctx.shadowColor = '#ff4fd8';
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 84px ' + FONT;
    ctx.fillText('NOVA DRIFT', FIELD.width / 2, 310);
    ctx.restore();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 34px ' + FONT;
    ctx.fillText('P I N B A L L', FIELD.width / 2, 360);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '500 22px ' + FONT;
    ctx.fillText('Flippers, bumpers, ramps, multiball — and a score worth chasing.', FIELD.width / 2, 420);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '500 19px ' + FONT;
    ctx.fillText('Press SPACE or click to launch your first ball', FIELD.width / 2, 470);
    ctx.fillText('Z / ← and / / → flip  ·  A / D nudge  ·  P pause  ·  M sound', FIELD.width / 2, 506);
    if (game.score.best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '700 20px ' + FONT;
      ctx.fillText('BEST  ' + String(game.score.best).replace(/\B(?=(\d{3})+(?!\d))/g, ','), FIELD.width / 2, 552);
    }
  } else if (phase === 'gameover') {
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 64px ' + FONT;
    ctx.fillText('GAME OVER', FIELD.width / 2, 300);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 40px ' + FONT;
    ctx.fillText('SCORE  ' + String(game.score.points).replace(/\B(?=(\d{3})+(?!\d))/g, ','), FIELD.width / 2, 372);
    if (game.score.newBest) {
      ctx.fillStyle = PALETTE.green;
      ctx.font = '700 26px ' + FONT;
      ctx.fillText('★ NEW BEST SCORE ★', FIELD.width / 2, 424);
    } else {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '500 20px ' + FONT;
      ctx.fillText('BEST  ' + String(game.score.best).replace(/\B(?=(\d{3})+(?!\d))/g, ','), FIELD.width / 2, 424);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = '500 21px ' + FONT;
    ctx.fillText('Press R or click to play again', FIELD.width / 2, 486);
  } else if (game.tilted) {
    ctx.fillStyle = PALETTE.red;
    ctx.font = '700 72px ' + FONT;
    ctx.fillText('TILT!', FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '500 22px ' + FONT;
    ctx.fillText('Easy on the nudging — flippers back in a moment.', FIELD.width / 2, 390);
  } else if (game.paused) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 64px ' + FONT;
    ctx.fillText('PAUSED', FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '500 21px ' + FONT;
    ctx.fillText('Press P to keep playing', FIELD.width / 2, 390);
  }
  ctx.restore();
}

export function draw(renderer, game) {
  renderer.time += 1 / 60;
  const ctx = renderer.ctx;
  ctx.save();
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  const novaMode = game.score.novaTimer > 0;
  drawBackground(renderer, novaMode);
  drawTableShell(renderer, game.table, novaMode);
  drawRamp(renderer, game.table, novaMode);
  drawLanes(renderer, game.table);
  drawBumpers(renderer, game.table);
  drawTargets(renderer, game.table);
  drawSpinner(renderer, game.table);
  drawKickout(renderer, game.table);
  drawSlings(renderer, game.table);
  drawFlippers(renderer, game.flippers);
  drawBalls(renderer, game.balls, novaMode);
  drawParticles(renderer, game.particles);
  drawPopups(renderer, game.popups);
  drawPlunger(renderer, game.plungerPower, game.phase);
  drawDrainWarning(renderer, game.score);
  ctx.restore();
  drawPanel(renderer, game);
  drawOverlay(renderer, game);
}
