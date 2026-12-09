// Nova Drift Pinball: the table itself. It owns every fixed feature of the
// playfield — walls, bumpers, lanes, targets, the ramp, the spinner, the
// kickout hole and the slingshots — and answers the one question the game
// loop asks each step: what did this ball just touch?

import {
  TABLE,
  outlineSegments,
  lowerWalls,
  bumperDefs,
  laneDefs,
  targetDefs,
  spinnerDef,
  kickoutDef,
  rampPath,
  rampEntrance,
  slingDefs,
  flipperDefs,
  POINTS,
} from './config.js';
import { collideSegment, collideCircle, insideCircle, insideTriangle, circleHitsRect } from './physics.js';

export function makeTable() {
  const walls = [];
  const outline = outlineSegments();
  for (let i = 0; i < outline.length; i++) {
    walls.push(outline[i]);
  }
  const lower = lowerWalls();
  for (let i = 0; i < lower.length; i++) {
    walls.push(lower[i]);
  }
  const bumpers = bumperDefs();
  for (let i = 0; i < bumpers.length; i++) {
    bumpers[i].flash = 0;
    bumpers[i].hits = 0;
  }
  const lanes = laneDefs();
  for (let i = 0; i < lanes.length; i++) {
    lanes[i].lit = false;
    lanes[i].flash = 0;
  }
  const targets = targetDefs();
  const spinner = spinnerDef();
  const kickout = kickoutDef();
  kickout.flash = 0;
  const ramp = rampPath();
  const entrance = rampEntrance();
  const slings = slingDefs();
  for (let i = 0; i < slings.length; i++) {
    slings[i].flash = 0;
    slings[i].cooldown = 0;
  }
  const flippers = flipperDefs();
  return {
    walls: walls,
    bumpers: bumpers,
    lanes: lanes,
    targets: targets,
    spinner: spinner,
    kickout: kickout,
    ramp: ramp,
    rampEntrance: entrance,
    slings: slings,
    flippers: flippers,
    rampFlash: 0,
    orbitFlash: 0,
  };
}

// Reset the lights and targets for a new ball, keeping the score.
export function resetTableLights(table) {
  for (let i = 0; i < table.lanes.length; i++) {
    table.lanes[i].lit = false;
  }
  for (let i = 0; i < table.targets.length; i++) {
    table.targets[i].down = false;
  }
  table.spinner.angle = 0;
  table.spinner.spin = 0;
}

// Every lane lit means NOVA is complete.
export function novaComplete(table) {
  for (let i = 0; i < table.lanes.length; i++) {
    if (!table.lanes[i].lit) {
      return false;
    }
  }
  return true;
}

// Every target down means the bank is complete.
export function bankComplete(table) {
  for (let i = 0; i < table.targets.length; i++) {
    if (!table.targets[i].down) {
      return false;
    }
  }
  return true;
}

// Collide one ball with the fixed walls. Returns nothing; the ball moves.
export function collideWalls(table, ball) {
  for (let i = 0; i < table.walls.length; i++) {
    collideSegment(ball, table.walls[i], null);
  }
}

// Collide one ball with the bumpers. `onHit` is called with the bumper and
// the points it is worth, so the game can score, flash and play a sound.
export function collideBumpers(table, ball, onHit) {
  for (let i = 0; i < table.bumpers.length; i++) {
    const bumper = table.bumpers[i];
    if (collideCircle(ball, bumper.x, bumper.y, bumper.r, 1.15)) {
      bumper.flash = 1;
      bumper.hits += 1;
      if (onHit) {
        onHit(bumper, POINTS.bumper);
      }
    }
    if (bumper.flash > 0) {
      bumper.flash = Math.max(0, bumper.flash - 0.06);
    }
  }
}

// Check the rollover lanes, the spinner, the kickout hole and the ramp
// entrance for one ball. Each trigger calls its handler once per pass.
export function checkTriggers(table, ball, handlers) {
  for (let i = 0; i < table.lanes.length; i++) {
    const lane = table.lanes[i];
    if (!lane.lit && insideCircle(ball, lane.x, lane.y, lane.r + ball.r)) {
      lane.lit = true;
      lane.flash = 1;
      if (handlers.lane) {
        handlers.lane(lane);
      }
    }
    if (lane.flash > 0) {
      lane.flash = Math.max(0, lane.flash - 0.03);
    }
  }
  // The spinner spins while the ball pushes through its lane.
  const spinner = table.spinner;
  const dx = ball.x - spinner.x;
  const dy = ball.y - spinner.y;
  if (Math.abs(dx) < 14 && Math.abs(dy) < spinner.len && Math.abs(ball.vy) > 60) {
    spinner.spin = Math.max(spinner.spin, Math.min(24, Math.abs(ball.vy) / 60));
    if (handlers.spinner) {
      handlers.spinner(spinner);
    }
  }
  if (Math.abs(spinner.spin) > 0.1) {
    spinner.angle += spinner.spin * 0.09;
    spinner.spin *= 0.94;
  } else {
    spinner.spin = 0;
  }
  // The kickout hole swallows a slow ball; a fast one rolls over it.
  const kickout = table.kickout;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 900 && insideCircle(ball, kickout.x, kickout.y, kickout.r)) {
    if (handlers.kickout) {
      handlers.kickout(kickout);
    }
  }
  if (kickout.flash > 0) {
    kickout.flash = Math.max(0, kickout.flash - 0.02);
  }
  // The ramp entrance only takes a ball that is moving up the left side.
  const entrance = table.rampEntrance;
  if (ball.vy < -260 && insideCircle(ball, entrance.x, entrance.y, entrance.r)) {
    if (handlers.ramp) {
      handlers.ramp();
    }
  }
  if (table.rampFlash > 0) {
    table.rampFlash = Math.max(0, table.rampFlash - 0.02);
  }
  if (table.orbitFlash > 0) {
    table.orbitFlash = Math.max(0, table.orbitFlash - 0.02);
  }
  // The orbit: a ball that went over the top (armed up there) and now comes
  // down the left side fast has made the full loop and earns the orbit bonus.
  if (handlers.orbitArmed && ball.x < 110 && ball.y > 180 && ball.y < 320 && ball.vy > 400) {
    if (handlers.orbit) {
      handlers.orbit();
    }
  }
}

// Collide one ball with the drop targets. A hit knocks the target down.
export function collideTargets(table, ball, onHit) {
  for (let i = 0; i < table.targets.length; i++) {
    const target = table.targets[i];
    if (target.down) {
      continue;
    }
    if (circleHitsRect(ball, target)) {
      target.down = true;
      target.flash = 1;
      // The ball bounces off the target face instead of passing through.
      ball.vx = -ball.vx * 0.5;
      ball.vy = Math.min(ball.vy, -160);
      if (onHit) {
        onHit(target, POINTS.target);
      }
    }
    if (target.flash > 0) {
      target.flash = Math.max(0, target.flash - 0.05);
    }
  }
}

// Collide one ball with the slingshots. A hit kicks the ball away and the
// sling flashes; the cooldown keeps one touch from firing twice.
export function collideSlings(table, ball, onHit) {
  for (let i = 0; i < table.slings.length; i++) {
    const sling = table.slings[i];
    if (sling.cooldown > 0) {
      sling.cooldown -= 1;
      continue;
    }
    if (insideTriangle(ball.x, ball.y, sling.points)) {
      sling.flash = 1;
      sling.cooldown = 12;
      if (sling.side === 'left') {
        ball.vx += 420;
        ball.vy -= 260;
      } else {
        ball.vx -= 420;
        ball.vy -= 260;
      }
      if (onHit) {
        onHit(sling, POINTS.sling);
      }
    }
    if (sling.flash > 0) {
      sling.flash = Math.max(0, sling.flash - 0.08);
    }
  }
}

// The ramp path, as a point at distance t (0 to 1) along the polyline.
export function rampPointAt(table, t) {
  const path = table.ramp;
  let total = 0;
  const lengths = [];
  for (let i = 0; i < path.length - 1; i++) {
    const len = Math.hypot(path[i + 1].x - path[i].x, path[i + 1].y - path[i].y);
    lengths.push(len);
    total += len;
  }
  let want = t * total;
  for (let i = 0; i < lengths.length; i++) {
    if (want <= lengths[i] || i === lengths.length - 1) {
      const f = lengths[i] > 0 ? want / lengths[i] : 0;
      return {
        x: path[i].x + (path[i + 1].x - path[i].x) * f,
        y: path[i].y + (path[i + 1].y - path[i].y) * f,
      };
    }
    want -= lengths[i];
  }
  const last = path[path.length - 1];
  return { x: last.x, y: last.y };
}

export { TABLE };
