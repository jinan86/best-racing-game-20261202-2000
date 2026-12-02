// game.js — Ember Ridge Circuit: the state machine, input, race loop and the
// demo-shot presets that let screenshots render real game states from code.
(function () {
  'use strict';

  var TOTAL_LAPS = 3;
  var clamp = window.EmberCars.clamp;

  var RIVALS = [
    { name: 'Mira Vale', color: '#2a6df4', accent: '#9dbfff', skill: 0.965, lane: -16, seed: 11, number: '7' },
    { name: 'Kaito Ren', color: '#22b573', accent: '#9be8c4', skill: 0.94, lane: 16, seed: 23, number: '12' },
    { name: 'Sable Okafor', color: '#8e44ad', accent: '#d2a6e8', skill: 0.915, lane: 0, seed: 37, number: '27' }
  ];

  var CAR_CHOICES = [
    { name: 'Ember Red', color: '#e63946', accent: '#ffb703' },
    { name: 'Solar Gold', color: '#f4a300', accent: '#e63946' },
    { name: 'Ridge Teal', color: '#0e9594', accent: '#ffd166' }
  ];

  function Game(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.state = 'title'; // title | countdown | racing | finished
    this.cars = [];
    this.player = null;
    this.raceTime = 0;
    this.countdown = 0;
    this.countdownShown = '';
    this.particles = [];
    this.keys = {};
    this.selectedCar = 0;
    this.carChoices = CAR_CHOICES;
    this.shotMode = null; // null, or 'title' | 'countdown' | 'race' | 'finish'
    this.lastTick = 0;
    this.beep = makeBeep();
    this.buildField();
  }

  function makeBeep() {
    var audio = null;
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; }
    return function (freq, dur) {
      if (!audio) return;
      try {
        if (audio.state === 'suspended') audio.resume();
        var osc = audio.createOscillator();
        var gain = audio.createGain();
        osc.frequency.value = freq;
        osc.type = 'square';
        gain.gain.setValueAtTime(0.05, audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
        osc.connect(gain);
        gain.connect(audio.destination);
        osc.start();
        osc.stop(audio.currentTime + dur);
      } catch (e) { /* sound is decoration; never break the game */ }
    };
  }

  Game.prototype.buildField = function () {
    var choice = CAR_CHOICES[this.selectedCar];
    var Car = window.EmberCars.Car;
    this.cars = [];
    this.player = new Car({
      name: 'You', color: choice.color, accent: choice.accent,
      isPlayer: true, seed: 5, number: '1'
    });
    this.player.number = '1';
    this.cars.push(this.player);
    for (var i = 0; i < RIVALS.length; i++) {
      var r = RIVALS[i];
      var ai = new Car({
        name: r.name, color: r.color, accent: r.accent,
        skill: r.skill, lane: r.lane, seed: r.seed, number: r.number
      });
      ai.number = r.number;
      this.cars.push(ai);
    }
    for (var s = 0; s < this.cars.length; s++) this.cars[s].resetToStart(s);
  };

  Game.prototype.positionOf = function (car) {
    var rank = 1;
    for (var i = 0; i < this.cars.length; i++) {
      if (this.cars[i] === car) continue;
      if (this.cars[i].totalProgress > car.totalProgress) rank++;
    }
    return rank;
  };

  Game.prototype.startCountdown = function () {
    this.buildField();
    this.state = 'countdown';
    this.countdown = 3.6;
    this.countdownShown = '3';
    this.raceTime = 0;
    this.particles = [];
    this.beep(440, 0.12);
  };

  Game.prototype.startRace = function () {
    this.state = 'racing';
    this.raceTime = 0;
    for (var i = 0; i < this.cars.length; i++) this.cars[i].lapStart = 0;
  };

  Game.prototype.finishRace = function () {
    this.state = 'finished';
  };

  Game.prototype.restart = function () {
    this.startCountdown();
  };

  Game.prototype.playerInput = function () {
    var k = this.keys;
    var up = k.ArrowUp || k.KeyW;
    var down = k.ArrowDown || k.KeyS;
    var left = k.ArrowLeft || k.KeyA;
    var right = k.ArrowRight || k.KeyD;
    return {
      throttle: up ? 1 : 0,
      brake: down ? 1 : 0,
      steer: (left ? -1 : 0) + (right ? 1 : 0)
    };
  };

  Game.prototype.spawnDust = function (car, strength) {
    var n = strength > 0.7 ? 2 : 1;
    for (var i = 0; i < n; i++) {
      var back = car.angle + Math.PI + (car.rng() - 0.5) * 0.9;
      this.particles.push({
        x: car.x - Math.cos(car.angle) * 16 + (car.rng() - 0.5) * 10,
        y: car.y - Math.sin(car.angle) * 16 + (car.rng() - 0.5) * 10,
        vx: Math.cos(back) * 40, vy: Math.sin(back) * 40,
        life: 0.55, maxLife: 0.55, size: 5 + car.rng() * 5,
        color: car.offTrack ? '#9a8a6a' : '#cfcfcf'
      });
    }
  };

  Game.prototype.update = function (dt) {
    if (this.state === 'countdown') {
      this.countdown -= dt;
      var shown = this.countdown > 2.6 ? '3' : this.countdown > 1.6 ? '2' : this.countdown > 0.6 ? '1' : 'GO!';
      if (shown !== this.countdownShown) {
        this.countdownShown = shown;
        this.beep(shown === 'GO!' ? 880 : 440, shown === 'GO!' ? 0.3 : 0.12);
      }
      if (this.countdown <= 0) this.startRace();
      return;
    }
    if (this.state !== 'racing') return;
    this.raceTime += dt;

    var player = this.player;
    player.step(dt, this.playerInput());
    if (player.drifting || player.offTrack) this.spawnDust(player, player.drifting ? 1 : 0.5);

    for (var i = 1; i < this.cars.length; i++) {
      var ai = this.cars[i];
      if (ai.finished) continue;
      ai.step(dt, ai.aiInput(this.raceTime, player.totalProgress));
      if (ai.drifting || ai.offTrack) this.spawnDust(ai, 0.4);
    }

    // Lap times and finishes.
    for (var j = 0; j < this.cars.length; j++) {
      var c = this.cars[j];
      if (c.finished) continue;
      if (c.lap > TOTAL_LAPS) {
        c.finished = true;
        c.finishTime = this.raceTime;
        var lapTime = this.raceTime - c.lapStart;
        if (c.bestLap === null || lapTime < c.bestLap) c.bestLap = lapTime;
      }
    }
    if (player.finished) {
      // Let the rivals roll in for a couple of seconds, then show results.
      var allIn = true;
      for (var k = 0; k < this.cars.length; k++) {
        if (!this.cars[k].finished && this.raceTime - player.finishTime > 4) allIn = false;
      }
      if (this.raceTime - player.finishTime > 4 || this.cars.every(function (c) { return c.finished; })) {
        this.finishRace();
      }
    }

    // Particles age.
    for (var p = this.particles.length - 1; p >= 0; p--) {
      var pt = this.particles[p];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.life <= 0) this.particles.splice(p, 1);
    }
    if (this.particles.length > 240) this.particles.splice(0, this.particles.length - 240);
  };

  Game.prototype.render = function () {
    var ctx = this.ctx;
    var R = window.EmberRender;
    R.drawGrass(ctx);
    R.drawTrack(ctx);
    R.drawTrees(ctx);
    R.drawParticles(ctx, this.particles);
    var order = this.cars.slice().sort(function (a, b) { return a.y - b.y; });
    for (var i = 0; i < order.length; i++) R.drawCar(ctx, order[i], order[i].isPlayer);
    if (this.state === 'racing' || this.state === 'finished') {
      R.drawSpeedLines(ctx, this.player.speed);
      R.drawHud(ctx, this);
    }
    if (this.state === 'title') R.drawTitle(ctx, this);
    else if (this.state === 'countdown') R.drawCountdown(ctx, this.countdownShown);
    else if (this.state === 'finished') R.drawFinish(ctx, this);
  };

  Game.prototype.tick = function (now) {
    var dt = Math.min(0.05, (now - this.lastTick) / 1000 || 0.016);
    this.lastTick = now;
    if (!this.shotMode) this.update(dt);
    this.render();
  };

  // ---- demo-shot presets: real game states, rendered by the same code ----
  // ?shot=title | countdown | race | finish. The race is frozen mid-action so
  // the screenshot is deterministic; the state itself comes from the game.
  Game.prototype.applyShot = function (mode) {
    this.shotMode = mode;
    var total = window.EmberTrack.SAMPLES.total;
    if (mode === 'title') {
      this.state = 'title';
      this.buildField();
      return;
    }
    if (mode === 'countdown') {
      this.state = 'countdown';
      this.buildField();
      this.countdown = 2.1;
      this.countdownShown = '2';
      return;
    }
    if (mode === 'race') {
      // Lap 2, a tight duel: the player sits 2nd, 40 px behind the leader,
      // the field bunched within one corner of each other, flat out.
      this.state = 'racing';
      this.buildField();
      this.raceTime = 74.32;
      var spots = [1.42, 1.45, 1.38, 1.52]; // laps along the loop, per car
      for (var i = 0; i < this.cars.length; i++) {
        var c = this.cars[i];
        c.placeAtProgress(spots[i] * total, (i % 2 === 0 ? -14 : 14));
        c.speed = 330 + (i === 0 ? 18 : 0);
        c.drifting = (i === 0);
        c.driftTime = 0.6;
      }
      // A little dust behind the leader's drift, from the game's own RNG.
      for (var d = 0; d < 10; d++) this.spawnDust(this.cars[0], 1);
      return;
    }
    if (mode === 'finish') {
      this.state = 'finished';
      this.buildField();
      this.raceTime = 182.47;
      var finishSpots = [3.0, 3.02, 2.98, 2.95];
      // Times match the spots: Mira ahead of the player, so the table and
      // the "You finished 2nd" header agree with each other.
      var finishTimes = [182.47, 180.91, 187.05, 191.38];
      for (var j = 0; j < this.cars.length; j++) {
        var car = this.cars[j];
        car.placeAtProgress(finishSpots[j] * total, 0);
        car.speed = 0;
        car.finished = true;
        car.finishTime = finishTimes[j];
        car.bestLap = 58.4 + j * 1.7;
        car.lap = 4;
      }
      return;
    }
  };

  // ---- mouse buttons: title car picker, START, and RACE AGAIN ----
  Game.prototype.click = function (mx, my) {
    var W = 1280;
    if (this.state === 'title') {
      for (var i = 0; i < this.carChoices.length; i++) {
        var cx = W / 2 - 120 + i * 120;
        if (mx >= cx - 50 && mx <= cx + 50 && my >= 350 && my <= 394) {
          this.selectedCar = i;
          this.buildField();
          return;
        }
      }
      if (mx >= W / 2 - 130 && mx <= W / 2 + 130 && my >= 460 && my <= 524) {
        this.startCountdown();
      }
    } else if (this.state === 'finished') {
      if (mx >= W / 2 - 130 && mx <= W / 2 + 130 && my >= 500 && my <= 564) {
        this.restart();
      }
    }
  };

  Game.prototype.key = function (code, down) {
    this.keys[code] = down;
    if (down && code === 'KeyR' && (this.state === 'racing' || this.state === 'finished')) this.restart();
    if (down && (code === 'Enter' || code === 'Space') && this.state === 'title') this.startCountdown();
    if (down && (code === 'Enter' || code === 'Space') && this.state === 'finished') this.restart();
  };

  window.EmberGame = Game;
})();
