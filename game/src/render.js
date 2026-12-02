// render.js — every pixel of Ember Ridge Circuit: the grass and asphalt, the
// kerbs and start line, the four cars, dust and speed lines, the HUD and the
// title / countdown / finish screens. All art is drawn from code, no assets.
(function () {
  'use strict';

  var W = 1280, H = 720;
  var rng = window.EmberCars.makeRng(20261202);

  // Deterministic grass speckles and trees, fixed at load so every frame matches.
  var SPECKLES = [];
  for (var s = 0; s < 420; s++) {
    SPECKLES.push({ x: rng() * W, y: rng() * H, r: 1 + rng() * 2.5, shade: rng() });
  }
  var TREES = [];
  for (var t = 0; t < 26; t++) {
    TREES.push({ x: 30 + rng() * (W - 60), y: 30 + rng() * (H - 60) });
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawGrass(ctx) {
    ctx.fillStyle = '#3d6b35';
    ctx.fillRect(0, 0, W, H);
    // Mowing stripes.
    for (var i = 0; i < 9; i++) {
      if (i % 2 === 0) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      ctx.fillRect(0, i * 80, W, 80);
    }
    for (var j = 0; j < SPECKLES.length; j++) {
      var sp = SPECKLES[j];
      ctx.fillStyle = sp.shade > 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.07)';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Gravel runoff outside the hairpin (top-right) and the chicane (left).
    ctx.fillStyle = '#8a7a5c';
    ctx.beginPath(); ctx.ellipse(1090, 300, 95, 70, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(210, 300, 80, 62, -0.4, 0, Math.PI * 2); ctx.fill();
  }

  function traceCentreline(ctx) {
    var pts = window.EmberTrack.SAMPLES.points;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }

  function drawTrack(ctx) {
    var track = window.EmberTrack;
    // Asphalt bed, slightly wider than the road, as the shoulder.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    traceCentreline(ctx);
    ctx.strokeStyle = '#5a5a60';
    ctx.lineWidth = track.TRACK_HALF_WIDTH * 2 + 10;
    ctx.stroke();
    // The road itself.
    traceCentreline(ctx);
    ctx.strokeStyle = '#33343a';
    ctx.lineWidth = track.TRACK_HALF_WIDTH * 2;
    ctx.stroke();
    // Centre dashes.
    traceCentreline(ctx);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 34]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Edge lines.
    traceCentreline(ctx);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    drawKerbs(ctx);
    drawStartLine(ctx);
  }

  // Red/white kerbs where the road bends hardest: the hairpin and the chicane.
  function drawKerbs(ctx) {
    var S = window.EmberTrack.SAMPLES;
    var kerbSpots = [0.16, 0.20, 0.24, 0.62, 0.66, 0.70, 0.86, 0.90];
    for (var k = 0; k < kerbSpots.length; k++) {
      var idx = Math.floor(kerbSpots[k] * S.count);
      for (var j = 0; j < 7; j++) {
        var i = (idx + j * 2) % S.count;
        var p = S.points[i];
        var h = S.heading[i];
        var nx = -Math.sin(h), ny = Math.cos(h);
        ctx.fillStyle = (j % 2 === 0) ? '#d33' : '#f4f4f4';
        ctx.save();
        ctx.translate(p[0] + nx * 44, p[1] + ny * 44);
        ctx.rotate(h);
        ctx.fillRect(-7, -5, 14, 10);
        ctx.restore();
      }
    }
  }

  // The checkered start/finish line across the road at sample 0.
  function drawStartLine(ctx) {
    var S = window.EmberTrack.SAMPLES;
    var p = S.points[0];
    var h = S.heading[0];
    var nx = -Math.sin(h), ny = Math.cos(h);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(h);
    for (var row = 0; row < 2; row++) {
      for (var col = 0; col < 10; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#111' : '#fff';
        ctx.fillRect(-9, -40 + col * 8, 18, 8);
      }
    }
    ctx.restore();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.textAlign = 'center';
    // Label sits inside the loop, clear of the HUD's progress strip below.
    ctx.fillText('START / FINISH', p[0] - nx * 78, p[1] - ny * 78 + 5);
  }

  function drawTrees(ctx) {
    for (var i = 0; i < TREES.length; i++) {
      var t = TREES[i];
      // Keep trees off the road.
      var near = window.EmberTrack.nearestSample(t.x, t.y, 0);
      if (near.distance < 70) continue;
      ctx.fillStyle = '#2c5226';
      ctx.beginPath(); ctx.arc(t.x, t.y, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f7a33';
      ctx.beginPath(); ctx.arc(t.x - 3, t.y - 3, 9, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawCar(ctx, car, isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(ctx, -15, -9, 34, 22, 7);
    ctx.fill();
    // Body: a long nose, a cockpit, a rear wing — silhouettes differ by colour.
    ctx.fillStyle = car.color;
    roundRect(ctx, -17, -10, 36, 20, 7);
    ctx.fill();
    ctx.fillStyle = car.accent;
    roundRect(ctx, -19, -12, 8, 24, 3); // rear wing
    ctx.fill();
    ctx.fillStyle = '#1c2733';
    roundRect(ctx, -2, -7, 12, 14, 4); // cockpit
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    roundRect(ctx, 2, -5, 6, 10, 2); // windshield glint
    ctx.fill();
    // Nose stripe.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(10, -2, 8, 4);
    // Number on the roof.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(car.number, -8, 0);
    ctx.restore();
    if (isPlayer) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(car.x, car.y, 24, 0, Math.PI * 2); ctx.stroke();
    }
    if (car.drifting) {
      ctx.fillStyle = '#ffb703';
      ctx.font = 'bold 12px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DRIFT!', car.x, car.y - 30);
    }
  }

  function drawParticles(ctx, particles) {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.55;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + (1 - p.life / p.maxLife) * 1.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSpeedLines(ctx, speed) {
    if (speed < 300) return;
    var n = Math.floor((speed - 300) / 22);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (var i = 0; i < n; i++) {
      var y = ((i * 137 + 53) % 700) + 10;
      var x = 1180 - ((i * 61) % 140);
      var len = 26 + (speed - 300) * 0.12;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
  }

  function fmtTime(sec) {
    if (sec === null || sec === undefined || !isFinite(sec)) return '--:--.--';
    var m = Math.floor(sec / 60);
    var s = sec - m * 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
  }

  function ordinal(n) { return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : n + 'th'; }

  // The HUD: position, lap, speed, time — and a lap-progress strip with every
  // car as a dot, so the field stays readable at a glance.
  function drawHud(ctx, game) {
    var player = game.player;
    var kmh = Math.round(player.speed * 0.55);
    ctx.fillStyle = 'rgba(10,14,10,0.72)';
    roundRect(ctx, 14, 12, 300, 86, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 30px Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(ordinal(game.positionOf(player)), 28, 48);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px Verdana, sans-serif';
    ctx.fillText('LAP ' + Math.min(player.lap, 3) + ' / 3', 28, 76);
    ctx.fillStyle = '#8ecae6';
    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.fillText('TIME ' + fmtTime(game.raceTime), 150, 76);
    // Speed readout, bottom-right.
    ctx.fillStyle = 'rgba(10,14,10,0.72)';
    roundRect(ctx, 1108, 622, 158, 86, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px Verdana, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(kmh), 1230, 668);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 14px Verdana, sans-serif';
    ctx.fillText('km/h', 1252, 692);
    if (player.boostTime > 0) {
      ctx.fillStyle = '#ffb703';
      ctx.font = 'bold 15px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BOOST!', 1187, 610);
    }
    if (player.offTrack) {
      ctx.fillStyle = '#ff6b6b';
      ctx.font = 'bold 15px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('OFF TRACK — SLOW!', 640, 40);
    }
    // Lap-progress strip along the bottom.
    ctx.fillStyle = 'rgba(10,14,10,0.55)';
    roundRect(ctx, 330, 688, 620, 18, 9);
    ctx.fill();
    var cars = game.cars;
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      var total = window.EmberTrack.SAMPLES.total;
      var frac = ((c.totalProgress % (total * 3)) + total * 3) % (total * 3) / (total * 3);
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(340 + frac * 600, 697, c.isPlayer ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '11px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RACE PROGRESS', 640, 682);
  }

  function drawCountdown(ctx, count) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = count === 'GO!' ? '#06d6a0' : '#ffd166';
    ctx.font = 'bold 150px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(count, W / 2, H / 2 - 20);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px Verdana, sans-serif';
    ctx.fillText('EMBER RIDGE CIRCUIT — 3 LAPS', W / 2, H / 2 + 90);
  }

  function drawTitle(ctx, game) {
    ctx.fillStyle = 'rgba(8,12,8,0.62)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 64px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EMBER RIDGE', W / 2, 150);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 64px Verdana, sans-serif';
    ctx.fillText('CIRCUIT', W / 2, 222);
    ctx.fillStyle = '#8ecae6';
    ctx.font = '20px Verdana, sans-serif';
    ctx.fillText('4 cars. 3 laps. One hairpin that punishes late braking.', W / 2, 268);
    // Car colour picker.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px Verdana, sans-serif';
    ctx.fillText('PICK YOUR CAR', W / 2, 330);
    var colors = game.carChoices;
    for (var i = 0; i < colors.length; i++) {
      var cx = W / 2 - 120 + i * 120;
      ctx.fillStyle = colors[i].color;
      roundRect(ctx, cx - 50, 350, 100, 44, 10);
      ctx.fill();
      if (game.selectedCar === i) {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 4;
        roundRect(ctx, cx - 54, 346, 108, 52, 12);
        ctx.stroke();
      }
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px Verdana, sans-serif';
      ctx.fillText(colors[i].name, cx, 420);
    }
    // Start button.
    ctx.fillStyle = '#06d6a0';
    roundRect(ctx, W / 2 - 130, 460, 260, 64, 12);
    ctx.fill();
    ctx.fillStyle = '#06281d';
    ctx.font = 'bold 28px Verdana, sans-serif';
    ctx.fillText('START RACE', W / 2, 500);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '16px Verdana, sans-serif';
    ctx.fillText('Drive: ↑ / W gas · ↓ / S brake · ← → / A D steer · R restart', W / 2, 570);
    ctx.fillText('Drift through corners to earn a boost. Grass and gravel slow you down.', W / 2, 596);
    ctx.fillText('Beat the field over 3 laps — the rivals rubber-band, so it stays close.', W / 2, 622);
  }

  function drawFinish(ctx, game) {
    ctx.fillStyle = 'rgba(8,12,8,0.72)';
    ctx.fillRect(0, 0, W, H);
    var player = game.player;
    var pos = game.positionOf(player);
    ctx.fillStyle = pos === 1 ? '#ffd166' : '#fff';
    ctx.font = 'bold 56px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pos === 1 ? 'YOU WIN!' : 'RACE OVER', W / 2, 130);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px Verdana, sans-serif';
    ctx.fillText('You finished ' + ordinal(pos) + ' — ' + fmtTime(player.finishTime), W / 2, 182);
    ctx.font = '18px Verdana, sans-serif';
    ctx.fillStyle = '#8ecae6';
    ctx.fillText('Best lap ' + fmtTime(player.bestLap) + '  ·  Ember Ridge Circuit, 3 laps', W / 2, 216);
    // Results table.
    var order = game.cars.slice().sort(function (a, b) {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, W / 2 - 260, 250, 520, 44 * order.length + 20, 10);
    ctx.fill();
    for (var i = 0; i < order.length; i++) {
      var c = order[i];
      var y = 288 + i * 44;
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.arc(W / 2 - 220, y - 6, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px Verdana, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(ordinal(i + 1) + '  ' + c.name, W / 2 - 200, y);
      ctx.textAlign = 'right';
      ctx.fillText(c.finished ? fmtTime(c.finishTime) : 'DNF', W / 2 + 220, y);
    }
    // Restart button.
    ctx.fillStyle = '#06d6a0';
    roundRect(ctx, W / 2 - 130, 500, 260, 64, 12);
    ctx.fill();
    ctx.fillStyle = '#06281d';
    ctx.font = 'bold 28px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RACE AGAIN', W / 2, 540);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '16px Verdana, sans-serif';
    ctx.fillText('Press R or click the button to restart', W / 2, 600);
  }

  window.EmberRender = {
    W: W, H: H,
    drawGrass: drawGrass,
    drawTrack: drawTrack,
    drawTrees: drawTrees,
    drawCar: drawCar,
    drawParticles: drawParticles,
    drawSpeedLines: drawSpeedLines,
    drawHud: drawHud,
    drawCountdown: drawCountdown,
    drawTitle: drawTitle,
    drawFinish: drawFinish,
    fmtTime: fmtTime,
    ordinal: ordinal
  };
})();
