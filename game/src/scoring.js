// Nova Drift Pinball: the score. One object holds the whole game state that
// the score depends on — points, multiplier, combo, balls left, locks, the
// NOVA mode timer and the best score — and every point the table awards
// passes through addPoints, so the multiplier, the combo and the mode apply
// everywhere the same way.

import { POINTS, BALLS_PER_GAME, BALL_SAVE_SECONDS, NOVA_MODE_SECONDS, BEST_KEY } from './config.js';

export function makeScore() {
  let best = 0;
  try {
    best = Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch (err) {
    best = 0;
  }
  return {
    points: 0,
    best: best,
    ballsLeft: BALLS_PER_GAME,
    multiplier: 1,
    combo: 0,
    comboTimer: 0,
    novaTimer: 0,
    locks: 0,
    multiball: false,
    multiballBalls: 0,
    ballSaveTimer: 0,
    jackpots: 0,
    newBest: false,
  };
}

export function saveBest(score) {
  if (score.points > score.best) {
    score.best = score.points;
    score.newBest = true;
    try {
      window.localStorage.setItem(BEST_KEY, String(score.best));
    } catch (err) {
      // A browser that blocks storage still plays fine; the best score is
      // just not kept.
    }
  }
}

// Add points for one hit. The combo grows while hits keep coming within two
// seconds; the multiplier applies on top, and NOVA mode doubles everything.
export function addPoints(score, base, popupText) {
  let value = base;
  if (score.comboTimer > 0) {
    score.combo += 1;
  } else {
    score.combo = 1;
  }
  score.comboTimer = 2;
  if (score.combo >= 5) {
    value = Math.round(value * 1.5);
  }
  value = value * score.multiplier;
  if (score.novaTimer > 0) {
    value = value * 2;
  }
  score.points += value;
  if (popupText !== undefined) {
    return { value: value, text: popupText };
  }
  return { value: value, text: '+' + value };
}

// A ramp or orbit shot raises the multiplier, up to x5.
export function raiseMultiplier(score) {
  if (score.multiplier < 5) {
    score.multiplier += 1;
  }
  return score.multiplier;
}

// Lighting all four NOVA lanes starts NOVA mode: 30 seconds of double
// points and a table that glows a different colour.
export function startNovaMode(score) {
  score.novaTimer = NOVA_MODE_SECONDS;
  return score.novaTimer;
}

// A new ball is served: the ball save runs for its first seconds.
export function serveBall(score) {
  score.ballSaveTimer = BALL_SAVE_SECONDS;
  score.combo = 0;
  score.comboTimer = 0;
}

// One ball drained. Returns 'saved' when the ball save rescues it, 'lost'
// when a ball is really gone, and 'over' when the game ends.
export function drainBall(score) {
  if (score.ballSaveTimer > 0) {
    return 'saved';
  }
  if (score.multiball) {
    score.multiballBalls -= 1;
    if (score.multiballBalls > 0) {
      return 'lost';
    }
    score.multiball = false;
    score.multiplier = 1;
  }
  score.ballsLeft -= 1;
  score.multiplier = 1;
  if (score.ballsLeft <= 0) {
    saveBest(score);
    return 'over';
  }
  return 'lost';
}

// Lock a ball in the Nova Hole. Three locks start multiball.
export function lockBall(score) {
  score.locks += 1;
  if (score.locks >= 3) {
    score.locks = 0;
    score.multiball = true;
    score.multiballBalls = 3;
    return 'multiball';
  }
  return 'locked';
}

// A jackpot during multiball: worth more with every jackpot already paid.
export function jackpot(score) {
  score.jackpots += 1;
  const value = POINTS.multiballJackpot + (score.jackpots - 1) * 5000;
  score.points += value;
  return value;
}

// Tick the timers down by dt seconds.
export function tickScore(score, dt) {
  if (score.comboTimer > 0) {
    score.comboTimer -= dt;
    if (score.comboTimer <= 0) {
      score.combo = 0;
    }
  }
  if (score.novaTimer > 0) {
    score.novaTimer -= dt;
    if (score.novaTimer < 0) {
      score.novaTimer = 0;
    }
  }
  if (score.ballSaveTimer > 0) {
    score.ballSaveTimer -= dt;
    if (score.ballSaveTimer < 0) {
      score.ballSaveTimer = 0;
    }
  }
}

// A short line describing the game for the side panel and the title screen.
export function statusLine(score) {
  if (score.novaTimer > 0) {
    return 'NOVA MODE x2 — ' + Math.ceil(score.novaTimer) + 's';
  }
  if (score.multiball) {
    return 'MULTIBALL — ' + score.multiballBalls + ' balls';
  }
  if (score.locks > 0) {
    return 'LOCKED ' + score.locks + ' / 3 — one more for multiball';
  }
  return 'Light N-O-V-A to start NOVA MODE';
}
