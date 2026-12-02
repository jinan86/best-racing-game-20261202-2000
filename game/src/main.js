// main.js — Ember Ridge Circuit bootstrap: wires the canvas, keyboard and
// mouse to the game, reads the ?shot= demo preset, and runs the frame loop.
(function () {
  'use strict';

  var canvas = document.getElementById('game');
  var game = new window.EmberGame(canvas);

  var params = new URLSearchParams(window.location.search);
  var shot = params.get('shot');
  if (shot === 'title' || shot === 'countdown' || shot === 'race' || shot === 'finish') {
    game.applyShot(shot);
  }

  window.addEventListener('keydown', function (e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
    game.key(e.code, true);
  });
  window.addEventListener('keyup', function (e) { game.key(e.code, false); });

  canvas.addEventListener('click', function (e) {
    var rect = canvas.getBoundingClientRect();
    var mx = (e.clientX - rect.left) * (canvas.width / rect.width);
    var my = (e.clientY - rect.top) * (canvas.height / rect.height);
    game.click(mx, my);
  });

  // Expose the game for playtesting hooks (window.__ember).
  window.__ember = game;

  var last = performance.now();
  function frame(now) {
    game.tick(now);
    last = now;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
