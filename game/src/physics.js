// Nova Drift Pinball: the physics core. A ball is a circle with a position and
// a velocity; the table is a list of wall segments, round bumpers and moving
// flipper segments. Everything here is plain arithmetic, no library, and the
// step is fixed, so the same inputs always give the same motion.

export function makeBall(x, y) {
  return { x: x, y: y, vx: 0, vy: 0, r: 9, stuck: false, rampT: -1, trail: [] };
}

export function clampSpeed(ball, max) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > max) {
    ball.vx = (ball.vx / speed) * max;
    ball.vy = (ball.vy / speed) * max;
  }
}

// Move the ball one fixed step under gravity and drag.
export function integrate(ball, dt, gravity, drag) {
  ball.vy += gravity * dt;
  const dragFactor = 1 - drag * dt;
  ball.vx *= dragFactor;
  ball.vy *= dragFactor;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  clampSpeed(ball, 2600);
}

// The closest point on segment (ax, ay)-(bx, by) to (px, py).
export function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 0) {
    t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
    if (t < 0) {
      t = 0;
    } else if (t > 1) {
      t = 1;
    }
  }
  return { x: ax + dx * t, y: ay + dy * t, t: t };
}

// Push the ball out of a wall segment and bounce it. Returns true when the
// ball touched the wall. `pointVel` is the velocity of the wall point itself
// (zero for a fixed wall, the flipper tip speed for a flipper), so a moving
// flipper throws the ball instead of just blocking it.
export function collideSegment(ball, seg, pointVel) {
  const closest = closestOnSegment(ball.x, ball.y, seg.ax, seg.ay, seg.bx, seg.by);
  let dx = ball.x - closest.x;
  let dy = ball.y - closest.y;
  let dist = Math.hypot(dx, dy);
  if (dist >= ball.r) {
    return false;
  }
  if (dist < 0.0001) {
    dx = 0;
    dy = -1;
    dist = 0.0001;
  }
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = ball.r - dist;
  ball.x += nx * overlap;
  ball.y += ny * overlap;
  const pvx = pointVel ? pointVel.x : 0;
  const pvy = pointVel ? pointVel.y : 0;
  const rvx = ball.vx - pvx;
  const rvy = ball.vy - pvy;
  const into = rvx * nx + rvy * ny;
  if (into < -60) {
    // A real hit: bounce off the wall, keeping the wall's own motion.
    const bounce = seg.bounce !== undefined ? seg.bounce : 0.42;
    ball.vx -= (1 + bounce) * into * nx;
    ball.vy -= (1 + bounce) * into * ny;
    ball.vx += pvx;
    ball.vy += pvy;
    // A flipper also adds a sideways shove along its own direction, which is
    // what makes a well-timed flip send the ball up the table instead of
    // straight up.
    if (pointVel && pointVel.kick) {
      ball.vx += pointVel.kick.x;
      ball.vy += pointVel.kick.y;
    }
  } else if (into < 0) {
    // Rolling along the wall: take the into-the-wall part of the velocity
    // away without a bounce, so the ball slides instead of losing its speed
    // to a bounce every step. This is what lets a launched ball ride the
    // top arc around instead of falling back down the plunger lane.
    ball.vx -= into * nx;
    ball.vy -= into * ny;
  }
  return true;
}

// Push the ball out of a round bumper and bounce it. Returns true on touch.
export function collideCircle(ball, cx, cy, radius, bounce) {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const dist = Math.hypot(dx, dy);
  const minDist = ball.r + radius;
  if (dist >= minDist || dist < 0.0001) {
    return false;
  }
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = cx + nx * minDist;
  ball.y = cy + ny * minDist;
  const into = ball.vx * nx + ball.vy * ny;
  if (into < 0) {
    const b = bounce !== undefined ? bounce : 0.9;
    ball.vx -= (1 + b) * into * nx;
    ball.vy -= (1 + b) * into * ny;
  }
  return true;
}

// Test whether the ball's centre is inside a circle (rollover lanes,
// kickout hole, ramp entrance): no bounce, just a trigger.
export function insideCircle(ball, cx, cy, radius) {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  return dx * dx + dy * dy < radius * radius;
}

// Test whether a point is inside a triangle (slingshots), by the barycentric
// sign method: the point is inside when it is on the same side of every edge.
export function insideTriangle(px, py, tri) {
  const sign = function (x1, y1, x2, y2, x3, y3) {
    return (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3);
  };
  const a = tri[0];
  const b = tri[1];
  const c = tri[2];
  const d1 = sign(px, py, a.x, a.y, b.x, b.y);
  const d2 = sign(px, py, b.x, b.y, c.x, c.y);
  const d3 = sign(px, py, c.x, c.y, a.x, a.y);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  if (hasNeg && hasPos) {
    return false;
  }
  return true;
}

// Test whether the ball overlaps an axis-aligned rectangle (drop targets).
export function circleHitsRect(ball, rect) {
  let cx = ball.x;
  let cy = ball.y;
  if (cx < rect.x) {
    cx = rect.x;
  } else if (cx > rect.x + rect.w) {
    cx = rect.x + rect.w;
  }
  if (cy < rect.y) {
    cy = rect.y;
  } else if (cy > rect.y + rect.h) {
    cy = rect.y + rect.h;
  }
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  return dx * dx + dy * dy < ball.r * ball.r;
}

// A tiny deterministic random generator (mulberry32) so the starfield and
// attract sparkles look the same on every load.
export function makeRandom(seed) {
  let state = seed >>> 0;
  return function () {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
