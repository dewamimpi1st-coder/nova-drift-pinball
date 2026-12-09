// Nova Drift Pinball: the game itself. It wires the table, the flippers, the
// score, the sound and the renderer together, runs the fixed-step loop, and
// owns the phases: title, ready (ball in the plunger lane), playing,
// ball-end and game over. It also owns the screenshot poses: `?shot=start`,
// `?shot=play`, `?shot=multiball` and `?shot=end` put the table in a fixed,
// deterministic state, the same way the kit's starter does, so the
// screenshots are real renders of the game's own code.

import { FIELD, TABLE, STEP, POINTS, plungerRest } from './config.js';
import { makeBall, integrate, clampSpeed } from './physics.js';
import { makeTable, resetTableLights, novaComplete, bankComplete, collideWalls, collideBumpers, checkTriggers, collideTargets, collideSlings, rampPointAt } from './table.js';
import { makeScore, addPoints, raiseMultiplier, startNovaMode, serveBall, drainBall, lockBall, jackpot, tickScore } from './scoring.js';
import { makeFlippers, updateFlipper, collideFlipper, setFlipperPressed } from './flippers.js';
import { makeAudio, ensureAudio, playFlipper, playBumper, playSling, playTarget, playLane, playRamp, playOrbit, playKickout, playLaunch, playDrain, playSave, playNovaMode, playMultiball, playJackpot, playGameOver, toggleMute } from './audio.js';
import { makeInput, bindInput, consumeFlag } from './input.js';
import { makeRenderer, draw } from './render.js';

function makePopup(x, y, text, color, size) {
  return { x: x, y: y, text: text, color: color || '#ffc93c', size: size || 22, life: 1.2, maxLife: 1.2 };
}

function burst(particles, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.6);
    particles.push({
      x: x,
      y: y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      size: 2 + Math.random() * 3,
      color: color,
      life: 0.6 + Math.random() * 0.4,
      maxLife: 1,
    });
  }
}

export function createGame(canvas) {
  const table = makeTable();
  const flippers = makeFlippers(table.flippers);
  const score = makeScore();
  const audio = makeAudio();
  const input = makeInput();
  const renderer = makeRenderer(canvas);
  const game = {
    table: table,
    flippers: flippers,
    score: score,
    audio: audio,
    input: input,
    renderer: renderer,
    balls: [],
    particles: [],
    popups: [],
    phase: 'title',
    paused: false,
    tilted: false,
    tiltTimer: 0,
    nudges: [],
    plungerPower: 0,
    plungerCharging: false,
    shake: 0,
    kickoutTimer: 0,
    kickoutBall: null,
    rampBall: null,
    rampT: 0,
    orbitCooldown: 0,
    orbitArmed: false,
    spinnerCooldown: 0,
    skillshotOpen: false,
    statusEl: null,
    time: 0,
  };
  bindInput(input, canvas, function () {
    ensureAudio(audio);
  });
  return game;
}

// Put one ball in the plunger lane and wait for the launch.
export function serveNewBall(game) {
  const rest = plungerRest();
  const ball = makeBall(rest.x, rest.y);
  ball.stuck = true;
  game.balls = [ball];
  game.phase = 'ready';
  game.plungerPower = 0;
  game.plungerCharging = false;
  serveBall(game.score);
  game.skillshotOpen = true;
}

// Launch the ball in the lane with the charged power.
function launchBall(game) {
  const ball = game.balls[0];
  if (!ball || !ball.stuck) {
    return;
  }
  const power = 0.35 + game.plungerPower * 0.65;
  ball.stuck = false;
  ball.vy = -TABLE.plungerMax * power;
  ball.vx = 0;
  game.phase = 'playing';
  game.plungerPower = 0;
  game.plungerCharging = false;
  playLaunch(game.audio);
}

// A ball drained below the flippers.
function handleDrain(game, ball) {
  const index = game.balls.indexOf(ball);
  if (index >= 0) {
    game.balls.splice(index, 1);
  }
  const result = drainBall(game.score);
  if (result === 'saved') {
    playSave(game.audio);
    game.popups.push(makePopup(282, 700, 'BALL SAVED!', '#3dff9e', 30));
    serveNewBall(game);
    return;
  }
  playDrain(game.audio);
  burst(game.particles, ball.x, 760, '#ff5a6e', 18, 220);
  if (result === 'over') {
    game.phase = 'gameover';
    playGameOver(game.audio);
    return;
  }
  if (game.balls.length === 0) {
    resetTableLights(game.table);
    serveNewBall(game);
  }
}

// The Nova Hole swallowed a ball: lock it, or pay the jackpot in multiball.
function handleKickout(game, ball) {
  const index = game.balls.indexOf(ball);
  if (index >= 0) {
    game.balls.splice(index, 1);
  }
  ball.stuck = true;
  game.kickoutBall = ball;
  game.kickoutTimer = 0.9;
  game.table.kickout.flash = 1;
  playKickout(game.audio);
  burst(game.particles, game.table.kickout.x, game.table.kickout.y, '#3dff9e', 16, 200);
  if (game.score.multiball) {
    const value = jackpot(game.score);
    game.popups.push(makePopup(282, 330, 'JACKPOT ' + value, '#3dff9e', 30));
    playJackpot(game.audio);
    return;
  }
  const result = lockBall(game.score);
  if (result === 'multiball') {
    game.popups.push(makePopup(282, 330, 'MULTIBALL!', '#ff4fd8', 34));
    playMultiball(game.audio);
    const rest = plungerRest();
    for (let i = 0; i < 3; i++) {
      const extra = makeBall(rest.x - 20 + i * 20, rest.y - 40 - i * 30);
      extra.vy = -900 - i * 260;
      extra.vx = (i - 1) * 160;
      game.balls.push(extra);
    }
    game.score.multiballBalls = 3;
    game.phase = 'playing';
  } else {
    const awarded = addPoints(game.score, POINTS.lock, 'LOCK ' + game.score.locks + '/3');
    game.popups.push(makePopup(282, 330, 'BALL ' + game.score.locks + ' LOCKED', '#3dff9e', 26));
    void awarded;
  }
}

// A ball entered the ramp: ride the raised track, then come out on the right.
function handleRamp(game, ball) {
  ball.rampT = 0;
  game.rampBall = ball;
  game.table.rampFlash = 1;
  playRamp(game.audio);
  const awarded = addPoints(game.score, POINTS.ramp, 'RAMP ' + POINTS.ramp);
  game.popups.push(makePopup(300, 170, '+' + awarded.value, '#b7a6ff', 24));
  const mult = raiseMultiplier(game.score);
  game.popups.push(makePopup(300, 200, 'MULTIPLIER x' + mult, '#ffc93c', 20));
  burst(game.particles, ball.x, ball.y, '#7C5CFF', 12, 180);
}

// Score one bumper hit.
function handleBumper(game, bumper, base) {
  const awarded = addPoints(game.score, base, null);
  game.popups.push(makePopup(bumper.x, bumper.y - 34, '+' + awarded.value, bumper.color, 18));
  burst(game.particles, bumper.x, bumper.y, bumper.color, 8, 160);
  playBumper(game.audio);
}

// Score one rollover lane.
function handleLane(game, lane) {
  const awarded = addPoints(game.score, POINTS.lane, null);
  game.popups.push(makePopup(lane.x, lane.y - 26, '+' + awarded.value, '#ffc93c', 18));
  playLane(game.audio);
  if (novaComplete(game.table)) {
    startNovaMode(game.score);
    game.popups.push(makePopup(282, 420, 'NOVA MODE x2!', '#ffc93c', 32));
    playNovaMode(game.audio);
    for (let i = 0; i < game.table.lanes.length; i++) {
      game.table.lanes[i].lit = false;
    }
  }
}

// Score one drop target; a full bank pays the bank bonus and resets.
function handleTarget(game, target, base) {
  const awarded = addPoints(game.score, base, null);
  game.popups.push(makePopup(target.x + 40, target.y, '+' + awarded.value, '#ff9f1c', 18));
  playTarget(game.audio);
  if (bankComplete(game.table)) {
    const bonus = addPoints(game.score, POINTS.targetBank, null);
    game.popups.push(makePopup(160, 380, 'BANK +' + bonus.value, '#ffc93c', 26));
    for (let i = 0; i < game.table.targets.length; i++) {
      game.table.targets[i].down = false;
    }
  }
}

// One nudge: shake the table, and three quick ones tilt it.
function handleNudge(game, dir) {
  const now = game.time;
  game.nudges.push(now);
  while (game.nudges.length > 0 && now - game.nudges[0] > 4) {
    game.nudges.shift();
  }
  game.shake = 9;
  if (game.nudges.length >= 3) {
    game.tilted = true;
    game.tiltTimer = 3;
    game.nudges = [];
    game.popups.push(makePopup(282, 420, 'TILT!', '#ff5a6e', 40));
  }
}

// Step one ball through the physics and the table's triggers.
function stepBall(game, ball, dt) {
  if (ball.stuck) {
    return;
  }
  if (ball.rampT >= 0) {
    // Riding the ramp: follow the track, then drop out on the right side.
    ball.rampT += dt / 1.15;
    if (ball.rampT >= 1) {
      const end = rampPointAt(game.table, 1);
      ball.x = end.x;
      ball.y = end.y;
      ball.vx = 60;
      ball.vy = 320;
      ball.rampT = -1;
      game.rampBall = null;
    } else {
      const pos = rampPointAt(game.table, ball.rampT);
      ball.x = pos.x;
      ball.y = pos.y;
      ball.vx = 0;
      ball.vy = 0;
    }
    return;
  }
  integrate(ball, dt, TABLE.gravity, TABLE.airDrag);
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 12) {
    ball.trail.shift();
  }
  // Arming the orbit: the ball passed over the top of the table.
  if (ball.y < 110 && ball.x > 200) {
    game.orbitArmed = true;
  }
  if (ball.y > 420) {
    game.orbitArmed = false;
  }
  collideWalls(game.table, ball);
  collideBumpers(game.table, ball, function (bumper, base) {
    handleBumper(game, bumper, base);
  });
  collideTargets(game.table, ball, function (target, base) {
    handleTarget(game, target, base);
  });
  collideSlings(game.table, ball, function (sling, base) {
    const awarded = addPoints(game.score, base, null);
    game.popups.push(makePopup(sling.points[0].x + 30, sling.points[0].y - 20, '+' + awarded.value, '#ff4fd8', 16));
    playSling(game.audio);
  });
  checkTriggers(game.table, ball, {
    orbitArmed: game.orbitArmed,
    lane: function (lane) {
      handleLane(game, lane);
    },
    spinner: function () {
      if (game.spinnerCooldown <= 0) {
        game.spinnerCooldown = 0.25;
        const awarded = addPoints(game.score, POINTS.spinner, null);
        game.popups.push(makePopup(game.table.spinner.x, game.table.spinner.y - 46, '+' + awarded.value, '#e8ecff', 16));
      }
    },
    kickout: function () {
      if (game.kickoutTimer <= 0) {
        handleKickout(game, ball);
      }
    },
    ramp: function () {
      if (game.rampBall === null) {
        handleRamp(game, ball);
      }
    },
    orbit: function () {
      if (game.orbitCooldown <= 0) {
        game.orbitCooldown = 1.2;
        game.orbitArmed = false;
        game.table.orbitFlash = 1;
        const awarded = addPoints(game.score, POINTS.orbit, null);
        game.popups.push(makePopup(120, 200, 'ORBIT +' + awarded.value, '#39d5ff', 22));
        const mult = raiseMultiplier(game.score);
        game.popups.push(makePopup(120, 228, 'MULTIPLIER x' + mult, '#ffc93c', 18));
        playOrbit(game.audio);
      }
    },
  });
  collideFlipper(ball, game.flippers.left, TABLE.flipperPower);
  collideFlipper(ball, game.flippers.right, TABLE.flipperPower);
  // Skillshot: a full-power launch that lands in the top lanes pays 5,000.
  if (game.skillshotOpen && ball.y < 160 && ball.x > 130 && ball.x < 430) {
    game.skillshotOpen = false;
    const bonus = addPoints(game.score, POINTS.skillshot, null);
    game.popups.push(makePopup(282, 140, 'SKILLSHOT +' + bonus.value, '#3dff9e', 26));
  }
  // The drain: below the flippers and past the table's bottom edge.
  if (ball.y > TABLE.height + 26) {
    handleDrain(game, ball);
    return;
  }
  // Fell back into the plunger lane: let the player launch it again instead
  // of leaving a live ball nobody can reach.
  if (game.phase === 'playing' && ball.x > 532 && ball.y > 700) {
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < 80) {
      ball.stuck = true;
      ball.x = plungerRest().x;
      ball.y = plungerRest().y;
      ball.vx = 0;
      ball.vy = 0;
      game.phase = 'ready';
      game.plungerPower = 0;
      game.plungerCharging = false;
    }
  }
}

function stepGame(game, dt) {
  game.time += dt;
  if (game.shake > 0) {
    game.shake = Math.max(0, game.shake - dt * 30);
  }
  if (game.tilted) {
    game.tiltTimer -= dt;
    if (game.tiltTimer <= 0) {
      game.tilted = false;
    }
  }
  if (game.orbitCooldown > 0) {
    game.orbitCooldown -= dt;
  }
  if (game.spinnerCooldown > 0) {
    game.spinnerCooldown -= dt;
  }
  // The kickout hole holds its ball, then fires it back up the table.
  if (game.kickoutTimer > 0 && game.kickoutBall) {
    game.kickoutTimer -= dt;
    game.kickoutBall.x = game.table.kickout.x;
    game.kickoutBall.y = game.table.kickout.y;
    if (game.kickoutTimer <= 0) {
      const ball = game.kickoutBall;
      game.kickoutBall = null;
      ball.stuck = false;
      ball.vx = 260;
      ball.vy = -980;
      if (game.balls.indexOf(ball) < 0) {
        game.balls.push(ball);
      }
      if (game.score.multiball) {
        game.score.multiballBalls = game.balls.length;
      } else if (game.balls.length === 0) {
        serveNewBall(game);
      }
    }
  }
  // Flippers.
  setFlipperPressed(game.flippers, 'left', game.input.left);
  setFlipperPressed(game.flippers, 'right', game.input.right);
  updateFlipper(game.flippers.left, dt, game.tilted);
  updateFlipper(game.flippers.right, dt, game.tilted);
  // Plunger charging: power rises and falls while held.
  if (game.phase === 'ready' && game.input.charging) {
    game.plungerCharging = true;
    game.plungerPower += dt * 1.4;
    if (game.plungerPower > 1) {
      game.plungerPower = 1;
    }
  }
  if (game.phase === 'ready' && game.plungerCharging && !game.input.charging) {
    launchBall(game);
  }
  // Nudges.
  if (game.input.nudgeLeft) {
    game.input.nudgeLeft = false;
    handleNudge(game, 'left');
  }
  if (game.input.nudgeRight) {
    game.input.nudgeRight = false;
    handleNudge(game, 'right');
  }
  tickScore(game.score, dt);
  // Step every live ball. A copy of the list, because a drain removes balls.
  const balls = game.balls.slice();
  for (let i = 0; i < balls.length; i++) {
    stepBall(game, balls[i], dt);
  }
  // Particles and popups fade.
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 300 * dt;
    p.life -= dt;
    if (p.life <= 0) {
      game.particles.splice(i, 1);
    }
  }
  for (let i = game.popups.length - 1; i >= 0; i--) {
    const popup = game.popups[i];
    popup.y -= 34 * dt;
    popup.life -= dt;
    if (popup.life <= 0) {
      game.popups.splice(i, 1);
    }
  }
  // The status line for screen readers.
  if (game.statusEl) {
    game.statusEl.textContent =
      'Nova Drift Pinball. Score ' + game.score.points + ', ball ' + game.score.ballsLeft + ' of 3. ' +
      (game.phase === 'title' ? 'Press space to start.' : game.phase === 'gameover' ? 'Game over.' : 'Playing.');
  }
}

// ---- Screenshot poses ----------------------------------------------------
// Fixed states for the screenshots, set from the `?shot=` query parameter.
// Each one is a real state of the same game, reached by calling the game's
// own setup code, never a composited image.

function applyShot(game, shot) {
  const rest = plungerRest();
  if (shot === 'start') {
    game.phase = 'title';
    const ball = makeBall(rest.x, rest.y);
    ball.stuck = true;
    game.balls = [ball];
    return;
  }
  if (shot === 'play') {
    game.phase = 'playing';
    game.score.points = 12450;
    game.score.multiplier = 3;
    game.score.combo = 4;
    game.table.lanes[0].lit = true;
    game.table.lanes[1].lit = true;
    game.table.bumpers[0].flash = 0.9;
    game.table.bumpers[1].flash = 0.6;
    game.table.targets[0].down = true;
    game.score.ballSaveTimer = 6;
    const ball = makeBall(300, 420);
    ball.vx = -260;
    ball.vy = -420;
    game.balls = [ball];
    game.popups.push(makePopup(236, 190, '+300', '#ff4fd8', 20));
    game.popups.push(makePopup(330, 150, '+300', '#39d5ff', 20));
    burst(game.particles, 236, 238, '#ff4fd8', 10, 160);
    return;
  }
  if (shot === 'multiball') {
    game.phase = 'playing';
    game.score.points = 48250;
    game.score.multiplier = 4;
    game.score.multiball = true;
    game.score.multiballBalls = 3;
    game.score.novaTimer = 18;
    for (let i = 0; i < game.table.lanes.length; i++) {
      game.table.lanes[i].lit = true;
    }
    game.score.locks = 0;
    game.table.bumpers[0].flash = 1;
    game.table.bumpers[2].flash = 0.8;
    const balls = [];
    const b1 = makeBall(250, 300);
    b1.vx = 320;
    b1.vy = -500;
    balls.push(b1);
    const b2 = makeBall(380, 480);
    b2.vx = -380;
    b2.vy = -300;
    balls.push(b2);
    const b3 = makeBall(180, 620);
    b3.vx = 200;
    b3.vy = -700;
    balls.push(b3);
    game.balls = balls;
    game.popups.push(makePopup(282, 330, 'MULTIBALL!', '#ff4fd8', 34));
    game.popups.push(makePopup(250, 260, '+1,000', '#ff4fd8', 22));
    burst(game.particles, 330, 196, '#39d5ff', 12, 180);
    return;
  }
  if (shot === 'end') {
    game.phase = 'gameover';
    game.score.points = 87400;
    game.score.best = 87400;
    game.score.newBest = true;
    game.score.ballsLeft = 0;
    game.balls = [];
    return;
  }
}

// ---- Boot ----------------------------------------------------------------

export function startGame() {
  const canvas = document.getElementById('game');
  const statusEl = document.getElementById('status');
  const game = createGame(canvas);
  game.statusEl = statusEl;
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const resize = function () {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.style.width = Math.floor(FIELD.width * scale) + 'px';
    canvas.style.height = Math.floor(FIELD.height * scale) + 'px';
  };
  window.addEventListener('resize', resize);
  resize();
  if (shot) {
    applyShot(game, shot);
  } else {
    serveNewBall(game);
    game.phase = 'title';
  }
  // Title screen: any launch key starts the game.
  let acc = 0;
  let last = performance.now();
  const frame = function (now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (consumeFlag(game.input, 'pausePressed')) {
      if (game.phase === 'playing' || game.phase === 'ready') {
        game.paused = !game.paused;
      }
    }
    if (consumeFlag(game.input, 'mutePressed')) {
      const muted = toggleMute(game.audio);
      game.popups.push(makePopup(282, 420, muted ? 'SOUND OFF' : 'SOUND ON', '#8b93b8', 20));
    }
    if (consumeFlag(game.input, 'restartPressed')) {
      if (game.phase === 'gameover' || game.phase === 'title') {
        game.score.points = 0;
        game.score.ballsLeft = 3;
        game.score.multiplier = 1;
        game.score.combo = 0;
        game.score.novaTimer = 0;
        game.score.locks = 0;
        game.score.multiball = false;
        game.score.newBest = false;
        game.particles = [];
        game.popups = [];
        resetTableLights(game.table);
        serveNewBall(game);
        game.phase = 'ready';
      }
    }
    if (game.phase === 'title') {
      if (game.input.plunger || game.input.left || game.input.right) {
        game.phase = 'ready';
        serveNewBall(game);
      }
    } else if (game.phase === 'gameover') {
      if (game.input.plunger) {
        game.input.plunger = false;
        game.input.charging = false;
        game.score.points = 0;
        game.score.ballsLeft = 3;
        game.score.multiplier = 1;
        game.score.combo = 0;
        game.score.novaTimer = 0;
        game.score.locks = 0;
        game.score.multiball = false;
        game.score.newBest = false;
        game.particles = [];
        game.popups = [];
        resetTableLights(game.table);
        serveNewBall(game);
        game.phase = 'ready';
      }
    }
    if (!game.paused && !shot) {
      acc += dt;
      while (acc >= STEP) {
        stepGame(game, STEP);
        acc -= STEP;
      }
    } else if (!game.paused && shot) {
      // Screenshot poses hold still, except for the lights and particles.
      game.time += dt;
      for (let i = game.particles.length - 1; i >= 0; i--) {
        const p = game.particles[i];
        p.life -= dt * 0.2;
        if (p.life <= 0) {
          game.particles.splice(i, 1);
        }
      }
    }
    // Keep the canvas at its logical size; CSS scales it to the window.
    if (canvas.width !== FIELD.width || canvas.height !== FIELD.height) {
      canvas.width = FIELD.width;
      canvas.height = FIELD.height;
    }
    draw(game.renderer, game);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  // Debug handle for play-testing: the game's own state, read-only except
  // for the shot poses above.
  window.NOVA = {
    game: game,
    applyShot: function (name) {
      applyShot(game, name);
    },
  };
  return game;
}
