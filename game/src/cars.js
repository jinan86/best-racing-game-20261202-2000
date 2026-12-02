// cars.js — car physics and the AI drivers for Ember Ridge Circuit.
// One Car class serves the player and the three AI rivals; the AI steers toward
// a point ahead on the centreline, with its own skill, and rubber-bands so the
// field stays close for the whole race.
(function () {
  'use strict';

  var MAX_SPEED = 430;          // px/s on tarmac at full throttle
  var OFFTRACK_MAX = 165;       // px/s crawling through grass / gravel
  var ACCEL = 300;              // px/s^2
  var BRAKE = 520;
  var DRAG = 0.55;              // 1/s, natural coast-down
  var STEER_RATE = 2.55;        // rad/s at full lock, scaled by speed
  var DRIFT_BOOST = 1.28;       // speed multiplier while a drift pays out
  var DRIFT_BOOST_TIME = 0.85;  // seconds of boost after a drift ends

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function angleDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  // A deterministic little RNG so AI jitter and dust never depend on Math.random.
  function makeRng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function Car(opts) {
    this.name = opts.name;
    this.color = opts.color;
    this.accent = opts.accent;
    this.isPlayer = !!opts.isPlayer;
    this.skill = opts.skill || 1;      // AI pace factor
    this.lane = opts.lane || 0;        // lateral offset from centreline (px)
    this.x = opts.x || 0;
    this.y = opts.y || 0;
    this.angle = opts.angle || 0;
    this.speed = 0;
    this.sampleIndex = 0;
    this.offTrack = false;
    this.lap = 1;
    this.passedHalf = false;
    this.totalProgress = 0;             // lap distance + distance along loop
    this.finished = false;
    this.finishTime = null;
    this.bestLap = null;
    this.lapStart = 0;
    this.drifting = false;
    this.driftTime = 0;
    this.boostTime = 0;
    this.steer = 0;
    this.throttle = 0;
    this.brake = 0;
    this.rng = makeRng(opts.seed || 7);
    this.wobble = 0;
  }

  Car.prototype.resetToStart = function (slot) {
    var track = window.EmberTrack;
    var start = track.SAMPLES.points[0];
    var heading = track.SAMPLES.heading[0];
    // Grid slots: two rows behind the line, staggered left/right, one car
    // length apart so no two cars overlap on the grid.
    var back = 26 + Math.floor(slot / 2) * 46;
    var side = (slot % 2 === 0 ? -22 : 22);
    var nx = -Math.sin(heading), ny = Math.cos(heading);
    this.x = start[0] - Math.cos(heading) * back + nx * side;
    this.y = start[1] - Math.sin(heading) * back + ny * side;
    this.angle = heading;
    this.speed = 0;
    this.sampleIndex = 0;
    this.lap = 1;
    this.passedHalf = false;
    this.totalProgress = -back;
    this.finished = false;
    this.finishTime = null;
    this.bestLap = null;
    this.lapStart = 0;
    this.drifting = false;
    this.driftTime = 0;
    this.boostTime = 0;
  };

  Car.prototype.placeAtProgress = function (distance, laneOffset) {
    var track = window.EmberTrack;
    var total = track.SAMPLES.total;
    var d = ((distance % total) + total) % total;
    var p = track.pointAhead(0, d);
    var nx = -Math.sin(p.heading), ny = Math.cos(p.heading);
    this.x = p.x + nx * laneOffset;
    this.y = p.y + ny * laneOffset;
    this.angle = p.heading;
    this.sampleIndex = p.index;
    this.totalProgress = distance;
    this.lap = 1 + Math.floor(distance / total);
    this.passedHalf = d > total / 2;
    this.speed = 300;
  };

  // One physics step. `input` is { throttle 0..1, brake 0..1, steer -1..1 }.
  Car.prototype.step = function (dt, input) {
    var track = window.EmberTrack;
    this.throttle = input.throttle;
    this.brake = input.brake;
    this.steer = input.steer;

    var near = track.nearestSample(this.x, this.y, this.sampleIndex);
    this.sampleIndex = near.index;
    this.offTrack = near.distance > track.TRACK_HALF_WIDTH;

    var topSpeed = this.offTrack ? OFFTRACK_MAX : MAX_SPEED;
    if (this.boostTime > 0) {
      topSpeed *= DRIFT_BOOST;
      this.boostTime -= dt;
    }

    if (input.throttle > 0) this.speed += ACCEL * input.throttle * dt;
    if (input.brake > 0) this.speed -= BRAKE * input.brake * dt;
    this.speed -= this.speed * DRAG * dt * 0.35;
    if (this.speed < 0) this.speed = 0;
    if (this.speed > topSpeed) this.speed = Math.max(topSpeed, this.speed - 500 * dt);

    // Steering bites harder the faster you go, up to a point; at a crawl the
    // car barely turns, which is what makes the hairpin punish late braking.
    var speedFactor = clamp(this.speed / 240, 0.25, 1);
    var steerAngle = input.steer * STEER_RATE * speedFactor * dt;
    var hardTurn = Math.abs(input.steer) > 0.75 && this.speed > 210 && !this.offTrack;
    if (hardTurn) {
      if (!this.drifting) { this.drifting = true; this.driftTime = 0; }
      this.driftTime += dt;
      // A drifting car slides: it turns a touch more and scrubs speed.
      this.angle += steerAngle * 1.22;
      this.speed -= 26 * dt;
    } else {
      if (this.drifting) {
        // Releasing a decent drift pays out a short boost.
        if (this.driftTime > 0.45) this.boostTime = DRIFT_BOOST_TIME;
        this.drifting = false;
        this.driftTime = 0;
      }
      this.angle += steerAngle;
    }

    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;

    // Lap bookkeeping: the lap only counts once the car has passed halfway,
    // so cutting the start line backwards can never farm laps.
    var d = track.distanceAt(this.sampleIndex);
    if (!this.passedHalf && d > track.SAMPLES.total / 2) this.passedHalf = true;
    var prev = this.totalProgress;
    var lapBase = (this.lap - 1) * track.SAMPLES.total;
    var progress = lapBase + d;
    if (this.passedHalf && prev > 0 && d < 120 && prev % track.SAMPLES.total > track.SAMPLES.total - 200) {
      this.lap++;
      lapBase = (this.lap - 1) * track.SAMPLES.total;
      progress = lapBase + d;
      this.passedHalf = false;
    }
    this.totalProgress = progress;
  };

  // AI: chase a point ahead on the racing line, brake for the hairpin and the
  // chicane, and rubber-band gently so the field never strings out.
  Car.prototype.aiInput = function (raceTime, playerProgress) {
    var track = window.EmberTrack;
    var lookAhead = 95 + this.speed * 0.28;
    var target = track.pointAhead(this.sampleIndex, lookAhead);
    var nx = -Math.sin(target.heading), ny = Math.cos(target.heading);
    var lane = this.lane + Math.sin(raceTime * 0.6 + this.wobble) * 6;
    var tx = target.x + nx * lane, ty = target.y + ny * lane;
    var want = Math.atan2(ty - this.y, tx - this.x);
    var diff = angleDiff(want, this.angle);
    var steer = clamp(diff * 2.4, -1, 1);

    // Brake early for tight corners: when the road ahead bends hard, lift.
    var ahead2 = track.pointAhead(this.sampleIndex, lookAhead + 150);
    var bend = Math.abs(angleDiff(ahead2.heading, target.heading));
    var cornerSpeed = bend > 0.55 ? 175 : (bend > 0.3 ? 260 : MAX_SPEED);
    var pace = MAX_SPEED * this.skill;
    // Rubber-band: a rival far behind the player runs a little hotter.
    if (playerProgress !== null && playerProgress !== undefined) {
      var gap = playerProgress - this.totalProgress;
      if (gap > 260) pace *= 1.10;
      else if (gap < -320) pace *= 0.94;
    }
    var wantSpeed = Math.min(pace, cornerSpeed);
    var throttle = this.speed < wantSpeed ? 1 : 0;
    var brake = this.speed > wantSpeed + 25 ? 1 : 0;
    if (Math.abs(diff) > 1.1 && this.speed > 190) brake = 1;
    return { throttle: throttle, brake: brake, steer: steer };
  };

  window.EmberCars = {
    Car: Car,
    MAX_SPEED: MAX_SPEED,
    makeRng: makeRng,
    clamp: clamp,
    angleDiff: angleDiff
  };
})();
