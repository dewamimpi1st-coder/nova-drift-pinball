// Nova Drift Pinball: the flippers. A flipper is a segment that swings from
// its rest angle to its up angle and back. While it swings, the point where
// it touches the ball moves, and the physics core turns that motion into a
// throw — which is why a flipper that is already up does nothing, and a
// flipper caught mid-swing hits hardest.

import { closestOnSegment } from './physics.js';

export function makeFlippers(defs) {
  return {
    left: {
      x: defs.left.x,
      y: defs.left.y,
      length: defs.left.length,
      rest: defs.left.rest,
      up: defs.left.up,
      angle: defs.left.rest,
      target: defs.left.rest,
      angularVel: 0,
      pressed: false,
    },
    right: {
      x: defs.right.x,
      y: defs.right.y,
      length: defs.right.length,
      rest: defs.right.rest,
      up: defs.right.up,
      angle: defs.right.rest,
      target: defs.right.rest,
      angularVel: 0,
      pressed: false,
    },
  };
}

export function flipperTip(flipper) {
  return {
    x: flipper.x + Math.cos(flipper.angle) * flipper.length,
    y: flipper.y + Math.sin(flipper.angle) * flipper.length,
  };
}

export function flipperSegment(flipper) {
  const tip = flipperTip(flipper);
  return { ax: flipper.x, ay: flipper.y, bx: tip.x, by: tip.y, bounce: 0.3 };
}

// Swing one flipper toward its target angle. The up swing is fast and the
// return is slower, which is what makes a flip feel like a snap.
export function updateFlipper(flipper, dt, tilt) {
  let speed = 0;
  if (tilt) {
    flipper.target = flipper.rest;
    speed = 10;
  } else if (flipper.pressed) {
    flipper.target = flipper.up;
    speed = 26;
  } else {
    flipper.target = flipper.rest;
    speed = 14;
  }
  const before = flipper.angle;
  const diff = flipper.target - flipper.angle;
  const step = speed * dt;
  if (diff > step) {
    flipper.angle += step;
  } else if (diff < -step) {
    flipper.angle -= step;
  } else {
    flipper.angle = flipper.target;
  }
  flipper.angularVel = (flipper.angle - before) / dt;
}

// Collide one ball with one flipper. The contact point's velocity comes from
// the flipper's swing, so a ball met by a rising flipper is thrown up the
// table, and a ball resting on a still flipper just rolls off it.
export function collideFlipper(ball, flipper, power) {
  const seg = flipperSegment(flipper);
  const closest = closestOnSegment(ball.x, ball.y, seg.ax, seg.ay, seg.bx, seg.by);
  const dx = ball.x - closest.x;
  const dy = ball.y - closest.y;
  const dist = Math.hypot(dx, dy);
  if (dist >= ball.r + 7) {
    return false;
  }
  // Velocity of the contact point: perpendicular to the flipper, scaled by
  // how far along the flipper the contact is.
  const along = closest.t * flipper.length;
  const px = -Math.sin(flipper.angle) * flipper.angularVel * along;
  const py = Math.cos(flipper.angle) * flipper.angularVel * along;
  // A rising flipper adds an upward kick along the flipper's own direction.
  let kickX = 0;
  let kickY = 0;
  if (flipper.pressed && flipper.angularVel !== 0) {
    const dir = flipper.angularVel > 0 ? 1 : -1;
    const strength = power * 0.22;
    kickX = Math.cos(flipper.angle) * strength * dir * -1;
    kickY = Math.sin(flipper.angle) * strength * dir * -1 - strength * 0.55;
    if (flipper.x > 300) {
      kickX = -kickX;
    }
  }
  const pointVel = { x: px, y: py, kick: { x: kickX, y: kickY } };
  return collideFlipperSegment(ball, seg, pointVel);
}

function collideFlipperSegment(ball, seg, pointVel) {
  // Same as physics.collideSegment, inlined here so the flipper module owns
  // its own contact math and the import graph stays one way.
  const closest = closestOnSegment(ball.x, ball.y, seg.ax, seg.ay, seg.bx, seg.by);
  let dx = ball.x - closest.x;
  let dy = ball.y - closest.y;
  let dist = Math.hypot(dx, dy);
  if (dist >= ball.r + 7) {
    return false;
  }
  if (dist < 0.0001) {
    dx = 0;
    dy = -1;
    dist = 0.0001;
  }
  const nx = dx / dist;
  const ny = dy / dist;
  const minDist = ball.r + 7;
  const overlap = minDist - dist;
  ball.x += nx * overlap;
  ball.y += ny * overlap;
  const rvx = ball.vx - pointVel.x;
  const rvy = ball.vy - pointVel.y;
  const into = rvx * nx + rvy * ny;
  if (into < -60) {
    const bounce = 0.3;
    ball.vx -= (1 + bounce) * into * nx;
    ball.vy -= (1 + bounce) * into * ny;
    ball.vx += pointVel.x;
    ball.vy += pointVel.y;
    if (pointVel.kick) {
      ball.vx += pointVel.kick.x;
      ball.vy += pointVel.kick.y;
    }
  } else if (into < 0) {
    // Resting or rolling on the flipper: take the into-the-flipper part of
    // the velocity away without a bounce, so the ball sits on the flipper
    // instead of jittering.
    ball.vx -= into * nx;
    ball.vy -= into * ny;
  }
  return true;
}

export function setFlipperPressed(flippers, side, pressed) {
  if (side === 'left') {
    flippers.left.pressed = pressed;
  } else {
    flippers.right.pressed = pressed;
  }
}
